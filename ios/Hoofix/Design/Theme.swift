import SwiftUI

enum Brand {
    static let ink = Color(hex: 0x1E1420), sub = Color(hex: 0x665A67), hint = Color(hex: 0x8D8391)
    static let line = Color(hex: 0xE8E1E7), surface = Color(hex: 0xF6F2F5), muted = Color(hex: 0xD8CFD7)
    static let orange = Color(hex: 0xFF6B2C), peach = Color(hex: 0xFFE3D4)
    static let plum = Color(hex: 0x3A1236), plumLight = Color(hex: 0x55284F), lilac = Color(hex: 0xCDB9CB), pale = Color(hex: 0xE5D6E3)
    static let green = Color(hex: 0x0B6E43), greenLight = Color(hex: 0xDDF3E6), red = Color(hex: 0xB3261E)
}

extension Color {
    init(hex: UInt) { self.init(red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255) }
    init(hex text: String) { self.init(hex: UInt(text.dropFirst(), radix: 16) ?? 0) }
}

extension Font {
    enum Onest: String { case regular = "Onest-Regular", medium = "Onest-Medium", semibold = "Onest-SemiBold", bold = "Onest-Bold", heavy = "Onest-ExtraBold" }
    /// Hoofix's typeface. It grows with the text size set on the phone.
    static func onest(_ size: CGFloat, _ weight: Onest = .medium) -> Font { .custom(weight.rawValue, size: size, relativeTo: .body) }
}

extension Text {
    /// The large line at the top of a screen.
    func title(_ size: CGFloat = 30) -> some View {
        font(.onest(size, .heavy)).tracking(-size * 0.025).fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader)
    }
    func heading(_ size: CGFloat = 19) -> some View { font(.onest(size, .bold)).fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader) }
    /// Ordinary supporting text.
    func note(_ size: CGFloat = 16, _ color: Color = Brand.sub) -> some View {
        font(.onest(size, .regular)).lineSpacing(size * 0.2).foregroundStyle(color).fixedSize(horizontal: false, vertical: true)
    }
}

/// The skills and areas Hoofix covers. The same file is used by the server and the website.
enum Catalog {
    struct Trade: Decodable, Identifiable, Hashable {
        let key, name, plural, short, tint, hint, icon: String
        let base: Int
        let services: [Service]
        var id: String { key }
        var lowestPrice: Int { services.map(\.price).min() ?? base }
    }
    struct Area: Decodable, Identifiable, Hashable {
        let name: String
        let lat: Double
        let lng: Double
        var id: String { name }
        var place: Place { Place(lat: lat, lng: lng) }
    }
    private struct File: Decodable { let trades: [Trade]; let areas: [Area] }
    private static let file: File = {
        guard let url = Bundle.main.url(forResource: "catalog", withExtension: "json"), let data = try? Data(contentsOf: url), let file = try? JSONDecoder().decode(File.self, from: data) else { fatalError("catalog.json is missing from the app") }
        return file
    }()
    static let trades = file.trades, areas = file.areas
    static func trade(_ key: String) -> Trade { trades.first { $0.key == key } ?? trades[0] }
    static func area(_ name: String) -> Area? { areas.first { $0.name == name } }
}

// MARK: Words and numbers

extension Int {
    /// 8000 becomes ₦8,000.
    var naira: String { (self < 0 ? "-₦" : "₦") + abs(self).formatted(.number.grouping(.automatic).locale(Locale(identifier: "en_US"))) }
}

extension String {
    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
    var firstName: String { split(separator: " ").first.map(String.init) ?? "" }
    func digits(_ limit: Int) -> String { String(filter { ("0"..."9").contains($0) }.prefix(limit)) }
}

enum Say {
    private static let lagos: Calendar = { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "Africa/Lagos")!; return c }()
    private static let english = Locale(identifier: "en_GB")

    private static func style(_ template: Date.FormatStyle) -> Date.FormatStyle { var s = template.locale(english); s.timeZone = lagos.timeZone; return s }

    /// The server sends plain days as 2026-12-21.
    static func day(_ text: String) -> Date? { try? Date(text + "T12:00:00Z", strategy: .iso8601) }

    static func date(_ d: Date) -> String { lagos.isDateInToday(d) ? "Today" : d.formatted(style(.dateTime.day().month(.wide))) }
    static func date(_ day: String) -> String { self.day(day).map(date) ?? day }
    static func weekday(_ day: String) -> String { self.day(day)?.formatted(style(.dateTime.weekday(.abbreviated))) ?? "" }
    static func clock(_ d: Date) -> String { d.formatted(.dateTime.hour(.defaultDigits(amPM: .abbreviated)).minute().locale(Locale(identifier: "en_US"))).lowercased() }

    static let whens = [("now", "Now"), ("today", "Today"), ("tomorrow", "Tomorrow"), ("weekend", "This weekend")]

    /// "Tomorrow" stops being true the next day, so work it out from the date.
    static func when(_ job: Job) -> String {
        if job.when == "now" { return "Now" }
        guard let day = day(job.day) else { return "" }
        let days = lagos.dateComponents([.day], from: lagos.startOfDay(for: .now), to: lagos.startOfDay(for: day)).day ?? 0
        if job.when == "weekend", days > 0 { return "This weekend" }
        return days == 0 ? "Today" : days == 1 ? "Tomorrow" : date(day)
    }

    static func number(_ n: Double) -> String { n.formatted(.number.precision(.fractionLength(0...1)).rounded(rule: .toNearestOrAwayFromZero).locale(Locale(identifier: "en_US"))) }
    static func away(_ km: Double?) -> String { km.map { "\(number(max($0, 0.1))) km away" } ?? "Distance not known" }
    /// Rough city travel time.
    static func minutes(_ km: Double?) -> Int? { km.map { max(3, Int(($0 * 5 + 3).rounded())) } }
}
