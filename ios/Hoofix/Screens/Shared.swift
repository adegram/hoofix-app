import SwiftUI

/// A Fixer in a list. Tapping opens their profile.
struct FixerRow: View {
    let fixer: FixerCard
    @Environment(AppModel.self) private var app
    var body: some View {
        Button { app.go(.fixer(id: fixer.id)) } label: {
            HStack(spacing: 14) {
                Avatar(name: fixer.name, photo: fixer.photo, size: 62).overlay(alignment: .bottomTrailing) {
                    if fixer.online == true { Circle().fill(Brand.green).stroke(.white, lineWidth: 3).frame(width: 14, height: 14).offset(x: 2, y: 2) }
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text(fixer.name).font(.onest(17, .bold)).lineLimit(1)
                    Text("\(Catalog.trade(fixer.trade).name), \(Say.away(fixer.km))").font(.onest(15, .regular)).foregroundStyle(Brand.sub)
                    HStack(spacing: 8) { RatingLabel(value: fixer.rating); Text("\(fixer.jobsDone) \(fixer.jobsDone == 1 ? "job" : "jobs")").font(.onest(15, .regular)).foregroundStyle(Brand.sub) }
                }
                .multilineTextAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading)
                VStack(alignment: .trailing) {
                    Text(fixer.visitFee.naira).font(.onest(17, .bold))
                    Text("visit fee").font(.onest(14, .regular)).foregroundStyle(Brand.sub)
                }
            }
            .foregroundStyle(Brand.ink).padding(.vertical, 14).contentShape(.rect)
        }
        .buttonStyle(.press).underlined()
        .accessibilityLabel("\(fixer.name), \(Catalog.trade(fixer.trade).name), \(Say.away(fixer.km)), visit fee \(fixer.visitFee.naira)")
    }
}

/// The other person on a job, with ways to reach them.
struct PersonRow: View {
    let id: String
    let name: String
    var photo: String?
    let detail: String
    /// Which side of the job I am on.
    let role: Side
    var canCall = true
    @Environment(AppModel.self) private var app
    var body: some View {
        HStack(spacing: 14) {
            Avatar(name: name, photo: photo)
            VStack(alignment: .leading) {
                Text(name).font(.onest(17, .bold))
                Text(detail).font(.onest(15, .regular)).foregroundStyle(Brand.sub)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if canCall { IconButton(.phone, "Call \(name.firstName)") { await app.call(id, name) } }
            IconButton(.chat, "Message \(name.firstName)") { await app.openChat(with: id, as: role) }
        }
    }
}

/// The dark card for a job that's under way.
struct LiveCard: View {
    let title: String
    let detail: String
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(title).font(.onest(19, .bold))
                    Text(detail).font(.onest(16, .regular)).foregroundStyle(Brand.pale).lineLimit(2)
                }
                .multilineTextAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading)
                Icon(.next, color: .white)
            }
            .foregroundStyle(.white).padding(18).background(Brand.plum, in: .rect(cornerRadius: 22))
        }
        .buttonStyle(.press)
    }
}

/// Switches between the Client and Fixer sides.
struct SwitchCard: View {
    let title: String
    let detail: String
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {
                Icon(.swap, size: 26)
                VStack(alignment: .leading, spacing: 2) { Text(title).font(.onest(19, .bold)); Text(detail).font(.onest(15)) }.multilineTextAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading)
            }
            .foregroundStyle(Brand.ink).padding(18).background(Brand.orange, in: .rect(cornerRadius: 22))
        }
        .buttonStyle(.press)
    }
}

/// Message list, for either side.
struct InboxView: View {
    let side: Side
    @Environment(AppModel.self) private var app
    @State private var threads = Loader<[ChatThread]>()
    private var list: [ChatThread]? { threads.value?.filter { $0.role == side } }

    var body: some View {
        Screen(refresh: load) {
            Text("Messages").title()
            if let list {
                if list.isEmpty { EmptyState("No messages yet", side == .client ? "Open a Fixer’s profile to ask them something." : "When a client writes to you, it shows up here.") }
                VStack(spacing: 0) { ForEach(list, content: row) }
            } else { LoadingView(error: threads.error, retry: load) }
        }
        .keepFresh(on: [.message], load)
    }

    private func load() async { await threads.load("threads") }

    private func row(_ t: ChatThread) -> some View {
        Button { app.go(.chat(id: t.id)) } label: {
            HStack(spacing: 14) {
                Avatar(name: t.other.name, photo: t.other.photo)
                VStack(alignment: .leading, spacing: 2) {
                    HStack {
                        Text(t.other.name).font(.onest(17, .bold)).lineLimit(1)
                        Spacer()
                        Text(Say.date(t.at) == "Today" ? Say.clock(t.at) : Say.date(t.at)).font(.onest(14, .regular)).foregroundStyle(Brand.sub)
                    }
                    HStack {
                        Text(t.last).font(.onest(15, t.unread > 0 ? .bold : .regular)).foregroundStyle(t.unread > 0 ? Brand.ink : Brand.sub).lineLimit(1)
                        Spacer()
                        if t.unread > 0 { Text("\(t.unread)").font(.onest(13, .bold)).padding(.horizontal, 7).frame(minWidth: 22, minHeight: 22).background(Brand.orange, in: .capsule) }
                    }
                }
            }
            .foregroundStyle(Brand.ink).padding(.vertical, 14).contentShape(.rect)
        }
        .buttonStyle(.press).underlined()
    }
}

extension Job {
    /// One line about where a job stands, for the client.
    var clientLine: String {
        let name = fixer?.name.firstName ?? ""
        switch status {
        case .open:
            if let n = offerCount, n > 0 { return "\(n) \(n == 1 ? "offer" : "offers") to look at" }
            if let direct { return direct.declined ? "\(direct.name.firstName) can’t take it" : "Waiting for \(direct.name.firstName)" }
            return "Waiting for offers"
        case .booked: return "\(name) is booked"
        case .onWay: return "\(name) is on the way"
        case .arrived: return "\(name) is at your door"
        case .working: return "\(name) is working"
        case .finished: return "Pay \(name) \(price.naira)"
        case .paid: return "Finished"
        case .cancelled: return "Cancelled"
        case .expired: return "Ran out of time"
        }
    }
}
