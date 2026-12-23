import SwiftUI

/// The first screen for anyone who isn't signed in.
struct WelcomeView: View {
    @Environment(AppModel.self) private var app
    private let rooms = [["electric", "hair"], ["painter", "carpenter"]]

    var body: some View {
        VStack(spacing: 0) {
            VStack(spacing: 0) {
                ForEach(rooms, id: \.self) { row in
                    HStack(spacing: 0) { ForEach(row, id: \.self) { RoomPicture(room: $0) } }
                }
            }
            .ignoresSafeArea(edges: .top)
            VStack(alignment: .leading, spacing: 14) {
                Logo(color: .white)
                Text("Who can fix it? Someone near you.").title(34)
                Text("Skilled people for your home, your hair and everything in between.").note(16, Brand.pale)
                VStack(spacing: 10) {
                    MainButton("Create an account") { app.go(.role) }
                    MainButton("I already have an account", kind: .plum) { app.joinAs = .client; app.go(.phone) }
                }
                .padding(.top, 6)
            }
            .foregroundStyle(.white).padding(24)
        }
        .background(Brand.plum)
        .toolbar(.hidden, for: .navigationBar)
        .whiteClock()
    }
}

/// One of the drawings of people at work.
struct RoomPicture: View {
    let room: String
    var alignment = Alignment.bottom
    var body: some View {
        Color.clear.overlay(alignment: alignment) { Image("room-\(room)").resizable().scaledToFill() }.clipped().accessibilityHidden(true)
    }
}

struct RoleView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        Screen {
            Text("How will you use Hoofix?").title()
            Text("You can switch between the two at any time.").note()
            choice("plumber", "I need a fixer", "Join as a Client and book skilled people", side: .client)
            choice("carpenter", "I am a Fixer", "Join as a Fixer and get paid", side: .fixer)
        }
    }

    private func choice(_ room: String, _ title: String, _ detail: String, side: Side) -> some View {
        let dark = side == .fixer
        return Button { app.joinAs = side; app.go(.phone) } label: {
            VStack(spacing: 0) {
                RoomPicture(room: room, alignment: .center).frame(height: 190)
                HStack(spacing: 12) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(title).font(.onest(21, .bold))
                        Text(detail).font(.onest(15, .regular)).foregroundStyle(dark ? Brand.pale : Brand.sub).multilineTextAlignment(.leading)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    Icon(.next, color: dark ? .white : Brand.ink)
                }
                .padding(18)
            }
            .foregroundStyle(dark ? .white : Brand.ink).background(dark ? Brand.plum : Brand.peach, in: .rect).clipShape(.rect(cornerRadius: 24))
        }
        .buttonStyle(.press).accessibilityLabel("\(title). \(detail)")
    }
}

struct PhoneView: View {
    @Environment(AppModel.self) private var app
    @State private var phone = ""
    @FocusState private var typing: Bool

    var body: some View {
        Screen {
            Text("What’s your phone number?").title()
            Text("We’ll text you a code to confirm it’s you.").note()
            HStack(alignment: .bottom, spacing: 10) {
                Text("+234").font(.onest(17, .semibold)).padding(.horizontal, 14).frame(height: 54).background(Brand.surface, in: .rect(cornerRadius: 14))
                InputField("Phone number", text: $phone, hint: "0801 555 0142", limit: 18).keyboardType(.phonePad).textContentType(.telephoneNumber).focused($typing)
            }
            HStack(spacing: 4) {
                Text("By continuing you agree to our")
                page("terms", "terms")
                Text("and")
                page("privacy policy", "privacy")
            }
            .font(.onest(14, .regular)).foregroundStyle(Brand.sub).lineLimit(1).minimumScaleFactor(0.7)
        } footer: {
            MainButton("Send code", enabled: phone.digits(20).count >= 10) {
                await app.attempt {
                    let sent: CodeSent = try await API.shared.send("POST", "auth/code", ["phone": phone])
                    app.go(.code(phone: sent.phone, hint: sent.devCode ?? ""))
                }
            }
        }
        .onAppear { typing = true }
    }

