import SafariServices
import SwiftUI

/// Decides what to show first, and holds everything that can appear over any screen.
struct RootView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        @Bindable var app = app
        ZStack(alignment: .bottom) {
            if app.ready {
                NavigationStack(path: $app.path) {
                    first.navigationDestination(for: Route.self) { screen($0) }
                }
            } else {
                Brand.plum.ignoresSafeArea().overlay { Logo(size: 44, color: .white) }
            }
            if !app.toast.isEmpty {
                Text(app.toast).font(.onest(16)).foregroundStyle(.white)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.vertical, 14).padding(.horizontal, 18)
                    .background(Brand.ink, in: .rect(cornerRadius: 16))
                    .padding(.horizontal, 20).padding(.bottom, 92)
                    .transition(.opacity).allowsHitTesting(false)
            }
        }
        .animation(.easeOut(duration: 0.2), value: app.toast)
        .alert(app.question?.title ?? "", isPresented: Binding { app.question != nil } set: { if !$0 { app.question = nil } }, presenting: app.question) { q in
            Button(q.no, role: .cancel) {}
            Button(q.yes, role: q.danger ? .destructive : nil) { Task { await q.action() } }
        } message: { q in
            if !q.message.isEmpty { Text(q.message) }
        }
        .sheet(item: $app.webPage) { page in
            SafariPage(url: page.url).ignoresSafeArea().onDisappear(perform: page.closed)
        }
        .onReceive(app.live.events) { event in
            switch event {
            case .profile, .message, .reconnected: Task { await app.refreshMe() }
            default: break
            }
        }
    }

    @ViewBuilder private var first: some View {
        if app.token == nil {
            WelcomeView()
        } else if let me = app.me {
            if me.name.isEmpty { DetailsView() }
            else if app.showsFixerSide { FixerTabs() }
            else { ClientTabs() }
        } else {
            LoadingView(error: "We can’t reach Hoofix. Check your internet and try again.") { await app.connect() }
        }
    }

    @ViewBuilder private func screen(_ route: Route) -> some View {
        switch route {
        case .role: RoleView()
        case .phone: PhoneView()
        case .code(let phone, let hint): CodeView(phone: phone, hint: hint)
        case .details: DetailsView()
        case .setup(let part): SetupView(part: part)
        case .list(let trade): FixerListView(trade: Catalog.trade(trade))
        case .fixer(let id): FixerProfileView(id: id)
        case .post(let trade, let id, let name): PostJobView(trade: trade, fixerId: id, fixerName: name)
        case .job(let id): ClientJobView(id: id)
        case .task(let id): FixerJobView(id: id)
        case .chat(let id): ChatView(id: id)
        case .withdraw(let balance): WithdrawView(balance: balance)
        case .report(let userId, let name, let jobId): ReportView(userId: userId, name: name, jobId: jobId)
        case .privacy: PrivacyView()
        }
    }
}

private struct SafariPage: UIViewControllerRepresentable {
    let url: URL
    func makeUIViewController(context: Context) -> SFSafariViewController { SFSafariViewController(url: url) }
    func updateUIViewController(_ page: SFSafariViewController, context: Context) {}
}
