import SwiftUI

struct WithdrawView: View {
    let balance: Int
    @Environment(AppModel.self) private var app
    @State private var amount: Int
    @State private var bank = ""
    @State private var number = ""
    @State private var name = ""

    init(balance: Int) { self.balance = balance; _amount = State(initialValue: balance) }
    private var ready: Bool { amount <= balance && amount >= 1000 && bank.trimmed.count >= 2 && number.count == 10 && name.trimmed.count >= 2 }

    var body: some View {
        Screen {
            Text("How much?").title()
            VStack(alignment: .leading, spacing: 8) {
                PriceStepper(value: $amount, minimum: 1000, label: "amount")
                Text("You have \(balance.naira). The least you can withdraw is ₦1,000.").note(15)
            }
            InputField("Bank", text: $bank, hint: "GTBank", limit: 60).textInputAutocapitalization(.words).autocorrectionDisabled()
            InputField("Account number", text: $number, hint: "10 digits", limit: 10).keyboardType(.numberPad).onChange(of: number) { _, new in if new.digits(10) != new { number = new.digits(10) } }
            InputField("Name on the account", text: $name, limit: 80).textInputAutocapitalization(.words).autocorrectionDisabled()
            Text("Check the details. Money sent to the wrong account may not come back.").note(14, Brand.ink)
        } footer: {
            MainButton(amount > balance ? "You have \(balance.naira)" : "Withdraw \(amount.naira)", enabled: ready) {
                await app.attempt {
                    let _: Done = try await API.shared.send("POST", "fixer/withdrawals", ["amount": amount, "bank": bank, "accountNumber": number, "accountName": name])
                    app.say("\(amount.naira) is on its way to \(bank).")
                    app.back()
                }
            }
        }
        .navigationTitle("Withdraw to bank")
        .onAppear { if name.isEmpty { name = app.me?.name ?? "" } }
    }
}

struct ReportView: View {
    let userId: String
    let name: String
    let jobId: String?
    @Environment(AppModel.self) private var app
    @State private var why = ""

    var body: some View {
        let first = name.firstName
        Screen {
            Text("What happened with \(first)?").title()
            Text("Our team reads every report. \(first) won’t know it was you. If you’re in danger, call 112 first.").note()
            InputField("Tell us what happened", text: $why, limit: 1000, lines: 5)
            LinkButton("Block \(first)", color: Brand.red) {
                app.question = Question(title: "Block \(first)?", message: "You won’t see each other or be able to call, message or book. You can undo this from your account.", yes: "Block", danger: true) {
                    await app.attempt {
                        let _: Done = try await API.shared.send("POST", "blocks", ["userId": userId])
                        app.say("\(first) is blocked.")
                        app.goHome()
                    }
                }
            }
        } footer: {
            MainButton("Send report", enabled: why.trimmed.count >= 5) {
                await app.attempt {
                    let _: Done = try await API.shared.send("POST", "reports", ["userId": userId, "jobId": jobId, "reason": why])
                    app.say("Thanks. Our team will look into it.")
                    app.back()
                }
            }
        }
        .navigationTitle("Report a problem")
    }
}

struct PrivacyView: View {
    @Environment(AppModel.self) private var app
    @State private var blocked = Loader<[BlockedPerson]>()

    var body: some View {
        Screen {
            VStack(spacing: 0) {
                MenuRow(.shield, "Privacy policy") { await app.showPage(API.shared.page("privacy")) }
                MenuRow(.id, "Terms") { await app.showPage(API.shared.page("terms")) }
            }
            VStack(alignment: .leading, spacing: 6) {
                Text("People you blocked").heading()
                ForEach(blocked.value ?? []) { b in
                    HStack {
                        Text(b.name).font(.onest(16)).frame(maxWidth: .infinity, alignment: .leading)
                        MainButton("Unblock", kind: .soft, small: true) {
                            await app.attempt { let _: Done = try await API.shared.send("DELETE", "blocks/\(b.id)") }
                            await load()
                        }
                        .fixedSize()
                    }
                    .padding(.vertical, 10).underlined()
                }
                if blocked.value?.isEmpty ?? true { Text("No one.").note() }
            }
            VStack(alignment: .leading, spacing: 10) {
                Text("Delete your account").heading()
                Text("This removes your name, number, photos, ID and messages. It can’t be undone. We keep payment records without your details, because the law asks us to.").note()
                MenuRow(.trash, "Delete my account", danger: true) {
                    app.question = Question(title: "Delete your account?", message: "Everything about you goes for good.", yes: "Delete for good", no: "Keep my account", danger: true) { await delete(forfeit: false) }
                }
            }
        }
        .navigationTitle("Privacy and your data")
        .task { await load() }
    }

    private func load() async { await blocked.load("blocks") }

    private func delete(forfeit: Bool) async {
        do {
            let _: Done = try await API.shared.send("DELETE", "me", ["forfeit": forfeit])
            app.forget()
            app.say("Your account is deleted.")
        } catch let e as APIError where e.code == "balance" {
            app.question = Question(title: "Leave your balance behind?", message: "You still have money in Hoofix. If you delete now, you give it up.", yes: "Delete anyway", no: "Keep my account", danger: true) { await delete(forfeit: true) }
        } catch { app.say(error.localizedDescription) }
    }
}
