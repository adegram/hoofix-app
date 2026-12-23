import SwiftUI

/// Everyone nearby with one skill.
struct FixerListView: View {
    let trade: Catalog.Trade
    @Environment(AppModel.self) private var app
    @State private var sort = "near"
    @State private var fixers = Loader<[FixerCard]>()
    private let sorts = [("near", "Nearest"), ("top", "Top rated"), ("low", "Lowest visit fee")]

    var body: some View {
        Screen(refresh: load) {
            ScrollView(.horizontal) { HStack(spacing: 8) { ForEach(sorts, id: \.0) { key, name in Chip(title: name, on: sort == key) { sort = key } } }.padding(.horizontal, 20) }
                .scrollIndicators(.hidden).padding(.horizontal, -20)
            if let list = fixers.value {
                VStack(spacing: 0) { ForEach(list) { FixerRow(fixer: $0) } }
                if list.isEmpty { Text("No \(trade.plural) near you yet. Post the job and we’ll tell them as they join.").note() }
            } else { LoadingView(error: fixers.error, retry: load) }
            VStack(alignment: .leading, spacing: 12) {
                Text("Not sure who to pick?").heading()
                Text("Describe the job once and let Fixers send you prices.").note()
                MainButton("Post a job") { app.go(.post(trade: trade.key)) }
            }
            .padding(18).background(Brand.peach, in: .rect(cornerRadius: 20))
        }
        .navigationTitle("\(trade.plural) near you")
        .task(id: sort) { await load() }
    }

    private func load() async { await fixers.load("fixers", ["trade": trade.key, "sort": sort]) }
}

struct FixerProfileView: View {
    let id: String
    @Environment(AppModel.self) private var app
    @State private var loader = Loader<FixerProfile>()

    var body: some View {
        Group {
            if let f = loader.value { page(f) } else { LoadingView(error: loader.error, retry: load) }
        }
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if let f = loader.value {
                ToolbarItem(placement: .topBarTrailing) { Button { app.go(.report(userId: f.id, name: f.name)) } label: { Icon(.flag) }.accessibilityLabel("Report or block") }
            }
        }
        .keepFresh(load)
    }

    private func load() async { await loader.load("fixers/\(id)") }

    private func page(_ f: FixerProfile) -> some View {
        Screen {
            HStack(spacing: 16) {
                Avatar(name: f.name, photo: f.photo, size: 92)
                VStack(alignment: .leading, spacing: 4) {
                    Text(f.name).title(25)
                    Text("\(Catalog.trade(f.trade).name), \(Say.away(f.km))").font(.onest(16, .regular)).foregroundStyle(Brand.sub)
                    HStack(spacing: 6) { Icon(.shield, size: 18, color: Brand.green); Text("ID checked").font(.onest(15, .semibold)).foregroundStyle(Brand.green) }
                }
            }
            stats(f)
            if !f.bio.isEmpty { Text(f.bio).note() }
            if !f.work.isEmpty {
                VStack(alignment: .leading, spacing: 12) {
                    Text("Their work").heading()
                    ScrollView(.horizontal) {
                        HStack(spacing: 10) { ForEach(Array(f.work.enumerated()), id: \.element) { i, id in RemotePhoto(id: id, label: "Work photo \(i + 1)").frame(width: 150, height: 150).clipShape(.rect(cornerRadius: 18)) } }.padding(.horizontal, 20)
                    }
                    .scrollIndicators(.hidden).padding(.horizontal, -20)
                }
            }
            VStack(alignment: .leading, spacing: 12) {
                Text("Usual prices").heading()
                ForEach(f.services, id: \.self) { InfoRow($0.name, "from \($0.price.naira)") }
                InfoRow("Visit fee", f.visitFee.naira)
                Text("The visit fee is only due if they come and you don’t go ahead with the job.").note(14)
            }
            VStack(alignment: .leading, spacing: 12) {
                Text("What clients say").heading()
                if f.reviews.isEmpty { Text("\(f.name.firstName) is new here. Be the first to book and leave a review.").note() }
                ForEach(Array(f.reviews.enumerated()), id: \.offset) { _, r in
                    VStack(alignment: .leading, spacing: 4) {
                        HStack { Text(r.by).font(.onest(16, .bold)); Spacer(); RatingLabel(value: Double(r.stars)) }
                        if !r.comment.isEmpty { Text(r.comment).note(16, Brand.ink) }
                        if !r.tags.isEmpty { Text(r.tags.joined(separator: ", ")).note(14) }
                    }
                    .padding(16).frame(maxWidth: .infinity, alignment: .leading).background(Brand.surface, in: .rect(cornerRadius: 18))
                }
            }
        } footer: {
            IconButton(.phone, "Call \(f.name.firstName)", size: 54) { await app.call(f.id, f.name) }
            IconButton(.chat, "Message \(f.name.firstName)", size: 54) { await app.openChat(with: f.id, as: .client) }
            MainButton("Book \(f.name.firstName)") { app.go(.post(trade: f.trade, fixerId: f.id, fixerName: f.name)) }
        }
    }

    private func stats(_ f: FixerProfile) -> some View {
        let minutes = Say.minutes(f.km)
        return HStack(alignment: .top) {
            stat(f.rating.map { String(format: "%.1f", $0) } ?? "New", f.ratingCount == 0 ? "no ratings yet" : "\(f.ratingCount) \(f.ratingCount == 1 ? "rating" : "ratings")", star: true)
            stat("\(f.jobsDone)", f.jobsDone == 1 ? "job done" : "jobs done")
            stat(f.online ? minutes.map { "\($0) min" } ?? "Online" : "Offline", f.online ? (minutes == nil ? "right now" : "to reach you") : "can book ahead")
        }
        .padding(.vertical, 14).background(Brand.surface, in: .rect(cornerRadius: 18))
    }

    private func stat(_ value: String, _ label: String, star: Bool = false) -> some View {
        VStack(spacing: 2) {
            HStack(spacing: 4) { if star { Star(size: 17) }; Text(value).font(.onest(19, .bold)) }
            Text(label).font(.onest(14, .regular)).foregroundStyle(Brand.sub).multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity).accessibilityElement(children: .combine)
    }
}

