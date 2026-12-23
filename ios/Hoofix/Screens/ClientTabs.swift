import SwiftUI

struct ClientTabs: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        @Bindable var app = app
        TabView(selection: $app.clientTab) {
            ClientHomeView().tabItem { Label { Text("Home") } icon: { Image.tab(.home) } }.tag(ClientTab.home)
            ClientJobsView().tabItem { Label { Text("Jobs") } icon: { Image.tab(.jobs) } }.tag(ClientTab.jobs)
            InboxView(side: .client).tabItem { Label { Text("Messages") } icon: { Image.tab(.chat) } }.badge(app.me?.unread ?? 0).tag(ClientTab.messages)
            ClientAccountView().tabItem { Label { Text("Account") } icon: { Image.tab(.user) } }.tag(ClientTab.account)
        }
        .toolbar(.hidden, for: .navigationBar)
    }
}

struct ClientHomeView: View {
    @Environment(AppModel.self) private var app
    @State private var search = ""
    @State private var jobs = Loader<[Job]>()
    @State private var fixers = Loader<[FixerCard]>()
    private var term: String { search.trimmed }

    var body: some View {
        Screen(refresh: load) {
            HStack {
                Button { app.go(.details) } label: { HStack(spacing: 6) { Icon(.pin, size: 20, color: Brand.orange); Text(app.me?.area ?? "").font(.onest(16, .semibold)) }.foregroundStyle(Brand.ink).frame(minHeight: 44) }
                    .accessibilityLabel("Your area, \(app.me?.area ?? ""). Change")
                Spacer()
                Logo(size: 24)
            }
            Text("What needs fixing, \(app.me?.name.firstName ?? "")?").title()
            searchBar
            if search.isEmpty {
                ForEach((jobs.value ?? []).filter(\.status.isLive).prefix(2)) { job in LiveCard(title: job.clientLine, detail: job.description) { app.go(.job(id: job.id)) } }
                trades
                postCard
            }
            VStack(alignment: .leading, spacing: 0) {
                Text(term.isEmpty ? "Fixers near you" : "Results").heading()
                if let list = fixers.value {
                    ForEach(term.isEmpty ? Array(list.prefix(8)) : list) { FixerRow(fixer: $0) }
                    if list.isEmpty { Text(term.isEmpty ? "No Fixers in your area yet. Post a job and we’ll tell them as they join." : "No Fixer matches that yet. Try another skill, or post a job and let them come to you.").note().padding(.vertical, 16) }
                } else { LoadingView(error: fixers.error, retry: load) }
            }
        }
        .keepFresh(on: [.job]) { await jobs.load("jobs") }
        .task(id: term) { // wait for a pause in typing before asking the server
            if !term.isEmpty { try? await Task.sleep(for: .milliseconds(250)) }
            if !Task.isCancelled { await fixers.load("fixers", ["q": term]) }
        }
    }

    private func load() async {
        async let a: Void = jobs.load("jobs")
        async let b: Void = fixers.load("fixers", ["q": term])
        _ = await (a, b)
    }

    private var searchBar: some View {
        HStack(spacing: 12) {
            Icon(.search, color: Brand.sub)
            TextField("", text: $search, prompt: Text("Search a skill or a name").foregroundStyle(Brand.sub)).font(.onest(17)).submitLabel(.search).autocorrectionDisabled().accessibilityLabel("Search for a skill or a name")
            if !search.isEmpty { Button { search = "" } label: { Icon(.close, size: 20, color: Brand.sub).frame(width: 36, height: 44) }.accessibilityLabel("Clear search") }
        }
        .padding(.horizontal, 16).frame(minHeight: 56).background(Brand.surface, in: .rect(cornerRadius: 16))
    }

    private var trades: some View {
        LazyVGrid(columns: Array(repeating: GridItem(spacing: 8), count: 4), spacing: 14) {
            ForEach(Catalog.trades) { t in
                Button { app.go(.list(trade: t.key)) } label: {
                    VStack(spacing: 7) {
                        Icon(path: t.icon, size: 28, weight: 1.9).frame(maxWidth: .infinity, minHeight: 66).background(Color(hex: t.tint), in: .rect(cornerRadius: 18))
                        Text(t.short).font(.onest(13, .semibold)).foregroundStyle(Brand.ink).lineLimit(1).minimumScaleFactor(0.8)
                    }
                }
                .buttonStyle(.press).accessibilityLabel(t.plural)
            }
        }
    }

