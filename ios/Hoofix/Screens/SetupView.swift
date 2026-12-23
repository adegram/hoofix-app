import SwiftUI

/// Three short steps to become a Fixer. The same steps open one at a time for editing later.
struct SetupView: View {
    let part: SetupPart?
    @Environment(AppModel.self) private var app
    @State private var step = 1
    @State private var trade = "electric"
    @State private var fee = 3000
    @State private var bio = ""
    @State private var services: [EditableService] = []
    @State private var filled = false
    @State private var picking: API.PhotoKind?
    @State private var uploading: API.PhotoKind?

    struct EditableService: Identifiable { let id = UUID(); var name: String; var price: Int }

    private var profile: Me.FixerProfile? { app.me?.fixer }
    private var live: Bool { profile?.status == .approved }

    var body: some View {
        Group {
            switch step {
            case 1: skill
            case 2: prices
            default: photos
            }
        }
        .navigationTitle(title)
        .navigationBarBackButtonHidden(part == nil && step > 1)
        .toolbar {
            if part == nil, step > 1 { ToolbarItem(placement: .topBarLeading) { Button { step -= 1 } label: { Image(systemName: "chevron.left") }.accessibilityLabel("Go back") } }
        }
        .photoSource(for: $picking) { kind, image in await add(image, as: kind) }
        .onAppear {
            guard !filled else { return }
            filled = true
            step = part == nil ? 1 : part == .prices ? 2 : 3
            if let p = profile { trade = p.trade; fee = p.visitFee; bio = p.bio }
            let known = profile?.services ?? []
            use(known.isEmpty ? Catalog.trade(trade).services : known)
        }
    }

    private var title: String {
        switch part {
        case nil: "Step \(step) of 3"
        case .prices: "Prices and visit fee"
        case .work: "Photos of your work"
        case .documents: "ID and photo"
        }
    }

    private func use(_ list: [Service]) { services = list.map { EditableService(name: $0.name, price: $0.price) } }

    private func save(_ extra: [String: Any?] = [:]) async throws {
        var body: [String: Any?] = ["trade": trade, "visitFee": fee, "bio": bio, "services": services.filter { $0.name.trimmed.count > 1 }.map { ["name": $0.name, "price": $0.price] as [String: Any] }]
        body.merge(extra) { $1 }
        app.me = try await API.shared.send("PUT", "fixer", body)
    }

    // MARK: Step 1

    private var skill: some View {
        Screen {
            Text("What do you do?").title()
            Text("Pick your main skill.").note()
            LazyVGrid(columns: [GridItem(spacing: 10), GridItem()], spacing: 10) {
                ForEach(Catalog.trades) { t in
                    Button { if trade != t.key { trade = t.key; use(t.services) } } label: {
                        VStack(alignment: .leading) {
                            Icon(path: t.icon, size: 26, weight: 1.9)
                            Spacer(minLength: 12)
                            Text(t.name).font(.onest(16, .semibold))
                        }
                        .foregroundStyle(Brand.ink).padding(14).frame(maxWidth: .infinity, minHeight: 92, alignment: .leading)
                        .background(trade == t.key ? Brand.orange : Brand.surface, in: .rect(cornerRadius: 18))
                    }
                    .buttonStyle(.press).accessibilityAddTraits(trade == t.key ? .isSelected : [])
                }
            }
        } footer: {
            MainButton("Continue") { if await app.attempt({ try await save() }) { step = 2 } }
        }
    }

    // MARK: Step 2

    private var prices: some View {
        Screen {
            Text(part == nil ? "Your profile" : "Your prices").title()
            Text("This is what clients see before they book you.").note()
            VStack(alignment: .leading, spacing: 8) {
                Text("Your visit fee").font(.onest(15, .semibold))
                PriceStepper(value: $fee, label: "visit fee")
                Text("Only paid if you come and the client doesn’t go ahead.").note(14)
            }
            VStack(alignment: .leading, spacing: 10) {
                Text("Your usual prices").heading()
                ForEach($services) { $s in
                    HStack(spacing: 8) {
                        TextField("What you do", text: $s.name).font(.onest(16)).inputBox().accessibilityLabel("Service name")
                        TextField("₦0", text: Binding { s.price == 0 ? "" : s.price.naira } set: { s.price = Int($0.digits(7)) ?? 0 })
                            .font(.onest(16, .bold)).keyboardType(.numberPad).inputBox().frame(width: 116).accessibilityLabel("Price for \(s.name)")
                        Button { services.removeAll { $0.id == s.id } } label: { Icon(.close, size: 20, color: Brand.sub).frame(width: 32, height: 44).contentShape(.rect) }.accessibilityLabel("Remove \(s.name)")
                    }
                }
                if services.count < 10 { LinkButton("Add another") { services.append(EditableService(name: "", price: 5000)) } }
            }
            InputField("A line about you (optional)", text: $bio, hint: "8 years fixing homes around Yaba.", limit: 400, lines: 3)
        } footer: {
            MainButton(part == nil ? "Continue" : "Save") {
                guard await app.attempt({ try await save() }) else { return }
                if part == nil { step = 3 } else { app.back() }
            }
        }
    }

