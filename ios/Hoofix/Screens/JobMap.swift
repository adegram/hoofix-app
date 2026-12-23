import MapKit
import SwiftUI

/// Where the job is, and where the Fixer is while they're on the way.
struct JobMap: View {
    let to: Place
    let from: Place?
    let label: String
    @State private var camera: MapCameraPosition = .automatic

    var body: some View {
        Map(position: $camera, interactionModes: [.pan, .zoom]) {
            Annotation("", coordinate: to.coordinate, anchor: .center) {
                Icon(.home, size: 20, color: .white).padding(8).background(Brand.plum, in: .circle)
            }
            if let from {
                Annotation("", coordinate: from.coordinate, anchor: .center) {
                    Nut(size: 20, color: Brand.ink).padding(8).background(Brand.orange, in: .circle).overlay { Circle().stroke(.white, lineWidth: 3) }
                }
            }
        }
        .onAppear(perform: frame)
        .onChange(of: from) { withAnimation { frame() } }
        .accessibilityElement(children: .ignore).accessibilityLabel(label)
    }

    /// Keep both people in view.
    private func frame() {
        guard let from else { camera = .region(MKCoordinateRegion(center: to.coordinate, latitudinalMeters: 2600, longitudinalMeters: 2600)); return }
        let middle = CLLocationCoordinate2D(latitude: (to.lat + from.lat) / 2, longitude: (to.lng + from.lng) / 2)
        camera = .region(MKCoordinateRegion(center: middle, span: MKCoordinateSpan(latitudeDelta: max(0.008, abs(to.lat - from.lat) * 2.2), longitudeDelta: max(0.008, abs(to.lng - from.lng) * 1.8))))
    }
}
