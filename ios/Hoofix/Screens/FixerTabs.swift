import SwiftUI

struct FixerTabs: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        @Bindable var app = app
        TabView(selection: $app.fixerTab) {
            WorkView().tabItem { Label { Text("Jobs") } icon: { Image.tab(.jobs) } }.tag(FixerTab.jobs)
            EarningsView().tabItem { Label { Text("Earnings") } icon: { Image.tab(.wallet) } }.tag(FixerTab.earnings)
            InboxView(side: .fixer).tabItem { Label { Text("Messages") } icon: { Image.tab(.chat) } }.badge(app.me?.unread ?? 0).tag(FixerTab.messages)
            FixerAccountView().tabItem { Label { Text("Account") } icon: { Image.tab(.user) } }.tag(FixerTab.account)
        }
        .toolbar(.hidden, for: .navigationBar)
    }
}

struct WorkView: View {
    @Environment(AppModel.self) private var app
    @State private var requests = Loader<[Job]>()
    @State private var mine = Loader<[Job]>()
    @State private var earnings = Loader<Earnings>()
    @State private var switching = false

    private var approved: Bool { app.me?.fixer?.status == .approved }

    var body: some View {
        if let me = app.me, let f = me.fixer {
            Group { if approved { jobs(me, f) } else { CheckingView(me: me, fixer: f) } }
                .whiteClock()
                .toolbarColorScheme(.light, for: .tabBar)
                .keepFresh(on: [.requests, .job], load)
                .onChange(of: approved) { Task { await load() } }
        }
    }

    private func load() async {
        guard approved else { return }
        async let a: Void = requests.load("fixer/requests")
        async let b: Void = mine.load("fixer/jobs")
        async let c: Void = earnings.load("fixer/earnings")
        _ = await (a, b, c)
    }

    private func jobs(_ me: Me, _ f: Me.FixerProfile) -> some View {
        let live = (mine.value ?? []).filter(\.status.isLive), list = requests.value ?? []
        return VStack(spacing: 0) {
            header(me, f)
            Screen(spacing: 12, refresh: load) {
                ForEach(live) { job in LiveCard(title: line(job), detail: job.description) { app.go(.task(id: job.id)) } }
                if !f.online, list.isEmpty {
                    EmptyState("You’re offline", "Go online and jobs near you will show up here.") { MainButton("Go online") { await toggle(f) } }
                } else {
                    Text("\(Catalog.trade(f.trade).name) jobs near you").heading()
                    if requests.value == nil { LoadingView(error: requests.error, retry: load) }
                    else if list.isEmpty { Text("Nothing right now. Keep Hoofix online and we’ll tell you when a job comes in.").note().padding(.vertical, 14) }
                    ForEach(list, content: card)
                }
            }
        }
    }

    private func header(_ me: Me, _ f: Me.FixerProfile) -> some View {
        let today = earnings.value?.days.last
        return VStack(spacing: 18) {
            HStack(spacing: 12) {
                Avatar(name: me.name, photo: f.photo, size: 46)
                Text(me.name).font(.onest(18, .bold)).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                Button { Task { await toggle(f) } } label: {
                    HStack(spacing: 10) { Text(f.online ? "Online" : "Offline").font(.onest(16, .bold)); Circle().fill(f.online ? Brand.ink : Brand.lilac).frame(width: 30, height: 30) }
                        .foregroundStyle(f.online ? Brand.ink : .white).padding(.leading, 18).padding(.trailing, 8).frame(height: 46).background(f.online ? Brand.orange : Brand.plumLight, in: .capsule).opacity(switching ? 0.6 : 1)
                }
                .buttonStyle(.press).accessibilityRepresentation { Toggle("Take jobs", isOn: Binding { f.online } set: { _ in Task { await toggle(f) } }) }
            }
            HStack(alignment: .bottom) {
                VStack(alignment: .leading) { Text("Earned today").font(.onest(15, .regular)).foregroundStyle(Brand.pale); Text((today?.amount ?? 0).naira).font(.onest(40, .heavy)) }
                Spacer()
                VStack(alignment: .trailing) { Text("\(today?.jobs ?? 0)").font(.onest(22, .bold)); Text(today?.jobs == 1 ? "job today" : "jobs today").font(.onest(15, .regular)).foregroundStyle(Brand.pale) }
            }
            .accessibilityElement(children: .combine)
        }
        .foregroundStyle(.white).padding(20).background(Brand.plum.ignoresSafeArea(edges: .top))
    }

