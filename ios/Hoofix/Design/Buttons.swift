import SwiftUI

/// The main button. It shows a spinner and ignores taps until its work is done, so a double tap can't send twice.
struct MainButton: View {
    enum Kind { case main, soft, dark, plum }
    let title: String
    var kind = Kind.main
    var small = false
    var enabled = true
    let action: () async -> Void
    @State private var working = false

    init(_ title: String, kind: Kind = .main, small: Bool = false, enabled: Bool = true, action: @escaping () async -> Void) {
        self.title = title; self.kind = kind; self.small = small; self.enabled = enabled; self.action = action
    }

    private var background: Color { switch kind { case .main: Brand.orange; case .soft: Brand.surface; case .dark: Brand.ink; case .plum: Brand.plumLight } }
    private var foreground: Color { kind == .dark || kind == .plum ? .white : Brand.ink }

    var body: some View {
        Button {
            guard !working else { return }
            working = true
            Task { await action(); working = false }
        } label: {
            ZStack {
                Text(title).font(.onest(small ? 16 : 17, .bold)).multilineTextAlignment(.center).opacity(working ? 0 : 1)
                if working { ProgressView().tint(foreground) }
            }
            .foregroundStyle(foreground)
            .padding(.horizontal, 18).padding(.vertical, 8)
            .frame(maxWidth: .infinity, minHeight: small ? 48 : 54)
            .background(background, in: .rect(cornerRadius: 16))
        }
        .buttonStyle(.press).disabled(!enabled || working).opacity(enabled ? 1 : 0.45)
    }
}

/// A square button with an icon. The label is read out by VoiceOver.
struct IconButton: View {
    let icon: IconName
    let label: String
    var size: CGFloat = 46
    var background = Brand.surface
    let action: () async -> Void

    init(_ icon: IconName, _ label: String, size: CGFloat = 46, background: Color = Brand.surface, action: @escaping () async -> Void) {
        self.icon = icon; self.label = label; self.size = size; self.background = background; self.action = action
    }

    var body: some View {
        Button { Task { await action() } } label: {
            Icon(icon).frame(width: size, height: size).background(background, in: .rect(cornerRadius: size > 50 ? 16 : 14))
        }
        .buttonStyle(.press).accessibilityLabel(label)
    }
}

/// Underlined text that does something.
struct LinkButton: View {
    let title: String
    var color = Brand.ink
    let action: () async -> Void
    init(_ title: String, color: Color = Brand.ink, action: @escaping () async -> Void) { self.title = title; self.color = color; self.action = action }
    var body: some View {
        Button { Task { await action() } } label: {
            Text(title).font(.onest(16, .semibold)).underline().foregroundStyle(color).frame(maxWidth: .infinity, minHeight: 48).contentShape(.rect)
        }
        .buttonStyle(.press)
    }
}

/// One line in a settings-style list.
struct MenuRow: View {
    let icon: IconName
    let title: String
    var note = ""
    var danger = false
    let action: () async -> Void
    init(_ icon: IconName, _ title: String, note: String = "", danger: Bool = false, action: @escaping () async -> Void) { self.icon = icon; self.title = title; self.note = note; self.danger = danger; self.action = action }
    var body: some View {
        Button { Task { await action() } } label: {
            HStack(spacing: 14) {
                Icon(icon, color: danger ? Brand.red : Brand.ink)
                Text(title).font(.onest(17)).foregroundStyle(danger ? Brand.red : Brand.ink).frame(maxWidth: .infinity, alignment: .leading).multilineTextAlignment(.leading)
                if !note.isEmpty { Text(note).font(.onest(15)).foregroundStyle(Brand.sub) }
                Icon(.next, size: 18, color: Brand.sub)
            }
            .padding(.vertical, 14).frame(minHeight: 58).contentShape(.rect)
        }
        .buttonStyle(.press).underlined()
    }
}

struct PressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View { configuration.label.opacity(configuration.isPressed ? 0.65 : 1) }
}
extension ButtonStyle where Self == PressStyle { static var press: PressStyle { PressStyle() } }

extension View {
    /// The thin line under a row.
    func underlined() -> some View { overlay(alignment: .bottom) { Brand.line.frame(height: 1) } }
}