    // MARK: Step 3

    private var explanation: String {
        if part == .work { return "Clear, bright photos get more bookings. You can add up to 12." }
        return live ? "If you change your ID or photo, we’ll check your profile again before you can go online." : "We check every Fixer before their profile goes live."
    }

    private var photos: some View {
        let work = profile?.work ?? []
        return Screen {
            Text(part == .work ? "Show off your work" : "Show clients they can trust you").title()
            Text(explanation).note()
            VStack(spacing: 12) {
                if part != .work {
                    photoRow(.id, .id, "Your ID", "NIN, voter’s card or passport", added: profile?.hasId == true)
                    photoRow(.face, .user, "A clear photo of you", "So clients know who to expect", added: profile?.photo != nil)
                }
                if !(part == .documents && live) {
                    photoRow(.work, .photo, part == .work && !work.isEmpty ? "Add another photo" : "Photos of your work", "Three or more is best", added: !work.isEmpty && part != .work)
                }
            }
            if !work.isEmpty, part != .documents {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 100), spacing: 10)], spacing: 10) {
                    ForEach(Array(work.enumerated()), id: \.element) { i, id in
                        RemotePhoto(id: id, label: "Work photo \(i + 1)").aspectRatio(1, contentMode: .fit).clipShape(.rect(cornerRadius: 16))
                            .overlay(alignment: .topTrailing) {
                                IconButton(.close, "Remove work photo \(i + 1)", size: 34) { app.question = Question(title: "Remove this photo?", yes: "Remove", danger: true) { await remove(id) } }.offset(x: 4, y: -4)
                            }
                    }
                }
            }
            if part != .work { Text("Only the Hoofix team sees your ID. Clients see your photo and your work.").note(14) }
        } footer: {
            if part == nil || !live {
                MainButton("Send for checking", enabled: profile?.hasId == true && profile?.photo != nil && !work.isEmpty && uploading == nil) {
                    await app.attempt {
                        app.me = try await API.shared.send("POST", "fixer/submit")
                        app.setSide(.fixer)
                        app.goHome()
                    }
                }
            } else { MainButton("Done", kind: .soft) { app.back() } }
        }
    }

    private func photoRow(_ kind: API.PhotoKind, _ icon: IconName, _ title: String, _ detail: String, added: Bool) -> some View {
        Button { picking = kind } label: {
            HStack(spacing: 14) {
                RoundedRectangle(cornerRadius: 14).fill(.white).frame(width: 48, height: 48).overlay {
                    if kind == .face, let photo = profile?.photo { RemotePhoto(id: photo, label: "").clipShape(.rect(cornerRadius: 14)) } else { Icon(added ? .check : icon, size: 24) }
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.onest(17, .bold))
                    Text(uploading == kind ? "Adding your photo" : added ? "Added. Tap to change" : detail).font(.onest(15, .regular)).foregroundStyle(Brand.sub)
                }
                .multilineTextAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading)
                if uploading == kind { ProgressView() }
            }
            .foregroundStyle(Brand.ink).padding(16).background(added ? Brand.greenLight : Brand.surface, in: .rect(cornerRadius: 18))
        }
        .buttonStyle(.press).disabled(uploading != nil).accessibilityLabel("\(title). \(added ? "Added" : detail)")
    }

    private func add(_ image: UIImage, as kind: API.PhotoKind) async {
        uploading = kind
        await app.attempt {
            let id = try await API.shared.upload(image, as: kind)
            switch kind {
            case .id: try await save(["idFileId": id])
            case .face: try await save(["faceId": id])
            default: await app.refreshMe()
            }
        }
        uploading = nil
    }

    private func remove(_ id: String) async {
        await app.attempt {
            let _: Done = try await API.shared.send("DELETE", "files/\(id)")
            await app.refreshMe()
        }
    }
}
