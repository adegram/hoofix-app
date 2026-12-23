import SwiftUI

struct InputField: View {
    let label: String
    var hint = ""
    @Binding var text: String
    var limit = 200
    var lines = 1
    var big = false
    var size: CGFloat = 17
    var tracking: CGFloat = 0
    @FocusState private var focused: Bool

    init(_ label: String, text: Binding<String>, hint: String = "", limit: Int = 200, lines: Int = 1, big: Bool = false, size: CGFloat = 17, tracking: CGFloat = 0) {
        self.label = label; _text = text; self.hint = hint; self.limit = limit; self.lines = lines; self.big = big; self.size = size; self.tracking = tracking
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Group { if big { Text(label).heading() } else { Text(label).font(.onest(15, .semibold)) } }.accessibilityHidden(true)
            TextField("", text: $text, prompt: Text(hint).foregroundStyle(Brand.hint), axis: lines > 1 ? .vertical : .horizontal)
                .lineLimit(lines...max(lines, 8))
                .font(.onest(size)).tracking(tracking).focused($focused).inputBox(focused: focused)
                .contentShape(.rect).onTapGesture { focused = true }
                .accessibilityLabel(label)
                .onChange(of: text) { _, new in if new.count > limit { text = String(new.prefix(limit)) } }
        }
    }
}

extension View {
    func inputBox(focused: Bool = false) -> some View {
        padding(.horizontal, 16).padding(.vertical, 14).frame(maxWidth: .infinity, minHeight: 54, alignment: .topLeading)
            .background(.white, in: .rect(cornerRadius: 14))
            .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(focused ? Brand.ink : Brand.line, lineWidth: 1.5) }
    }
}

struct Chip: View {
    let title: String
    let on: Bool
    let pick: () -> Void
    var body: some View {
        Button(action: pick) {
            Text(title).font(.onest(15, .semibold)).foregroundStyle(on ? .white : Brand.ink).lineLimit(1)
                .padding(.horizontal, 16).frame(minHeight: 44).background(on ? Brand.ink : Brand.surface, in: .capsule)
        }
        .buttonStyle(.press).accessibilityAddTraits(on ? .isSelected : [])
    }
}

/// Puts items side by side and starts a new line when they run out of room.
struct Wrap: Layout {
    var spacing: CGFloat = 8
    var centered = false

    private func rows(_ width: CGFloat, _ subviews: Subviews) -> [(items: [(Int, CGSize)], size: CGSize)] {
        var out: [(items: [(Int, CGSize)], size: CGSize)] = []
        for (i, v) in subviews.enumerated() {
            let s = v.sizeThatFits(.unspecified)
            if let last = out.last, last.size.width + spacing + s.width <= width {
                out[out.count - 1].items.append((i, s))
                out[out.count - 1].size = CGSize(width: last.size.width + spacing + s.width, height: max(last.size.height, s.height))
            } else { out.append(([(i, s)], s)) }
        }
        return out
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? .infinity, r = rows(width, subviews)
        return CGSize(width: proposal.width ?? r.map(\.size.width).max() ?? 0, height: r.map(\.size.height).reduce(0, +) + spacing * CGFloat(max(0, r.count - 1)))
    }

    func placeSubviews(in b: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = b.minY
        for row in rows(b.width, subviews) {
            var x = b.minX + (centered ? (b.width - row.size.width) / 2 : 0)
            for (i, s) in row.items { subviews[i].place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(s)); x += s.width + spacing }
            y += row.size.height + spacing
        }
    }
}

/// Price control: tap the figure to type, or use the buttons for ₦500 steps.
struct PriceStepper: View {
    @Binding var value: Int
    var minimum = 500
    var label = "price"
    @State private var typed = ""
    @FocusState private var typing: Bool

    var body: some View {
        HStack(spacing: 8) {
            IconButton(.minus, "Lower the \(label)", size: 54, background: .white) { typing = false; value = max(minimum, value - 500) }
            TextField("", text: Binding { typing ? typed : value.naira } set: { new in
                guard typing else { return }
                typed = new.digits(7)
                if let n = Int(typed), n > 0 { value = n }
            })
            .font(.onest(32, .heavy)).minimumScaleFactor(0.6).multilineTextAlignment(.center).keyboardType(.numberPad)
            .focused($typing).accessibilityLabel("The \(label) in naira")
            IconButton(.plus, "Raise the \(label)", size: 54, background: .white) { typing = false; value += 500 }
        }
        .padding(12).background(Brand.surface, in: .rect(cornerRadius: 20))
        .onChange(of: typing) { _, now in if now { typed = String(value) } else { value = max(minimum, value) } }
        .toolbar { if typing { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { typing = false } } } }
    }
}

/// Looks like a field, opens the list of areas.
struct AreaField: View {
    let label: String
    var hint = "Pick your area"
    @Binding var area: String
    let picked: () -> Void
    @State private var open = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(label).font(.onest(15, .semibold)).accessibilityHidden(true)
            Button { open = true } label: {
                HStack(spacing: 10) {
                    Icon(.pin, size: 20, color: Brand.orange)
                    Text(area.isEmpty ? hint : area).font(.onest(17)).foregroundStyle(area.isEmpty ? Brand.hint : Brand.ink).frame(maxWidth: .infinity, alignment: .leading)
                    Icon(.next, size: 18, color: Brand.sub)
                }
                .inputBox()
            }
            .buttonStyle(.press).accessibilityLabel("\(label) \(area.isEmpty ? hint : area)")
        }
        .sheet(isPresented: $open) { AreaPicker { area = $0.name; picked(); open = false } }
    }
}

private struct AreaPicker: View {
    let pick: (Catalog.Area) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var search = ""
    private var list: [Catalog.Area] { Catalog.areas.filter { search.trimmed.isEmpty || $0.name.localizedCaseInsensitiveContains(search.trimmed) } }

    var body: some View {
        NavigationStack {
            List {
                ForEach(list) { area in
                    Button { pick(area) } label: { HStack(spacing: 14) { Icon(.pin); Text(area.name).font(.onest(17)) }.frame(minHeight: 44) }.foregroundStyle(Brand.ink)
                }
                if list.isEmpty { Text("We’re not there yet. Pick the closest area for now.").note() }
            }
            .listStyle(.plain)
            .searchable(text: $search, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search areas")
            .navigationTitle("Pick your area").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
        }
        .preferredColorScheme(.light)
    }
}