    private func toggle(_ f: Me.FixerProfile) async {
        guard !switching else { return }
        switching = true
        await app.attempt {
            let here = f.online ? nil : await LocationService.shared.current()
            app.me = try await API.shared.send("POST", "fixer/online", ["online": !f.online, "lat": here?.lat, "lng": here?.lng])
            await requests.load("fixer/requests")
            if !f.online { Task { await Notifications.ask() } }
        }
        switching = false
    }

    private func line(_ job: Job) -> String {
        switch job.status {
        case .booked: "Booked for \(Say.when(job).lowercased())"
        case .onWay: "Head to \(job.client.name.firstName)"
        case .arrived: "Enter the start code"
        case .working: "You’re on the job"
        case .finished: job.payMethod == .cash ? "Confirm your cash" : "Waiting for payment"
        default: ""
        }
    }

    private func card(_ job: Job) -> some View {
        Button { app.go(.task(id: job.id)) } label: {
            VStack(alignment: .leading, spacing: 8) {
                HStack(alignment: .firstTextBaseline) {
                    Text(job.price.naira).font(.onest(24, .bold))
                    Spacer()
                    Text(job.myOffer?.status == "pending" ? "You offered \((job.myOffer?.price ?? 0).naira)" : Say.when(job)).font(.onest(15, .semibold)).foregroundStyle(Brand.sub)
                }
                Text(job.description).font(.onest(17)).lineLimit(3).multilineTextAlignment(.leading)
                HStack(spacing: 6) { Icon(.pin, size: 17, color: Brand.sub); Text("\(job.direct != nil ? "Asked for you. " : "")\(job.client.name), \(Say.away(job.km))").font(.onest(15, .regular)).foregroundStyle(Brand.sub) }
            }
            .foregroundStyle(Brand.ink).padding(16).frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect)
            .overlay { RoundedRectangle(cornerRadius: 20).strokeBorder(job.direct != nil ? Brand.orange : Brand.line, lineWidth: 1.5) }
        }
        .buttonStyle(.press)
    }
}

/// Shown until the Hoofix team has approved a Fixer.
private struct CheckingView: View {
    let me: Me
    let fixer: Me.FixerProfile
    @Environment(AppModel.self) private var app
    private var rejected: Bool { fixer.status == .rejected }
    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Avatar(name: me.name, photo: fixer.photo, size: 120)
            Text(rejected ? "One thing to fix" : "We’re checking your profile").title(36).foregroundStyle(.white)
            Text(rejected ? fixer.rejectReason ?? "" : "We look at every ID by hand. We’ll tell you as soon as you’re live, and jobs near you will show here.").note(18, Brand.pale)
            Spacer()
            MainButton(rejected ? "Update my profile" : "Look at my profile") { app.go(.setup(.documents)) }
        }
        .padding(20).padding(.top, 44).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading).background(Brand.plum)
    }
}

struct EarningsView: View {
    @Environment(AppModel.self) private var app
    @State private var loader = Loader<Earnings>()

    var body: some View {
        Screen(refresh: load) {
            Text("Earnings").title()
            if let e = loader.value { page(e) } else { LoadingView(error: loader.error, retry: load) }
        }
        .keepFresh(on: [.job], load)
    }

    private func load() async { await loader.load("fixer/earnings") }

