import SwiftUI

/// Reads the path format used by SVG drawings, so one set of icons works on the website, iPhone and Android.
nonisolated enum SVGPath {
    static func parse(_ text: String) -> Path {
        var s = Scanner(text), out = Path(), at = CGPoint.zero, start = CGPoint.zero, lastControl: CGPoint?
        var command: Character = " "
        while true {
            if let c = s.command() { command = c } else if !s.hasNumber { break }
            let relative = command.isLowercase, origin = relative ? at : .zero
            func point() -> CGPoint { let x = s.number(), y = s.number(); return CGPoint(x: origin.x + x, y: origin.y + y) }
            var control: CGPoint?
            switch command.lowercased() {
            case "m": at = point(); start = at; out.move(to: at); command = relative ? "l" : "L" // further pairs are lines
            case "l": at = point(); out.addLine(to: at)
            case "h": at.x = origin.x + s.number(); out.addLine(to: at)
            case "v": at.y = origin.y + s.number(); out.addLine(to: at)
            case "c", "s":
                let one = command.lowercased() == "c" ? point() : lastControl.map { CGPoint(x: 2 * at.x - $0.x, y: 2 * at.y - $0.y) } ?? at
                let two = point(), end = point()
                out.addCurve(to: end, control1: one, control2: two)
                control = two; at = end
            case "a":
                let rx = s.number(), ry = s.number(), turn = s.number(), large = s.flag(), sweep = s.flag(), end = point()
                arc(&out, from: at, to: end, rx: rx, ry: ry, turn: turn * .pi / 180, large: large, sweep: sweep)
                at = end
            case "z": out.closeSubpath(); at = start; command = " "
            default: return out
            }
            lastControl = control
        }
        return out
    }

    /// SVG gives an arc by its two ends; SwiftUI wants its centre and angles.
    private static func arc(_ out: inout Path, from a: CGPoint, to b: CGPoint, rx: CGFloat, ry: CGFloat, turn: CGFloat, large: Bool, sweep: Bool) {
        guard a != b, rx > 0, ry > 0 else { out.addLine(to: b); return }
        let dx = (a.x - b.x) / 2, dy = (a.y - b.y) / 2
        let x = cos(turn) * dx + sin(turn) * dy, y = -sin(turn) * dx + cos(turn) * dy
        let grow = max(1, sqrt(x * x / (rx * rx) + y * y / (ry * ry))), rx = rx * grow, ry = ry * grow
        let top = rx * rx * ry * ry - rx * rx * y * y - ry * ry * x * x, bottom = rx * rx * y * y + ry * ry * x * x
        let k = (large == sweep ? -1 : 1) * sqrt(max(0, top / bottom))
        let cx = k * rx * y / ry, cy = -k * ry * x / rx
        let centre = CGPoint(x: cos(turn) * cx - sin(turn) * cy + (a.x + b.x) / 2, y: sin(turn) * cx + cos(turn) * cy + (a.y + b.y) / 2)
        let first = atan2((y - cy) / ry, (x - cx) / rx), last = atan2((-y - cy) / ry, (-x - cx) / rx)
        var sweepAngle = last - first
        if sweep, sweepAngle < 0 { sweepAngle += 2 * .pi } else if !sweep, sweepAngle > 0 { sweepAngle -= 2 * .pi }
        let t = CGAffineTransform(translationX: centre.x, y: centre.y).rotated(by: turn).scaledBy(x: rx, y: ry)
        out.addRelativeArc(center: .zero, radius: 1, startAngle: .radians(first), delta: .radians(sweepAngle), transform: t)
    }

    private struct Scanner {
        private let c: [Character]
        private var i = 0
        init(_ s: String) { c = Array(s) }
        private mutating func skip() { while i < c.count, c[i] == " " || c[i] == "," { i += 1 } }
        var hasNumber: Bool { mutating get { skip(); return i < c.count && (c[i].isNumber || "-+.".contains(c[i])) } }
        mutating func command() -> Character? {
            skip()
            guard i < c.count, c[i].isLetter else { return nil }
            defer { i += 1 }
            return c[i]
        }
        mutating func number() -> CGFloat {
            skip()
            let from = i
            var dot = false
            while i < c.count {
                if c[i] == ".", !dot { dot = true } else if !(c[i].isNumber || (i == from && "-+".contains(c[i]))) { break }
                i += 1
            }
            return Double(String(c[from..<i])).map { CGFloat($0) } ?? 0
        }
        /// Arc switches are a single 0 or 1, sometimes with no space after them.
        mutating func flag() -> Bool { skip(); defer { i += 1 }; return i < c.count && c[i] == "1" }
    }
}
