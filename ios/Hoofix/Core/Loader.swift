import SwiftUI

/// Loads one thing from the server and remembers it for a screen.
@Observable
final class Loader<Value: Decodable> {
    var value: Value?
    private(set) var error: String?
    @ObservationIgnored private var asked = 0
    @ObservationIgnored private var answered = 0

    /// The newest answer wins, so a slow old one can't replace it. A request that was cancelled gave no answer, so it doesn't count.
    func load(_ path: String, _ query: [String: String] = [:]) async {
        asked += 1
        let mine = asked
        do {
            let fresh: Value = try await API.shared.get(path, query)
            if mine > answered { answered = mine; value = fresh; error = nil }
        } catch is CancellationError {
        } catch {
            if mine > answered { answered = mine; self.error = error.localizedDescription }
        }
    }
}

extension View {
    /// Load when the screen appears, when live updates of these kinds arrive, and when the app is reopened.
    func keepFresh(on kinds: [LiveEvent.Kind] = [], _ load: @escaping () async -> Void) -> some View {
        modifier(KeepFresh(kinds: kinds, load: load))
    }
}

private struct KeepFresh: ViewModifier {
    @Environment(AppModel.self) private var app
    @Environment(\.scenePhase) private var phase
    let kinds: [LiveEvent.Kind]
    let load: () async -> Void

    func body(content: Content) -> some View {
        content
            .onAppear { Task { await load() } }
            .onChange(of: phase) { _, now in if now == .active { Task { await load() } } }
            .onReceive(app.live.events) { event in
                if case .reconnected = event { Task { await load() } }
                else if let kind = event.kind, kinds.contains(kind) { Task { await load() } }
            }
    }
}
