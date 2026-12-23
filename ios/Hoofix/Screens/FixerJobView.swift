import SwiftUI

/// One screen for a Fixer's side of a job, from the request to getting paid.
struct FixerJobView: View {
    let id: String
    @Environment(AppModel.self) private var app
    @State private var loader = Loader<Job>()

    var body: some View {
        Group {
            if let job = loader.value { page(job) } else { LoadingView(error: loader.error, retry: load) }
        }
        .navigationBarTitleDisplayMode(.inline)
        .keepFresh(on: [.job], load)
        .onChange(of: loader.value?.status == .onWay) { _, onWay in shareTrip(onWay) }
        .onDisappear { shareTrip(false) }
    }

    @ViewBuilder private func page(_ job: Job) -> some View {
        if job.isMineAsFixer {
            switch job.status {
            case .paid: PaidView(job: job)
            case .cancelled: GoneView(job: job)
            default: OnJobView(job: job, act: act, reload: load)
            }
        } else if job.status != .open || job.myOffer?.status == "declined" { GoneView(job: job) }
        else if let offer = job.myOffer, offer.status == "pending" { OfferSentView(job: job, price: offer.price, act: act) }
        else { RequestView(job: job, act: act, reload: load) }
    }

    private func load() async { await loader.load("jobs/\(id)") }

    private func act(_ path: String, _ body: [String: Any?] = [:], done: String? = nil) async -> Bool {
        await app.attempt {
            do {
                let reply: JobReply = try await API.shared.send("POST", "jobs/\(id)/\(path)", body)
                if let job = reply.job { loader.value = job }
                if let done { app.say(done) }
            } catch { await load(); throw error }
        }
    }

    private func shareTrip(_ on: Bool) {
        guard on else { LocationService.shared.stopSharing(); return }
        LocationService.shared.shareTrip { place in Task { let _: Done? = try? await API.shared.send("POST", "fixer/location", ["lat": place.lat, "lng": place.lng]) } }
    }
}

// MARK: Deciding

private struct RequestView: View {
    let job: Job
    let act: JobAction
    let reload: () async -> Void
    @Environment(AppModel.self) private var app
    @State private var bid: Int

    init(job: Job, act: @escaping JobAction, reload: @escaping () async -> Void) { self.job = job; self.act = act; self.reload = reload; _bid = State(initialValue: job.price) }

    var body: some View {
        let more = bid - job.price
        Screen(refresh: reload) {
            Text(job.description).title(27)
            if let photo = job.photo { RemotePhoto(id: photo, label: "Photo of the job").frame(height: 190).clipShape(.rect(cornerRadius: 20)) }
            VStack(spacing: 12) {
                InfoRow("Client", job.client.name)
                InfoRow("Area", job.area)
                InfoRow("Distance", Say.away(job.km))
                InfoRow("When", Say.when(job))
                InfoRow("Client’s price", job.price.naira)
            }
            VStack(alignment: .leading, spacing: 10) {
                Text("Your price").heading()
                PriceStepper(value: $bid)
                Text(more == 0 ? "This matches the client’s price." : more > 0 ? "\(more.naira) more than the client offered." : "\((-more).naira) less than the client offered.").note(15)
            }
            Text("You’ll get the full address and the client’s number once the job is agreed.").note(14)
            LinkButton("Report this job", color: Brand.sub) { app.go(.report(userId: job.client.id, name: job.client.name, jobId: job.id)) }
        } footer: {
            MainButton("Pass", kind: .soft) { if await act("pass", [:], nil) { app.back() } }.frame(width: 104)
            MainButton("\(more == 0 ? "Accept for" : "Offer") \(bid.naira)") { _ = await act("offer", ["price": bid], nil) }
        }
        .navigationTitle(job.direct != nil ? "Booking request" : "Job request")
    }
}

private struct OfferSentView: View {
    let job: Job
    let price: Int
    let act: JobAction
    @Environment(AppModel.self) private var app
    var body: some View {
        VStack(spacing: 18) {
            Nut(size: 84)
            Text("Offer sent").title().foregroundStyle(.white)
            Text("\(job.client.name.firstName) is looking at your price of \(price.naira). We’ll tell you when they answer.").note(18, Brand.pale).multilineTextAlignment(.center)
            MainButton("Back to jobs") { app.goHome() }.padding(.top, 8)
            LinkButton("Take back my offer", color: Brand.pale) {
                app.question = Question(title: "Take back your offer?", message: "You won’t see this job again.", yes: "Take it back") { if await act("pass", [:], nil) { app.goHome() } }
            }
        }
        .padding(30).frame(maxWidth: .infinity, maxHeight: .infinity).background(Brand.plum)
        .darkBar()
    }
}

private struct GoneView: View {
    let job: Job
    @Environment(AppModel.self) private var app
    var body: some View {
        Screen {
            Text(job.status == .cancelled ? "This job was cancelled" : job.status == .expired ? "This job ran out of time" : "The client chose someone else").title()
            Text(job.description).note()
            if let why = job.cancelReason, !why.isEmpty, !job.cancelledByMe { Text("Reason: \(why)").note() }
        } footer: { MainButton("Back to jobs") { app.goHome() } }
    }
}

// MARK: Doing the job

private struct OnJobView: View {
    let job: Job
    let act: JobAction
    let reload: () async -> Void
    @Environment(AppModel.self) private var app
    @State private var code = ""

