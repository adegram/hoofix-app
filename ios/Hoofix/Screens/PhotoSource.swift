import PhotosUI
import SwiftUI

extension View {
    /// Ask "camera or photos?" whenever `kind` is set, then hand back the picture.
    func photoSource(for kind: Binding<API.PhotoKind?>, picked: @escaping (API.PhotoKind, UIImage) async -> Void) -> some View {
        modifier(PhotoSource(kind: kind, picked: picked))
    }
}

private struct PhotoSource: ViewModifier {
    @Binding var kind: API.PhotoKind?
    let picked: (API.PhotoKind, UIImage) async -> Void
    @Environment(AppModel.self) private var app
    @State private var current = API.PhotoKind.job
    @State private var camera = false
    @State private var library = false
    @State private var item: PhotosPickerItem?

    private var title: String {
        switch kind ?? current {
        case .id: "Your ID"
        case .face: "A photo of you"
        case .work: "Photos of your work"
        case .job: "Add a photo"
        }
    }

    func body(content: Content) -> some View {
        content
            .confirmationDialog(title, isPresented: Binding { kind != nil } set: { if !$0 { kind = nil } }, titleVisibility: .visible) {
                Button("Take a photo") { current = kind ?? current; Task { await openCamera() } }
                Button("Choose from my photos") { current = kind ?? current; library = true }
                Button("Close", role: .cancel) {}
            }
            .photosPicker(isPresented: $library, selection: $item, matching: .images)
            .onChange(of: item) { _, new in
                guard let new else { return }
                item = nil
                Task {
                    guard let data = try? await new.loadTransferable(type: Data.self), let image = UIImage(data: data) else { app.say("We couldn’t read that photo. Try another one."); return }
                    await picked(current, image)
                }
            }
            .fullScreenCover(isPresented: $camera) {
                CameraView(front: current == .face) { image in camera = false; if let image { Task { await picked(current, image) } } }.ignoresSafeArea()
            }
    }

    private func openCamera() async {
        guard UIImagePickerController.isSourceTypeAvailable(.camera) else { app.say("This device has no camera."); return }
        guard await AVCaptureDevice.requestAccess(for: .video) else { app.say("Turn on the camera for Hoofix in your phone’s settings."); return }
        camera = true
    }
}

private struct CameraView: UIViewControllerRepresentable {
    let front: Bool
    let done: (UIImage?) -> Void

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let c = UIImagePickerController()
        c.sourceType = .camera
        c.cameraDevice = front && UIImagePickerController.isCameraDeviceAvailable(.front) ? .front : .rear
        c.delegate = context.coordinator
        return c
    }
    func updateUIViewController(_ c: UIImagePickerController, context: Context) {}
    func makeCoordinator() -> Coordinator { Coordinator(done: done) }

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let done: (UIImage?) -> Void
        init(done: @escaping (UIImage?) -> Void) { self.done = done }
        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) { done(info[.originalImage] as? UIImage) }
        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) { done(nil) }
    }
}