/// Describe a job and name a price, for everyone nearby or for one Fixer.
struct PostJobView: View {
    @State var trade: String
    let fixerId: String?
    let fixerName: String?
    @Environment(AppModel.self) private var app
    @State private var text = ""
    @State private var photo: String?
    @State private var when = "now"
    @State private var area = ""
    @State private var address = ""
    @State private var spot: Place?
    @State private var price = 0
    @State private var picking: API.PhotoKind?
    @State private var uploading = false

    init(trade: String, fixerId: String?, fixerName: String?) {
        _trade = State(initialValue: trade)
        _price = State(initialValue: Catalog.trade(trade).base)
        self.fixerId = fixerId
        self.fixerName = fixerName
    }

    private var skill: Catalog.Trade { Catalog.trade(trade) }
    private var missing: String? { text.trimmed.count < 5 ? "Say what the job is" : address.trimmed.count < 4 ? "Add the address" : nil }

    var body: some View {
        Screen(spacing: 24) {
            if fixerId == nil {
                VStack(alignment: .leading, spacing: 10) {
                    Text("Who do you need?").heading()
                    ScrollView(.horizontal) { HStack(spacing: 8) { ForEach(Catalog.trades) { t in Chip(title: t.name, on: trade == t.key) { trade = t.key; price = t.base } } }.padding(.horizontal, 20) }.scrollIndicators(.hidden).padding(.horizontal, -20)
                }
            }
            InputField("What’s the job?", text: $text, hint: skill.hint, limit: 600, lines: 3, big: true)
            photoPart
            VStack(alignment: .leading, spacing: 14) {
                Text("Where?").heading()
                AreaField(label: "Area", hint: "Pick an area", area: $area) { spot = nil }
                InputField("Street and house number", text: $address, hint: "12 Herbert Macaulay Way").textContentType(.fullStreetAddress).autocorrectionDisabled()
                Text("Only the Fixer you choose sees this.").note(14)
                LinkButton("Use where I am now") {
                    guard let here = await LocationService.shared.current() else { app.say("We couldn’t get your location. Pick your area instead."); return }
                    spot = here
                    area = here.nearestArea.name
                    app.say("Got it. Add your street and house number too.")
                }
            }
            VStack(alignment: .leading, spacing: 10) {
                Text("When?").heading()
                Wrap { ForEach(Say.whens, id: \.0) { key, name in Chip(title: name, on: when == key) { when = key } } }
            }
            VStack(alignment: .leading, spacing: 10) {
                Text("Your price").heading()
                PriceStepper(value: $price)
                Text("\(skill.plural) usually charge from \(skill.lowestPrice.naira).").note(15)
            }
        } footer: {
            MainButton(missing ?? (fixerName.map { "Send to \($0.firstName)" } ?? "Get offers"), enabled: missing == nil && !uploading, action: send)
        }
        .navigationTitle(fixerName.map { "Book \($0)" } ?? "Post a job")
        .photoSource(for: $picking) { _, image in
            uploading = true
            await app.attempt { photo = try await API.shared.upload(image, as: .job) }
            uploading = false
        }
        .onAppear { if area.isEmpty { area = app.me?.area ?? "" } }
    }

    @ViewBuilder private var photoPart: some View {
        if let photo {
            HStack(spacing: 14) {
                RemotePhoto(id: photo, label: "Your photo of the job").frame(width: 84, height: 84).clipShape(.rect(cornerRadius: 16))
                MainButton("Remove photo", kind: .soft, small: true) { self.photo = nil }
            }
        } else {
            Button { picking = .job } label: {
                HStack(spacing: 10) { Icon(.camera); Text(uploading ? "Adding your photo" : "Add a photo").font(.onest(16, .semibold)) }
                    .foregroundStyle(Brand.ink).frame(maxWidth: .infinity, minHeight: 54).background(Brand.surface, in: .rect(cornerRadius: 16))
            }
            .buttonStyle(.press).disabled(uploading).opacity(uploading ? 0.6 : 1)
        }
    }

    private func send() async {
        await app.attempt {
            // Best guess first: where they are, then their saved spot, then the middle of the area.
            var place = spot
            if place == nil, let me = app.me, me.area == area, let lat = me.lat, let lng = me.lng { place = Place(lat: lat, lng: lng) }
            place = place ?? Catalog.area(area)?.place
            let job: Job = try await API.shared.send("POST", "jobs", ["trade": trade, "description": text, "price": price, "when": when, "area": area, "address": address, "lat": place?.lat, "lng": place?.lng, "photoId": photo, "fixerId": fixerId])
            app.path = [.job(id: job.id)]
            Task { await Notifications.ask() }
        }
    }
}
