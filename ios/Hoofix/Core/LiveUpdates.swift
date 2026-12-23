import Combine
import Foundation

/// Things the server tells us about while the app is open.
enum LiveEvent {
    case job(id: String)
    case requests
    case message(thread: String)
    case fixerMoved(job: String, to: Place)
    case profile
    /// We were cut off and are back, so anything on screen may be out of date.
    case reconnected

    enum Kind { case job, requests, message, profile }
    var kind: Kind? {
        switch self {
        case .job: .job
        case .requests: .requests
        case .message: .message
        case .profile: .profile
        case .fixerMoved, .reconnected: nil
        }
    }
}

/// Keeps one open line to the server. The server speaks Socket.IO, which is short text messages over a WebSocket.
final class LiveUpdates {
    let events = PassthroughSubject<LiveEvent, Never>()
    private var running: Task<Void, Never>?
    private var socket: URLSessionWebSocketTask?
    private var wasConnected = false

    func start(token: String) {
        stop()
        running = Task { [weak self] in
            var wait = 1.0
            while !Task.isCancelled {
                let worked = await self?.listen(token: token) ?? false
                wait = worked ? 1 : min(wait * 2, 20)
                try? await Task.sleep(for: .seconds(wait))
            }
        }
    }

    func stop() {
        running?.cancel()
        running = nil
        socket?.cancel(with: .goingAway, reason: nil)
        socket = nil
        wasConnected = false
    }

    /// Listens until the line drops. Returns true if it had connected.
    private func listen(token: String) async -> Bool {
        guard var parts = URLComponents(url: API.shared.base.appending(path: "api/live/"), resolvingAgainstBaseURL: false) else { return false }
        parts.scheme = parts.scheme == "https" ? "wss" : "ws"
        parts.queryItems = [.init(name: "EIO", value: "4"), .init(name: "transport", value: "websocket")]
        guard let url = parts.url else { return false }
        let line = URLSession.shared.webSocketTask(with: url)
        socket = line
        line.resume()
        // The server checks in every 25 seconds. If it goes quiet for much longer, the line is dead.
        let quiet = Watchdog(seconds: 50) { line.cancel(with: .goingAway, reason: nil) }
        defer { quiet.stop(); line.cancel(with: .goingAway, reason: nil) }
        var connected = false
        while !Task.isCancelled, let message = try? await line.receive() {
            quiet.reset()
            guard case .string(let text) = message else { continue }
            if text.hasPrefix("0") { // hello: say who we are
                let who = (try? JSONSerialization.data(withJSONObject: ["token": token])).map { String(decoding: $0, as: UTF8.self) } ?? "{}"
                try? await line.send(.string("40" + who))
            } else if text == "2" { // are you there?
                try? await line.send(.string("3"))
            } else if text.hasPrefix("40") {
                connected = true
                if wasConnected { events.send(.reconnected) }
                wasConnected = true
            } else if text.hasPrefix("42") {
                if let event = read(String(text.dropFirst(2))) { events.send(event) }
            } else if text.hasPrefix("44") || text.hasPrefix("41") || text.hasPrefix("1") { // refused, or closed
                break
            }
        }
        return connected
    }

    private func read(_ text: String) -> LiveEvent? {
        guard let list = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [Any], let name = list.first as? String else { return nil }
        let d = list.dropFirst().first as? [String: Any] ?? [:]
        switch name {
        case "job": return .job(id: d["id"] as? String ?? "")
        case "requests": return .requests
        case "message": return .message(thread: d["thread"] as? String ?? "")
        case "profile": return .profile
        case "fixer_at":
            guard let id = d["id"] as? String, let lat = d["lat"] as? Double, let lng = d["lng"] as? Double else { return nil }
            return .fixerMoved(job: id, to: Place(lat: lat, lng: lng))
        default: return nil
        }
    }
}

/// Runs something if it isn't reset in time.
private final class Watchdog {
    private var task: Task<Void, Never>?
    private let seconds: Double
    private let action: () -> Void
    init(seconds: Double, action: @escaping () -> Void) { self.seconds = seconds; self.action = action; reset() }
    func reset() {
        task?.cancel()
        task = Task { [seconds, action] in
            try? await Task.sleep(for: .seconds(seconds))
            if !Task.isCancelled { action() }
        }
    }
    func stop() { task?.cancel() }
}
