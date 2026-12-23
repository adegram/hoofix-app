import SwiftUI

/// Every screen you can move to.
enum Route: Hashable {
    case role
    case phone
    case code(phone: String, hint: String)
    case details
    case setup(SetupPart?)
    case list(trade: String)
    case fixer(id: String)
    case post(trade: String, fixerId: String? = nil, fixerName: String? = nil)
    case job(id: String)
    case task(id: String)
    case chat(id: String)
    case withdraw(balance: Int)
    case report(userId: String, name: String, jobId: String? = nil)
    case privacy
}

/// The part of a Fixer's profile being edited. Nil means the full three steps.
enum SetupPart: Hashable { case prices, work, documents }

enum ClientTab: Hashable { case home, jobs, messages, account }
enum FixerTab: Hashable { case jobs, earnings, messages, account }

/// A yes or no question shown over any screen.
struct Question {
    let title: String
    var message = ""
    let yes: String
    var no = "Go back"
    var danger = false
    let action: () async -> Void
}

/// What the whole app shares: who is signed in, which side they're on, and where they are.
@Observable
final class AppModel {
    static let shared = AppModel()

    private(set) var ready = false
    private(set) var token: String?
    var me: Me?
    private(set) var config: ServerConfig?
    private(set) var side: Side = .client
    /// What they chose when joining, before they have an account.
    var joinAs: Side = .client

    var path: [Route] = []
    var clientTab: ClientTab = .home
    var fixerTab: FixerTab = .jobs

    private(set) var toast = ""
    var question: Question?
    /// How many screens with a dark top are showing. See `whiteClock()`.
    var darkTop = 0
    var webPage: WebPage?

    @ObservationIgnored let live = LiveUpdates()
    @ObservationIgnored private var toastTimer: Task<Void, Never>?
    @ObservationIgnored var pushToken: String?
    /// A tapped notification that arrived before we had finished opening.
    @ObservationIgnored private var waitingLink: [String: String]?

    private var api: API { .shared }

    // MARK: Opening the app

    func start() async {
        api.onSignedOut = { [weak self] message in
            self?.forget()
            self?.say(message)
        }
        #if DEBUG
        if ProcessInfo.processInfo.environment["HOOFIX_FRESH"] == "1" { Keychain.save(nil, for: "token"); UserDefaults.standard.removeObject(forKey: "side") }
        #endif
        token = Keychain.read("token")
        api.token = token
        side = UserDefaults.standard.string(forKey: "side").flatMap(Side.init) ?? .client
        await connect()
        ready = true
        if let link = waitingLink { waitingLink = nil; open(link) }
    }

    /// Load what every screen needs. Also used by "Try again" when there was no internet.
    func connect() async {
        async let settings: ServerConfig? = try? api.get("config")
        if token != nil { await refreshMe() }
        config = await settings ?? config
        if let token, me != nil { live.start(token: token); Notifications.registerIfAllowed() }
    }

    func refreshMe() async {
        guard token != nil else { return }
        if let fresh: Me = try? await api.get("me") { me = fresh }
    }

    // MARK: Signing in and out

    func signIn(_ s: SignedIn) {
        token = s.token
        api.token = s.token
        Keychain.save(s.token, for: "token")
        me = s.me
        live.start(token: s.token)
        if s.me.isFixer { setSide(joinAs == .fixer ? .fixer : side) }
        path = s.me.name.isEmpty ? [] : joinAs == .fixer && s.me.fixer == nil ? [.setup(nil)] : []
        Notifications.registerIfAllowed()
    }

    func signOut() async {
        let _: Done? = try? await api.send("POST", "auth/logout", ["pushToken": pushToken])
        forget()
    }

    /// Clear this phone without telling the server.
    func forget() {
        live.stop()
        Keychain.save(nil, for: "token")
        UserDefaults.standard.removeObject(forKey: "side")
        token = nil
        api.token = nil
        me = nil
        pushToken = nil
        side = .client
        path = []
        clientTab = .home
        fixerTab = .jobs
    }

    // MARK: Moving around

    /// Switch between the Client and Fixer sides and go to that side's first screen.
    func setSide(_ new: Side) {
        side = new
        UserDefaults.standard.set(new.rawValue, forKey: "side")
        clientTab = .home
        fixerTab = .jobs
    }

    var showsFixerSide: Bool { side == .fixer && me?.isFixer == true }

    func go(_ route: Route) { path.append(route) }
    func back() { if !path.isEmpty { path.removeLast() } }
    func goHome() { path = [] }

    /// Open the screen a notification is about.
    func open(_ link: [String: String]) {
        guard ready else { waitingLink = link; return }
        guard me != nil, let screen = link["screen"] else { return }
        let id = link["id"] ?? ""
        switch screen {
        case "job": setSide(.client); path = [.job(id: id)]
        case "request", "fixjob": setSide(.fixer); path = [.task(id: id)]
        case "chat": path = [.chat(id: id)]
        case "fixer": setSide(.fixer); path = []
        case "earnings": setSide(.fixer); fixerTab = .earnings; path = []
        default: break
        }
    }

    // MARK: Messages to the person

    func say(_ text: String) {
        toast = text
        toastTimer?.cancel()
        toastTimer = Task {
            try? await Task.sleep(for: .seconds(3.4))
            if !Task.isCancelled { toast = "" }
        }
        UIAccessibility.post(notification: .announcement, argument: text)
    }

    /// Run something from a button. Problems show as a short message. Returns whether it worked.
    @discardableResult
    func attempt(_ work: () async throws -> Void) async -> Bool {
        do { try await work(); return true } catch is CancellationError { return false } catch { say(error.localizedDescription); return false }
    }

    // MARK: Shared actions

    func call(_ userId: String, _ name: String) async {
        await attempt {
            let number: PhoneNumber = try await api.get("users/\(userId)/phone")
            question = Question(title: "Call \(name.firstName)?", message: number.phone + "\nThis is a normal phone call, so they’ll see your number.", yes: "Call") { [weak self] in
                guard let url = URL(string: "tel:" + number.phone), await UIApplication.shared.open(url) else { self?.say("This device can’t make calls."); return }
            }
        }
    }

    func openChat(with userId: String, as role: Side) async {
        await attempt {
            let thread: NewID = try await api.send("POST", "threads", ["userId": userId, "as": role.rawValue])
            go(.chat(id: thread.id))
        }
    }

    /// Show a web page inside the app and wait until it's closed.
    func showPage(_ url: URL) async {
        await withCheckedContinuation { done in webPage = WebPage(url: url) { done.resume() } }
    }
}

/// A web page shown over the app, such as the payment page.
struct WebPage: Identifiable {
    let id = UUID()
    let url: URL
    let closed: () -> Void
}
