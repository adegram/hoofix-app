import SwiftUI

/// The shape most screens share: scrolling content, with an optional bar of buttons fixed at the bottom.
struct Screen<Content: View, Footer: View>: View {
    var spacing: CGFloat = 20
    var padded = true
    var refresh: (() async -> Void)?
    @ViewBuilder let content: Content
    @ViewBuilder let footer: Footer

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: spacing) { content }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(padded ? EdgeInsets(top: 12, leading: 20, bottom: 28, trailing: 20) : EdgeInsets())
        }
        .scrollDismissesKeyboard(.immediately)
        .modifier(Refresh(action: refresh))
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if Footer.self != EmptyView.self {
                HStack(spacing: 10) { footer }
                    .padding(EdgeInsets(top: 12, leading: 20, bottom: 12, trailing: 20)).frame(maxWidth: .infinity)
                    .background(alignment: .top) { Color.white.ignoresSafeArea(edges: .bottom).overlay(alignment: .top) { Brand.line.frame(height: 1) } }
            }
        }
        .background(.white).foregroundStyle(Brand.ink).font(.onest(16))
        .navigationBarTitleDisplayMode(.inline)
    }
}

extension Screen where Footer == EmptyView {
    init(spacing: CGFloat = 20, padded: Bool = true, refresh: (() async -> Void)? = nil, @ViewBuilder content: () -> Content) {
        self.init(spacing: spacing, padded: padded, refresh: refresh, content: content, footer: { EmptyView() })
    }
}

private struct Refresh: ViewModifier {
    let action: (() async -> Void)?
    func body(content: Content) -> some View { if let action { content.refreshable { await action() } } else { content } }
}

/// First load, or a load that failed.
struct LoadingView: View {
    var error: String?
    var retry: () async -> Void = {}
    var body: some View {
        VStack(spacing: 16) {
            if let error {
                Text(error).note().multilineTextAlignment(.center)
                MainButton("Try again", kind: .soft, small: true, action: retry).fixedSize()
            } else { ProgressView().controlSize(.large).tint(Brand.orange) }
        }
        .padding(40).frame(maxWidth: .infinity, minHeight: 240).frame(maxHeight: .infinity)
    }
}

struct EmptyState<Extra: View>: View {
    let title: String
    let text: String
    @ViewBuilder let extra: Extra
    init(_ title: String, _ text: String, @ViewBuilder extra: () -> Extra = { EmptyView() }) { self.title = title; self.text = text; self.extra = extra() }
    var body: some View {
        VStack(spacing: 10) {
            Text(title).heading()
            Text(text).note()
            extra.padding(.top, 8)
        }
        .multilineTextAlignment(.center).padding(.vertical, 40).padding(.horizontal, 12).frame(maxWidth: .infinity)
    }
}

/// A name on the left, a value on the right.
struct InfoRow<Value: View>: View {
    let label: String
    let value: Value
    init(_ label: String, @ViewBuilder value: () -> Value) { self.label = label; self.value = value() }
    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 16) {
            Text(label).font(.onest(16, .regular)).foregroundStyle(Brand.sub).frame(maxWidth: .infinity, alignment: .leading)
            value
        }
        .accessibilityElement(children: .combine)
    }
}
extension InfoRow where Value == Text {
    init(_ label: String, _ text: String) { self.init(label) { Text(text).font(.onest(16, .semibold)) } }
}

struct RatingLabel: View {
    let value: Double?
    var body: some View {
        HStack(spacing: 4) {
            Star(color: value == nil ? Brand.muted : Brand.orange)
            Text(value.map { String(format: "%.1f", $0) } ?? "New").font(.onest(15, .bold))
        }
        .accessibilityElement(children: .ignore).accessibilityLabel(value.map { String(format: "Rated %.1f", $0) } ?? "New")
    }
}

/// A photo from the server that fills its space.
struct RemotePhoto: View {
    let id: String
    let label: String
    var body: some View {
        Color.clear.overlay {
            AsyncImage(url: API.shared.photo(id), transaction: Transaction(animation: .easeOut(duration: 0.15))) { phase in
                if let image = phase.image { image.resizable().scaledToFill() } else { Brand.surface }
            }
        }
        .clipped().contentShape(.rect).accessibilityElement().accessibilityLabel(label).accessibilityAddTraits(.isImage)
    }
}

/// Someone's photo, or their initials on a colour.
struct Avatar: View {
    let name: String
    var photo: String?
    var size: CGFloat = 56
    private static let tints: [UInt] = [0xD9C8F0, 0xF7B7C5, 0xFFD3BA, 0xBFE3E0, 0xFFC94D, 0xD3E2B8, 0xB9C6E4]
    private var tint: Color { Color(hex: Self.tints[name.unicodeScalars.reduce(0) { $0 + Int($1.value) } % Self.tints.count]) }
    private var initials: String { name.split(separator: " ").prefix(2).compactMap { $0.first.map(String.init) }.joined().uppercased() }
    var body: some View {
        ZStack {
            tint
            Text(initials).font(.custom(Font.Onest.heavy.rawValue, fixedSize: size * 0.38)).foregroundStyle(Brand.ink)
            if let photo { AsyncImage(url: API.shared.photo(photo)) { $0.resizable().scaledToFill() } placeholder: { Color.clear }.frame(width: size, height: size) }
        }
        .frame(width: size, height: size).clipShape(.rect(cornerRadius: size * 0.28)).accessibilityHidden(true)
    }
}

/// The steps of a job, with the current one marked.
struct StepsList: View {
    let steps: [String]
    let current: Int
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            ForEach(Array(steps.enumerated()), id: \.offset) { i, step in
                HStack(spacing: 12) {
                    Circle().fill(i < current ? Brand.green : i == current ? Brand.orange : Brand.muted).frame(width: 24, height: 24)
                        .overlay { if i < current { Icon(.check, size: 15, color: .white, weight: 3) } }
                    Text(step).font(.onest(16, i == current ? .bold : .medium)).foregroundStyle(i <= current ? Brand.ink : Brand.sub)
                }
                .accessibilityElement(children: .ignore).accessibilityLabel("\(step), \(i < current ? "done" : i == current ? "now" : "next")")
            }
        }
    }
}

/// White clock and battery icons while a screen with a dark top is showing.
private struct WhiteClock: ViewModifier {
    @Environment(AppModel.self) private var app
    @State private var counted = false
    func body(content: Content) -> some View {
        content
            .onAppear { if !counted { counted = true; app.darkTop += 1 } }
            .onDisappear { if counted { counted = false; app.darkTop -= 1 } }
    }
}

extension View {
    func whiteClock() -> some View { modifier(WhiteClock()) }
}
