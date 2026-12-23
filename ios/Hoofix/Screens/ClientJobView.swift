import SwiftUI

/// One screen for a client's job, from waiting for offers to leaving a rating.
struct ClientJobView: View {
    let id: String
    @Environment(AppModel.self) private var app
    @State private var loader = Loader<Job>()
    @State private var spot: Place?

    var body: some View {
        Group {
            if let job = loader.value {
                switch job.status {
                case .open: OffersView(job: job, act: act, reload: load)
                case .booked, .onWay, .arrived, .working: if let f = job.fixer { TrackView(job: job, fixer: f, at: spot ?? job.fixerAt, act: act, reload: load) }
                case .finished: if let f = job.fixer { PayView(job: job, fixer: f, reload: load) }
                case .paid where job.review == nil: if let f = job.fixer { RateView(fixer: f, act: act) }
                case .paid, .cancelled, .expired: ClosedJobView(job: job)
                }
            } else { LoadingView(error: loader.error, retry: load) }
        }
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if loader.value?.status == .open { ToolbarItem(placement: .topBarTrailing) { Button("Cancel") { if let job = loader.value { app.question = cancelQuestion(job, act: act) } } } }
        }
        .keepFresh(on: [.job], load)
        .onReceive(app.live.events) { if case .fixerMoved(let job, let place) = $0, job == id { spot = place } }
    }

    private func load() async { await loader.load("jobs/\(id)") }

    /// Do something to this job, then show how it stands now. If it fails, reload, because the job may have moved on.
    private func act(_ path: String, _ body: [String: Any?] = [:], done: String? = nil) async -> Bool {
        await app.attempt {
            do {
                let reply: JobReply = try await API.shared.send("POST", "jobs/\(id)/\(path)", body)
                if let job = reply.job { loader.value = job }
                if let done { app.say(done) }
            } catch { await load(); throw error }
        }
    }
}

typealias JobAction = (_ path: String, _ body: [String: Any?], _ done: String?) async -> Bool

private func cancelQuestion(_ job: Job, act: @escaping JobAction) -> Question {
    Question(title: "Cancel this job?", message: job.fixer.map { "We’ll let \($0.name.firstName) know." } ?? "Fixers will stop seeing it.", yes: "Cancel job", no: "Keep it", danger: true) { _ = await act("cancel", [:], "Job cancelled") }
}

// MARK: Waiting for offers

private struct OffersView: View {
    let job: Job
    let act: JobAction
    let reload: () async -> Void
    @Environment(AppModel.self) private var app

    private var offers: [Job.Offer] { job.offers ?? [] }
    private var skill: String { Catalog.trade(job.trade).name }
    private var headline: String {
        if !offers.isEmpty { return "\(offers.count) \(offers.count == 1 ? "Fixer wants" : "Fixers want") this job" }
        guard let d = job.direct else { return "Asking Fixers near you" }
        return d.declined ? "\(d.name.firstName) can’t take this job" : "Waiting for \(d.name.firstName)"
    }

    var body: some View {
        Screen(spacing: 0, padded: false, refresh: reload) {
            VStack(alignment: .leading, spacing: 5) {
                Text(headline).font(.onest(23, .bold)).foregroundStyle(.white).accessibilityAddTraits(.updatesFrequently)
                Text(job.description).font(.onest(16, .regular)).foregroundStyle(Brand.pale)
                Text("You offered \(job.price.naira), \(Say.when(job).lowercased())").font(.onest(16, .semibold)).foregroundStyle(Brand.pale)
            }
            .padding(.horizontal, 20).padding(.vertical, 18).frame(maxWidth: .infinity, alignment: .leading).background(Brand.plum)
            VStack(spacing: 12) {
                ForEach(offers, content: card)
                if offers.isEmpty { waiting }
            }
            .padding(20)
        }
        .navigationTitle("\(skill) job")
    }

    @ViewBuilder private var waiting: some View {
        if let d = job.direct, d.declined {
            EmptyState("Ask other Fixers?", "We can send this job to every \(skill.lowercased()) near you.") { MainButton("Ask everyone nearby") { _ = await act("open", [:], "Sent to Fixers near you") } }
        } else if let d = job.direct {
            EmptyState("\(d.name.firstName) has your job", "They can accept \(job.price.naira) or send back their own price.")
        } else {
            EmptyState("Your job is with Fixers nearby", "Offers show up here. You can leave this screen and we’ll keep looking.")
        }
    }