    private func page(_ title: String, _ path: String) -> some View {
        Button { Task { await app.showPage(API.shared.page(path)) } } label: { Text(title).font(.onest(14, .semibold)).underline() }
    }
}

struct CodeView: View {
    let phone: String
    @State var hint: String
    @Environment(AppModel.self) private var app
    @State private var code = ""
    @State private var canAskAgain = Date.now.addingTimeInterval(45)
    @FocusState private var typing: Bool

    var body: some View {
        Screen {
            Text("Enter your code").title()
            Text("We sent 6 digits to \(phone).").note()
            InputField("Code", text: $code, hint: "000000", limit: 6, size: 24, tracking: 6).keyboardType(.numberPad).textContentType(.oneTimeCode).focused($typing)
                .onChange(of: code) { old, new in
                    let digits = new.digits(6)
                    if digits != new { code = digits } else if digits.count == 6, old.count < 6 { Task { await check() } }
                }
            if !hint.isEmpty { Text("Demo: no text is sent. Your code is \(hint).").note() }
            TimelineView(.periodic(from: .now, by: 1)) { now in
                let left = Int(canAskAgain.timeIntervalSince(now.date).rounded(.up))
                if left > 0 { Text("You can ask for a new code in \(left) seconds.").note(15) }
                else {
                    LinkButton("Send a new code") {
                        await app.attempt {
                            let sent: CodeSent = try await API.shared.send("POST", "auth/code", ["phone": phone])
                            hint = sent.devCode ?? ""
                            canAskAgain = .now.addingTimeInterval(45)
                            app.say("We sent a new code.")
                        }
                    }
                }
            }
        } footer: {
            MainButton("Confirm", enabled: code.count == 6) { await check() }
        }
        .onAppear { typing = true }
    }

    private func check() async {
        await app.attempt {
            let reply: SignedIn = try await API.shared.send("POST", "auth/verify", ["phone": phone, "code": code])
            app.signIn(reply)
        }
    }
}

/// Name and area. Shown once when joining, and again from the account page to change them.
struct DetailsView: View {
    @Environment(AppModel.self) private var app
    @State private var name = ""
    @State private var area = ""
    @State private var spot: Place?
    @State private var editing = false
    @State private var filled = false

    private var joiningAsFixer: Bool { app.joinAs == .fixer && !editing }
    private var explanation: String {
        if editing { return app.me?.fixer?.status == .approved ? "If you change your name, we’ll need to check your Fixer profile again." : "Fixers see your first name when you send a job." }
        return joiningAsFixer ? "Use the name on your ID. Clients see it before they book you." : "Fixers see your first name when you send a job."
    }

    var body: some View {
        Screen {
            Text(editing ? "Your details" : "Nice to meet you").title()
            Text(explanation).note()
            InputField(joiningAsFixer ? "Full name" : "Your name", text: $name, hint: joiningAsFixer ? "Tunde Bakare" : "Ada Eze", limit: 60)
                .textContentType(.name).textInputAutocapitalization(.words).autocorrectionDisabled()
            AreaField(label: joiningAsFixer ? "Where do you work?" : "Where do you need help?", area: $area) { spot = nil }
            LinkButton("Use where I am now") {
                guard let here = await LocationService.shared.current() else { app.say("We couldn’t get your location. Pick your area instead."); return }
                spot = here
                area = here.nearestArea.name
            }
        } footer: {
            MainButton(editing ? "Save" : joiningAsFixer ? "Continue" : "Find a fixer", enabled: name.trimmed.count >= 2 && !area.isEmpty, action: save)
        }
        .onAppear {
            guard !filled, let me = app.me else { return }
            filled = true
            name = me.name
            area = me.area
            editing = !me.name.isEmpty
        }
    }

    private func save() async {
        await app.attempt {
            let me: Me = try await API.shared.send("PATCH", "me", ["name": name, "area": area, "lat": spot?.lat, "lng": spot?.lng])
            if editing { app.me = me; app.back(); return }
            app.setSide(.client)
            app.path = app.joinAs == .fixer ? [.setup(nil)] : []
            app.me = me
        }
    }
}