    private var name: String { job.client.name.firstName }
    private var cash: Bool { job.payMethod == .cash }
    private var words: (String, String) {
        switch job.status {
        case .booked: ("You’re booked", "\(Say.when(job)). Tap below when you set off so \(name) can follow you.")
        case .onWay: ("Head to \(name)", job.description)
        case .arrived: ("Start the job", job.description)
        case .working: ("You’re on the job", job.description)
        default: ("Waiting for payment", cash ? "\(name) is paying in cash. Confirm once you have \(job.price.naira) in your hand." : "\(name) is choosing how to pay.")
        }
    }
    private var step: Int { switch job.status { case .booked: -1; case .onWay: 0; case .arrived: 1; case .working: 2; default: 3 } }

    var body: some View {
        let (title, detail) = words
        Screen(spacing: 0, padded: false, refresh: reload) {
            if let place = job.place { JobMap(to: place, from: job.status == .onWay ? job.fixerAt : nil, label: "Map to \(name), \(job.address ?? "")").frame(height: 220) }
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 6) { Text(title).title(26); Text(detail).note() }
                PersonRow(id: job.client.id, name: job.client.name, detail: job.visitOnly ? "Visit only, \(job.price.naira)" : "\(job.price.naira), you keep \(job.fixerKeeps.naira)", role: .fixer)
                if job.status == .booked || job.status == .onWay {
                    VStack(alignment: .leading, spacing: 12) {
                        VStack(alignment: .leading) { Text(job.address ?? "").font(.onest(16, .bold)); Text(job.area).font(.onest(15, .regular)).foregroundStyle(Brand.sub) }
                        MainButton("Get directions", kind: .dark, small: true) {
                            if let p = job.place, let url = URL(string: "https://maps.apple.com/?daddr=\(p.lat),\(p.lng)") { await UIApplication.shared.open(url) }
                        }
                    }
                    .padding(16).background(Brand.surface, in: .rect(cornerRadius: 18))
                }
                if job.status == .arrived {
                    InputField("Ask the client for their start code", text: $code, hint: "0000", limit: 4, size: 24, tracking: 6).keyboardType(.numberPad)
                        .onChange(of: code) { _, new in if new.digits(4) != new { code = new.digits(4) } }
                        .padding(16).background(Brand.peach, in: .rect(cornerRadius: 18))
                }
                StepsList(steps: ["On the way", "At the door", "Working", "Paid"], current: step)
                VStack(spacing: 0) {
                    if [.booked, .onWay, .arrived].contains(job.status) {
                        LinkButton("I can’t do this job", color: Brand.sub) {
                            app.question = Question(title: "Cancel this job?", message: "\(name) is counting on you. Only cancel if you really can’t make it.", yes: "Cancel job", no: "Keep it", danger: true) { if await act("cancel", [:], "Job cancelled") { app.goHome() } }
                        }
                    }
                    LinkButton("Report a problem", color: Brand.sub) { app.go(.report(userId: job.client.id, name: job.client.name, jobId: job.id)) }
                }
            }
            .padding(20)
        } footer: { nextStep }
    }

    @ViewBuilder private var nextStep: some View {
        switch job.status {
        case .booked: MainButton("I’m on my way") { _ = await act("leave", [:], nil) }
        case .onWay: MainButton("I’ve arrived") { _ = await act("arrived", [:], nil) }
        case .arrived: MainButton("Start job", enabled: code.count == 4) { if !(await act("start", ["code": code], nil)) { code = "" } }
        case .working:
            MainButton("Finish job") {
                app.question = Question(title: "Is the work finished?", message: "\(name) will be asked to pay \(job.price.naira).", yes: "Yes, it’s done", no: "Not yet") { _ = await act("finish", [:], nil) }
            }
        default:
            if cash { MainButton("I have the \(job.price.naira)") { _ = await act("confirm-cash", [:], nil) } }
            else { Text("This updates by itself once \(name) pays.").note().multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.vertical, 8) }
        }
    }
}

// MARK: Paid

private struct PaidView: View {
    let job: Job
    @Environment(AppModel.self) private var app
    private var explanation: String {
        let name = job.client.name.firstName, fee = job.fee ?? 0
        if job.payMethod == .cash { return "\(name) paid you \(job.price.naira) in cash." + (fee > 0 ? " Hoofix’s \(fee.naira) fee comes off your balance." : "") }
        return "\(name) paid \(job.price.naira)." + (fee > 0 ? " After Hoofix’s \(fee.naira) fee, the rest is in your balance." : " The rest is in your balance.")
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("You earned").font(.onest(20, .semibold))
            Text(job.fixerKeeps.naira).font(.onest(62, .heavy)).lineLimit(1).minimumScaleFactor(0.5)
            Text(explanation).note(18, Brand.ink)
            if let s = job.stars { Text("They gave you \(s) \(s == 1 ? "star" : "stars").").note(18, Brand.ink) }
            Spacer()
            MainButton("Back to jobs", kind: .dark) { app.goHome() }
        }
        .foregroundStyle(Brand.ink).padding(24).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading).background(Brand.orange)
        .toolbarBackground(.hidden, for: .navigationBar)
    }
}

extension View {
    /// Light back button and clock, for screens with a dark background.
    func darkBar() -> some View { toolbarBackground(Brand.plum, for: .navigationBar).toolbarBackground(.visible, for: .navigationBar).toolbarColorScheme(.dark, for: .navigationBar) }
}