    private func card(_ o: Job.Offer) -> some View {
        let more = o.price - job.price
        return VStack(spacing: 14) {
            Button { app.go(.fixer(id: o.fixer.id)) } label: {
                HStack(spacing: 14) {
                    Avatar(name: o.fixer.name, photo: o.fixer.photo, size: 58)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(o.fixer.name).font(.onest(17, .bold)).multilineTextAlignment(.leading)
                        HStack(spacing: 8) { RatingLabel(value: o.fixer.rating); if let m = Say.minutes(o.km) { Text("\(m) min away").font(.onest(15, .regular)).foregroundStyle(Brand.sub) } }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    VStack(alignment: .trailing) {
                        Text(o.price.naira).font(.onest(22, .bold))
                        Text(more == 0 ? "your price" : more > 0 ? "\(more.naira) more" : "\((-more).naira) less").font(.onest(14, .semibold)).foregroundStyle(more > 0 ? Brand.sub : Brand.green)
                    }
                }
                .foregroundStyle(Brand.ink)
            }
            .buttonStyle(.press).accessibilityHint("See \(o.fixer.name)’s profile")
            HStack(spacing: 10) {
                MainButton("Decline", kind: .soft, small: true) { await answer(o, "decline") }
                MainButton("Accept", small: true) { await answer(o, "accept") }
            }
        }
        .padding(16).overlay { RoundedRectangle(cornerRadius: 20).strokeBorder(Brand.line, lineWidth: 1.5) }
    }

    private func answer(_ o: Job.Offer, _ word: String) async {
        await app.attempt { let _: Done = try await API.shared.send("POST", "offers/\(o.id)/\(word)") }
        await reload()
    }
}

// MARK: Booked, on the way, at the door, working

private struct TrackView: View {
    let job: Job
    let fixer: FixerCard
    let at: Place?
    let act: JobAction
    let reload: () async -> Void
    @Environment(AppModel.self) private var app

    private var name: String { fixer.name.firstName }
    private var visitFee: String { min(fixer.visitFee, job.price).naira }
    private var words: (String, String) {
        switch job.status {
        case .booked: ("\(name) is booked", "For \(Say.when(job).lowercased()). We’ll tell you when they set off.")
        case .onWay: ("\(name) is on the way", at.flatMap { a in Say.minutes(job.place.map(a.km)) }.map { "About \($0) minutes away" } ?? "They’ll be with you soon")
        case .arrived: ("\(name) is at your door", "Check the face and name match before you open.")
        default: ("\(name) is working", "You can call or message any time.")
        }
    }
    private var step: Int { switch job.status { case .booked: -1; case .onWay: 0; case .arrived: 1; default: 2 } }

    var body: some View {
        let (title, detail) = words
        Screen(spacing: 0, padded: false, refresh: reload) {
            if let place = job.place { JobMap(to: place, from: job.status == .onWay ? at : nil, label: "Map. \(title). \(detail)").frame(height: 290) }
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 4) { Text(title).title(26); Text(detail).note() }.accessibilityAddTraits(.updatesFrequently)
                PersonRow(id: fixer.id, name: fixer.name, photo: fixer.photo, detail: "\(Catalog.trade(fixer.trade).name), \(job.price.naira)", role: .client)
                if let code = job.code {
                    HStack(spacing: 14) {
                        Text("Give \(name) this code at your door. The job only starts once they enter it.").font(.onest(15, .regular)).frame(maxWidth: .infinity, alignment: .leading)
                        Text(code).font(.onest(30, .heavy)).tracking(2).accessibilityLabel(code.map(String.init).joined(separator: " ")).accessibilityIdentifier("start-code")
                    }
                    .padding(16).background(Brand.peach, in: .rect(cornerRadius: 18))
                }
                StepsList(steps: ["On the way", "At your door", "Working", "Finished and paid"], current: step)
                VStack(spacing: 0) {
                    if job.status == .arrived {
                        LinkButton("I’m not going ahead with this job", color: Brand.sub) {
                            app.question = Question(title: "Not going ahead?", message: "You’ll pay \(name)’s visit fee of \(visitFee) for coming, and nothing else.", yes: "Pay \(visitFee) and end") { _ = await act("visit-only", [:], nil) }
                        }
                    }
                    if job.status != .working { LinkButton("Cancel job", color: Brand.sub) { app.question = cancelQuestion(job, act: act) } }
                    LinkButton("Report a problem", color: Brand.sub) { app.go(.report(userId: fixer.id, name: fixer.name, jobId: job.id)) }
                }
            }
            .padding(20)
        }
    }
}

// MARK: Paying

private struct PayView: View {
    let job: Job
    let fixer: FixerCard
    let reload: () async -> Void
    @Environment(AppModel.self) private var app
    @State private var picked: PayMethod?
    @State private var pageOpened = false

    private var methods: [PayMethod] { app.config?.payMethods ?? [.cash] }
    private var how: PayMethod { picked ?? job.payMethod ?? methods.first ?? .cash }
    private var cashSent: Bool { job.payMethod == .cash }
    private var name: String { fixer.name.firstName }