    @ViewBuilder private func page(_ e: Earnings) -> some View {
        VStack(alignment: .leading, spacing: 16) {
            VStack(alignment: .leading) {
                Text(e.balance < 0 ? "You owe Hoofix" : "Your balance").font(.onest(15, .regular)).foregroundStyle(Brand.pale)
                Text(abs(e.balance).naira).font(.onest(40, .heavy)).foregroundStyle(.white)
                if e.balance < 0 { Text("Fees from cash jobs. They come off your next card or transfer job.").note(15, Brand.pale) }
            }
            MainButton("Withdraw to bank", enabled: e.balance >= 1000) { app.go(.withdraw(balance: e.balance)) }
        }
        .padding(20).background(Brand.plum, in: .rect(cornerRadius: 24))
        HStack { Text("Last 7 days").heading(); Spacer(); Text(e.days.reduce(0) { $0 + $1.amount }.naira).font(.onest(17, .bold)) }
        chart(e.days)
        if !e.withdrawals.isEmpty {
            VStack(alignment: .leading, spacing: 0) {
                Text("Withdrawals").heading()
                ForEach(e.withdrawals.prefix(5)) { w in row("\(w.bank), ending \(w.last4)", "\(["pending": "On its way", "paid": "Sent", "rejected": "Returned to your balance"][w.status] ?? ""), \(Say.date(w.at))", w.amount) }
            }
        }
        VStack(alignment: .leading, spacing: 0) {
            Text("Finished jobs").heading()
            if e.history.isEmpty { EmptyState("No jobs yet", "Finish your first job and it’ll show here.") }
            ForEach(e.history) { j in row(j.description, "\(Say.date(j.at)), \(j.method == .cash ? "cash" : "paid online")\(j.fee > 0 ? ", \(j.fee.naira) fee" : "")", j.price) }
        }
        if e.feePercent > 0 { Text("Hoofix keeps \(Say.number(e.feePercent))% of each finished job.").note(14) }
    }

    private func chart(_ days: [Earnings.Day]) -> some View {
        let most = max(1, days.map(\.amount).max() ?? 1)
        return HStack(alignment: .bottom, spacing: 8) {
            ForEach(Array(days.enumerated()), id: \.offset) { i, d in
                VStack(spacing: 6) {
                    Text(d.amount == 0 ? "" : d.amount >= 1000 ? Say.number(Double(d.amount) / 1000) + "k" : "\(d.amount)").font(.onest(12)).foregroundStyle(Brand.sub).lineLimit(1).minimumScaleFactor(0.7)
                    RoundedRectangle(cornerRadius: 8).fill(i == days.count - 1 ? Brand.orange : Brand.lilac).frame(height: max(4, CGFloat(d.amount) / CGFloat(most) * 96))
                    Text(Say.weekday(d.day)).font(.onest(13)).foregroundStyle(Brand.sub).lineLimit(1).minimumScaleFactor(0.7)
                }
                .frame(maxWidth: .infinity).accessibilityElement(children: .ignore).accessibilityLabel("\(Say.date(d.day)), \(d.amount.naira)")
            }
        }
        .frame(height: 150, alignment: .bottom)
    }

    private func row(_ title: String, _ detail: String, _ amount: Int) -> some View {
        HStack {
            VStack(alignment: .leading) { Text(title).font(.onest(16)).lineLimit(1); Text(detail).font(.onest(14, .regular)).foregroundStyle(Brand.sub) }.frame(maxWidth: .infinity, alignment: .leading)
            Text(amount.naira).font(.onest(16, .bold))
        }
        .padding(.vertical, 14).underlined().accessibilityElement(children: .combine)
    }
}

struct FixerAccountView: View {
    @Environment(AppModel.self) private var app
    var body: some View {
        if let me = app.me, let f = me.fixer {
            Screen {
                HStack(spacing: 14) {
                    Avatar(name: me.name, photo: f.photo, size: 76)
                    VStack(alignment: .leading, spacing: 2) { Text(me.name).title(25); Text("\(Catalog.trade(f.trade).name), \(me.area)").font(.onest(16, .regular)).foregroundStyle(Brand.sub); RatingLabel(value: f.rating) }
                }
                SwitchCard(title: "Switch to Client", detail: "Need something fixed yourself?") { app.setSide(.client) }
                VStack(spacing: 0) {
                    MenuRow(.photo, "Photos of your work", note: "\(f.work.count)") { app.go(.setup(.work)) }
                    MenuRow(.wallet, "Prices and visit fee") { app.go(.setup(.prices)) }
                    MenuRow(.id, "ID and photo") { app.go(.setup(.documents)) }
                }
                .padding(.bottom, -20)
                AccountLinks(logOutNote: "You’ll go offline and stop getting jobs.")
            }
        }
    }
}
