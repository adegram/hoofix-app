import SwiftUI

/// Hoofix's own line icons, drawn on a 24 by 24 grid.
enum IconName: String {
    case back = "M15 5l-7 7 7 7", next = "M9 5l7 7-7 7"
    case phone = "M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"
    case chat = "M4 5h16v11H10l-5 4v-4H4z", search = "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.5 16.5 21 21"
    case pin = "M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"
    case shield = "M12 3l8 3v6c0 5-3.5 7.8-8 9-4.5-1.2-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5"
    case home = "M4 11l8-7 8 7v9h-5v-6H9v6H4z", jobs = "M3 8h18v12H3zM8 8V5h8v3M3 13h18"
    case wallet = "M3 6h15v3M3 6v13h18V9H3M16 14h2", user = "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.5 3.5-7 8-7s8 2.5 8 7"
    case plus = "M12 5v14M5 12h14", minus = "M5 12h14", close = "M6 6l12 12M18 6 6 18", check = "M5 12.5l4.5 4.5L19 7"
    case camera = "M3 8h4l2-3h6l2 3h4v11H3zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"
    case send = "M4 12 20 4l-5 16-3-7z", swap = "M4 8h14l-4-4M20 16H6l4 4"
    case id = "M3 5h18v14H3zM8.5 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 16c.5-2 5.5-2 6 0M14.5 9.5h3.5M14.5 13h3.5"
    case flag = "M5 21V4M5 4h12l-2.5 4L17 12H5", photo = "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15.5 9.5h.01"
    case trash = "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"
}

/// Draws an icon from its path, keeping it square and centred.
nonisolated struct IconShape: Shape {
    let path: String
    func path(in r: CGRect) -> Path {
        let s = min(r.width, r.height) / 24
        return SVGPath.parse(path).applying(CGAffineTransform(translationX: r.midX - 12 * s, y: r.midY - 12 * s).scaledBy(x: s, y: s))
    }
}

struct Icon: View {
    let path: String
    var size: CGFloat = 22
    var color = Brand.ink
    var weight: CGFloat = 2
    init(_ name: IconName, size: CGFloat = 22, color: Color = Brand.ink, weight: CGFloat = 2) { self.init(path: name.rawValue, size: size, color: color, weight: weight) }
    init(path: String, size: CGFloat = 22, color: Color = Brand.ink, weight: CGFloat = 2) { self.path = path; self.size = size; self.color = color; self.weight = weight }
    var body: some View {
        IconShape(path: path)
            .stroke(color, style: StrokeStyle(lineWidth: weight * size / 24, lineCap: .round, lineJoin: .round))
            .frame(width: size, height: size).accessibilityHidden(true)
    }
}

extension Image {
    /// The tab bar only takes pictures, so draw the icon into one.
    static func tab(_ name: IconName) -> Image {
        let size = CGSize(width: 26, height: 26)
        let picture = UIGraphicsImageRenderer(size: size).image { _ in
            let p = UIBezierPath(cgPath: IconShape(path: name.rawValue).path(in: CGRect(origin: .zero, size: size)).cgPath)
            p.lineWidth = 2.2; p.lineCapStyle = .round; p.lineJoinStyle = .round
            UIColor.black.setStroke()
            p.stroke()
        }
        return Image(uiImage: picture.withRenderingMode(.alwaysTemplate))
    }
}

struct Star: View {
    var size: CGFloat = 15
    var color = Brand.orange
    var body: some View {
        IconShape(path: "M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.7 6.8-.8z").fill(color).frame(width: size, height: size).accessibilityHidden(true)
    }
}

/// The hexagon nut from the logo.
struct Nut: View {
    var size: CGFloat = 24
    var color = Brand.orange
    var body: some View {
        IconShape(path: "M7.2 1.8h9.6L22.5 12l-5.7 10.2H7.2L1.5 12zM12 6.8a5.2 5.2 0 1 0 0 10.4 5.2 5.2 0 0 0 0-10.4z")
            .fill(color, style: FillStyle(eoFill: true)).frame(width: size, height: size).accessibilityHidden(true)
    }
}

struct Logo: View {
    var size: CGFloat = 34
    var color = Brand.ink
    var body: some View {
        HStack(spacing: 0) {
            Text("h")
            HStack(spacing: 0) { Nut(size: size * 0.62); Nut(size: size * 0.62) }.padding(.horizontal, size * 0.05).padding(.top, size * 0.13)
            Text("fix")
        }
        .font(.custom(Font.Onest.heavy.rawValue, fixedSize: size)).tracking(-size * 0.04).foregroundStyle(color)
        .accessibilityElement(children: .ignore).accessibilityLabel("Hoofix")
    }
}