    var body: some View {
        Screen(refresh: reload) {
            Text("Pay \(name)").title()
            VStack(spacing: 12) {
                InfoRow(job.visitOnly ? "Visit fee" : "Agreed price", job.price.naira)
                Brand.line.frame(height: 1)
                HStack { Text("Total").font(.onest(17, .bold)); Spacer(); Text(job.price.naira).font(.onest(32, .heavy)) }.accessibilityElement(children: .combine)
            }
            .padding(18).background(Brand.surface, in: .rect(cornerRadius: 20))
            VStack(alignment: .leading, spacing: 10) {
                Text("How do you want to pay?").heading()
                ForEach(methods, id: \.self) { m in
                    Button { picked = m } label: {
                        HStack(spacing: 14) {
                            Circle().fill(.white).strokeBorder(how == m ? Brand.ink : Brand.hint, lineWidth: how == m ? 7 : 2).frame(width: 24, height: 24)
                            Text(m.name).font(.onest(17, .semibold))
                            Spacer()
                        }
                        .foregroundStyle(Brand.ink).padding(.horizontal, 16).frame(minHeight: 62).background(how == m ? Brand.peach : Brand.surface, in: .rect(cornerRadius: 16))
                    }
                    .buttonStyle(.press).accessibilityLabel(m.name).accessibilityAddTraits(how == m ? .isSelected : [])
                }
            }
            LinkButton("Report a problem", color: Brand.sub) { app.go(.report(userId: fixer.id, name: fixer.name, jobId: job.id)) }
        } footer: {
            if cashSent, how == .cash { Text("Hand \(name) \(job.price.naira). This closes once they confirm.").note().multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.vertical, 8) }
            else { MainButton(how == .cash ? "I’m paying \(job.price.naira) in cash" : "Pay \(job.price.naira)", action: pay) }
        }
        .navigationTitle(job.visitOnly ? "Visit finished" : "Job finished")
        .task { // the bank's message can take a few seconds to arrive after the payment page closes
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(5))
                if !Task.isCancelled, pageOpened || cashSent { await reload() }
            }
        }
    }

    private func pay() async {
        await app.attempt {
            let reply: JobReply = try await API.shared.send("POST", "jobs/\(job.id)/pay", ["method": how.rawValue])
            if let url = reply.url.flatMap(URL.init) {
                pageOpened = true
                await app.showPage(url)
                let _: JobReply? = try? await API.shared.send("POST", "jobs/\(job.id)/check-payment")
            }
            await reload()
        }
    }
}

// MARK: Rating

private struct RateView: View {
    let fixer: FixerCard
    let act: JobAction
    @Environment(AppModel.self) private var app
    @State private var stars = 0
    @State private var tags: [String] = []
    @State private var comment = ""

    var body: some View {
        Screen {
            VStack(spacing: 18) {
                Avatar(name: fixer.name, photo: fixer.photo, size: 110)
                Text("How was \(fixer.name.firstName)?").title().multilineTextAlignment(.center)
                HStack(spacing: 10) {
                    ForEach(1...5, id: \.self) { n in
                        Button { stars = n } label: { Star(size: 46, color: n <= stars ? Brand.orange : Color(hex: 0xDDD3DC)) }
                            .buttonStyle(.press).accessibilityLabel("\(n) \(n == 1 ? "star" : "stars")").accessibilityAddTraits(n == stars ? .isSelected : [])
                    }
                }
                Text("What stood out?").note()
                Wrap(centered: true) {
                    ForEach(["On time", "Neat work", "Fair price", "Friendly"], id: \.self) { t in
                        Chip(title: t, on: tags.contains(t)) { if tags.contains(t) { tags.removeAll { $0 == t } } else { tags.append(t) } }
                    }
                }
            }
            .frame(maxWidth: .infinity).padding(.top, 10)
            InputField("Anything to add? (optional)", text: $comment, limit: 500, lines: 3)
        } footer: {
            MainButton(stars > 0 ? "Send rating" : "Tap a star to rate", enabled: stars > 0) {
                if await act("rate", ["stars": stars, "tags": tags, "comment": comment], "Thanks. Your rating helps other clients.") { app.goHome() }
            }
        }
        .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Not now") { app.goHome() } } }
    }
}

// MARK: Over

private struct ClosedJobView: View {
    let job: Job
    @Environment(AppModel.self) private var app
    private var paid: Bool { job.status == .paid }

    var body: some View {
        Screen {
            Text(paid ? "All done" : job.status == .cancelled ? "This job was cancelled" : "This job ran out of time").title()
            if job.status == .expired { Text("No one took it before the time was up. A higher price or a later day can help.").note() }
            if let photo = job.photo { RemotePhoto(id: photo, label: "Photo of the job").frame(height: 170).clipShape(.rect(cornerRadius: 20)) }
            Text(job.description).note()
            if let f = job.fixer { PersonRow(id: f.id, name: f.name, photo: f.photo, detail: Catalog.trade(f.trade).name, role: .client, canCall: paid) }
            VStack(spacing: 12) {
                InfoRow(job.visitOnly ? "Visit fee" : "Price", job.price.naira)
                if paid { InfoRow("Paid with", (job.payMethod ?? .cash).name) }
                if let r = job.review { InfoRow("Your rating") { RatingLabel(value: Double(r.stars)) } }
            }
            if let f = job.fixer { LinkButton("Report a problem", color: Brand.sub) { app.go(.report(userId: f.id, name: f.name, jobId: job.id)) } }
        } footer: {
            if paid, let f = job.fixer { MainButton("Book \(f.name.firstName) again") { app.go(.post(trade: job.trade, fixerId: f.id, fixerName: f.name)) } }
            else { MainButton("Post it again") { app.go(.post(trade: job.trade)) } }
        }
        .navigationTitle("\(Catalog.trade(job.trade).name) job")
    }
}
