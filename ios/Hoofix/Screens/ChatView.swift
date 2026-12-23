import SwiftUI

struct ChatView: View {
    let id: String
    @Environment(AppModel.self) private var app
    @State private var loader = Loader<Conversation>()
    @State private var text = ""
    @State private var sending = false

    private var messages: [ChatMessage] { loader.value?.messages ?? [] }

    var body: some View {
        Group {
            if loader.value == nil { LoadingView(error: loader.error, retry: load) }
            else if messages.isEmpty { Text("Say hello, and ask anything before you book.").note().multilineTextAlignment(.center).padding(40).frame(maxWidth: .infinity, maxHeight: .infinity) }
            else { list }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) { composer }
        .background(.white).foregroundStyle(Brand.ink)
        .navigationTitle(loader.value?.other.name ?? "").navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if let other = loader.value?.other {
                ToolbarItemGroup(placement: .topBarTrailing) {
                    Button { app.go(.report(userId: other.id, name: other.name)) } label: { Icon(.flag) }.accessibilityLabel("Report or block")
                    Button { Task { await app.call(other.id, other.name) } } label: { Icon(.phone) }.accessibilityLabel("Call")
                }
            }
        }
        .keepFresh(load)
        .onReceive(app.live.events) { if case .message(let thread) = $0, thread == id { Task { await load() } } }
        .onChange(of: messages.count) { Task { await app.refreshMe() } } // opening a chat marks it read
    }

    private func load() async { await loader.load("threads/\(id)") }

    private var list: some View {
        ScrollView {
            LazyVStack(spacing: 8) {
                ForEach(Array(messages.enumerated()), id: \.element.id) { i, m in
                    let day = Say.date(m.at)
                    if i == 0 || Say.date(messages[i - 1].at) != day { Text(day).font(.onest(13)).foregroundStyle(Brand.sub).padding(.vertical, 6) }
                    bubble(m)
                }
            }
            .padding(20)
        }
        .defaultScrollAnchor(.bottom)
        .scrollDismissesKeyboard(.interactively)
    }

    private func bubble(_ m: ChatMessage) -> some View {
        VStack(alignment: .trailing, spacing: 2) {
            Text(m.text).font(.onest(16, .regular)).lineSpacing(3).textSelection(.enabled)
            Text(Say.clock(m.at)).font(.onest(12, .regular)).foregroundStyle(Brand.sub)
        }
        .padding(.vertical, 10).padding(.horizontal, 15).background(m.me ? Brand.peach : Brand.surface, in: .rect(cornerRadius: 18))
        .frame(maxWidth: .infinity, alignment: m.me ? .trailing : .leading).padding(m.me ? .leading : .trailing, 60)
    }

    private var composer: some View {
        HStack(alignment: .bottom, spacing: 10) {
            TextField("", text: $text, prompt: Text("Write a message").foregroundStyle(Brand.sub), axis: .vertical).lineLimit(1...5).font(.onest(17))
                .padding(.horizontal, 16).padding(.vertical, 14).frame(minHeight: 54).background(Brand.surface, in: .rect(cornerRadius: 16)).accessibilityLabel("Message")
                .onChange(of: text) { _, new in if new.count > 2000 { text = String(new.prefix(2000)) } }
            IconButton(.send, "Send", size: 54, background: Brand.orange, action: send)
        }
        .padding(.horizontal, 20).padding(.vertical, 12)
        .background { Color.white.ignoresSafeArea(edges: .bottom).overlay(alignment: .top) { Brand.line.frame(height: 1) } }
    }

    private func send() async {
        let words = text.trimmed
        guard !words.isEmpty, !sending else { return }
        sending = true
        text = ""
        let sent = await app.attempt {
            let m: ChatMessage = try await API.shared.send("POST", "threads/\(id)/messages", ["text": words])
            if !messages.contains(where: { $0.id == m.id }) { loader.value?.messages.append(m) }
        }
        if !sent { text = words }
        sending = false
    }
}