    private var postCard: some View {
        Button { app.go(.post(trade: "electric")) } label: {
            VStack(alignment: .leading, spacing: 6) {
                Text("Post a job, name your price").font(.onest(21, .bold))
                Text("Fixers accept it or send you their own.").font(.onest(15, .regular)).foregroundStyle(Brand.pale)
            }
            .multilineTextAlignment(.leading).foregroundStyle(.white).padding(18).frame(maxWidth: .infinity, minHeight: 128, alignment: .leading)
            .padding(.trailing, 128) // room for the picture, which is as tall as the words need
            .background(alignment: .trailing) { RoomPicture(room: "electric").frame(width: 128) }
            .background(Brand.plum).clipShape(.rect(cornerRadius: 22))
        }
        .buttonStyle(.press).accessibilityLabel("Post a job, name your price")
    }
}

struct ClientJobsView: View {
    @Environment(AppModel.self) private var app
    @State private var jobs = Loader<[Job]>()

    var body: some View {
        Screen(refresh: load) {
            Text("Your jobs").title()
            if let list = jobs.value {
                if list.isEmpty { EmptyState("Nothing booked yet", "Post a job and see who’s free near you.") { MainButton("Post a job") { app.go(.post(trade: "electric")) } } }
                ForEach(list.filter(\.status.isLive)) { job in LiveCard(title: job.clientLine, detail: job.description) { app.go(.job(id: job.id)) } }
                let past = list.filter { !$0.status.isLive }
                if !past.isEmpty { VStack(alignment: .leading, spacing: 0) { Text("Past jobs").heading(); ForEach(past, content: row) } }
            } else { LoadingView(error: jobs.error, retry: load) }
        }
        .keepFresh(on: [.job], load)
    }

    private func load() async { await jobs.load("jobs") }

    private func row(_ job: Job) -> some View {
        Button { app.go(.job(id: job.id)) } label: {
            HStack(spacing: 14) {
                if let f = job.fixer { Avatar(name: f.name, photo: f.photo, size: 52) }
                else { let t = Catalog.trade(job.trade); Icon(path: t.icon).frame(width: 52, height: 52).background(Color(hex: t.tint), in: .rect(cornerRadius: 15)) }
                VStack(alignment: .leading) {
                    Text(job.description).font(.onest(17, .bold)).lineLimit(1)
                    Text(job.status == .paid ? "\(job.fixer?.name ?? ""), \(job.paidAt.map(Say.date) ?? "")" : job.clientLine).font(.onest(15, .regular)).foregroundStyle(Brand.sub)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                if job.status == .paid { Text(job.price.naira).font(.onest(16, .bold)) }
            }
            .foregroundStyle(Brand.ink).padding(.vertical, 14).contentShape(.rect)
        }
        .buttonStyle(.press).underlined()
    }
}

struct ClientAccountView: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        if let me = app.me {
            Screen {
                HStack(spacing: 14) {
                    Avatar(name: me.name, size: 76)
                    VStack(alignment: .leading) { Text(me.name).title(25); Text("Client, \(me.area)").font(.onest(16, .regular)).foregroundStyle(Brand.sub) }
                }
                SwitchCard(title: me.isFixer ? "Switch to Fixer" : "Become a Fixer", detail: "Good with your hands? Get paid for it.") { if me.isFixer { app.setSide(.fixer) } else { app.go(.setup(nil)) } }
                AccountLinks(logOutNote: "")
            }
        }
    }
}

/// The part of the account page both sides share.
struct AccountLinks: View {
    let logOutNote: String
    @Environment(AppModel.self) private var app
    var body: some View {
        VStack(spacing: 0) {
            MenuRow(.user, "Your details") { app.go(.details) }
            MenuRow(.shield, "Safety and support") { await app.showPage(API.shared.page("support")) }
            MenuRow(.id, "Privacy and your data") { app.go(.privacy) }
            MenuRow(.close, "Log out") { app.question = Question(title: "Log out of Hoofix?", message: logOutNote, yes: "Log out") { await app.signOut() } }
        }
        Text(app.me?.phone ?? "").font(.onest(14, .regular)).foregroundStyle(Brand.sub)
    }
}
