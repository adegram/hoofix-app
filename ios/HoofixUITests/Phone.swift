import XCTest

/// Taps through the app the way a person would. The helper in e2e/phones.mjs gives each test its own server and plays the other person.
@MainActor
class PhoneTest: XCTestCase {
    var app: XCUIApplication!
    private(set) var port = 0

    override func setUp() async throws { continueAfterFailure = false }

    /// Start a fresh server and open the app as if it was just installed.
    func open(demo: Bool) async throws {
        let new = try await ask("new", ["demo": demo ? "1" : "0"])
        port = try XCTUnwrap(new["port"] as? Int)
        app = XCUIApplication()
        app.launchEnvironment = ["HOOFIX_API_URL": "http://localhost:\(port)", "HOOFIX_FRESH": "1"]
        app.launch()
    }

    /// Close the app and open it again, still signed in.
    func reopen() {
        app.terminate()
        app.launchEnvironment["HOOFIX_FRESH"] = "0"
        app.launch()
    }

    /// Ask the helper to do something as the other person.
    @discardableResult
    func other(_ act: String, _ details: [String: String] = [:]) async throws -> [String: Any] {
        try await ask(act, details.merging(["port": "\(port)"]) { $1 })
    }

    private func ask(_ act: String, _ details: [String: String]) async throws -> [String: Any] {
        var url = URLComponents(string: "http://127.0.0.1:8090/\(act)")!
        url.queryItems = details.map { URLQueryItem(name: $0.key, value: $0.value) }
        url.percentEncodedQuery = url.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B") // else it arrives as a space
        let (data, _) = try await URLSession.shared.data(from: url.url!)
        let reply = try JSONSerialization.jsonObject(with: data) as? [String: Any] ?? [:]
        if let error = reply["error"] { XCTFail("\(act): \(error)") }
        return reply
    }

    // MARK: Looking

    private func words(_ text: String) -> NSPredicate { NSPredicate(format: "label CONTAINS %@ OR value CONTAINS %@", text, text) }

    func shows(_ text: String) -> Bool { app.descendants(matching: .any).matching(words(text)).firstMatch.exists }

    func see(_ text: String, within seconds: TimeInterval = 12, line: UInt = #line) {
        if app.descendants(matching: .any).matching(words(text)).firstMatch.waitForExistence(timeout: seconds) { return }
        shot("FAIL")
        XCTFail("never saw “\(text)”", line: line)
    }

    func dontSee(_ text: String, line: UInt = #line) { XCTAssertFalse(shows(text), "should not show “\(text)”", line: line) }

    func shot(_ name: String) {
        Thread.sleep(forTimeInterval: 0.6)
        let picture = XCTAttachment(screenshot: app.screenshot())
        picture.name = name
        picture.lifetime = .keepAlways
        add(picture)
    }

    // MARK: Doing

    /// Tap a button by its words. `part` matches a button that says more than this.
    func tap(_ text: String, part: Bool = false, line: UInt = #line) {
        let match = part ? NSPredicate(format: "label CONTAINS %@", text) : NSPredicate(format: "label == %@", text)
        let found = app.buttons.matching(match)
        if !found.firstMatch.waitForExistence(timeout: 10) { shot("FAIL") }
        XCTAssertTrue(found.firstMatch.exists, "couldn’t find the button “\(text)”", line: line)
        for _ in 0..<8 {
            let screen = app.frame, box = found.firstMatch.frame
            if found.count == 1, box.midY > 100, box.midY < screen.height, box.midX > screen.maxX || box.midX < 0 { slide(box); continue }
            if let ready = found.allElementsBoundByIndex.last(where: { $0.exists && screen.contains(CGPoint(x: $0.frame.midX, y: $0.frame.midY)) && $0.isHittable && $0.isEnabled }) { ready.tap(); return }
            if app.keyboards.firstMatch.exists { hideKeyboard(); continue }
            let up = found.firstMatch.exists && found.firstMatch.frame.midY < 160
            if up { app.swipeDown(velocity: .slow) } else { scrollDown() }
        }
        shot("FAIL")
        XCTFail("“\(text)” can’t be tapped", line: line)
    }

    /// Slide a sideways row until something in it is on the screen.
    private func slide(_ box: CGRect) {
        let y = box.midY / app.frame.height, (from, to) = box.midX > 0 ? (0.85, 0.25) : (0.25, 0.85)
        app.coordinate(withNormalizedOffset: CGVector(dx: from, dy: y)).press(forDuration: 0.02, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: to, dy: y)))
    }

    /// Scrolling puts the keyboard away.
    func hideKeyboard() {
        guard app.keyboards.firstMatch.exists else { return }
        let done = app.toolbars.buttons["Done"]
        if done.exists { done.tap() } else { scrollDown() }
    }

    /// Swipe on the part of the page that the keyboard doesn't cover.
    private func scrollDown() {
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.44)).press(forDuration: 0.02, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.2)))
    }

    func type(_ field: String, _ text: String, line: UInt = #line) {
        let kinds = [app.textFields[field], app.textViews[field], app.searchFields[field]]
        XCTAssertTrue(kinds[0].waitForExistence(timeout: 8) || kinds.contains { $0.exists }, "couldn’t find the field “\(field)”", line: line)
        let box = kinds.first { $0.exists }!
        for _ in 0..<6 {
            let keys = app.keyboards.firstMatch
            // The keyboard, or the bar of buttons at the bottom, can cover a field. The message box is in that bar itself.
            if keys.exists, box.value(forKey: "hasKeyboardFocus") as? Bool != true { hideKeyboard() }
            if field != "Message", box.frame.midY > app.frame.maxY - 150 { scrollDown(); continue }
            if box.frame.midY < 110 { app.swipeDown(velocity: .slow); continue }
            guard box.isHittable else { scrollDown(); continue }
            box.tap()
            if keys.waitForExistence(timeout: 3), box.value(forKey: "hasKeyboardFocus") as? Bool == true { break }
        }
        if let old = box.value as? String, !old.isEmpty, old != box.placeholderValue {
            box.coordinate(withNormalizedOffset: CGVector(dx: 0.98, dy: 0.5)).tap()
            box.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: old.count))
        }
        box.typeText(text)
    }

    /// Answer the phone's own questions about location and notifications.
    func allow(_ button: String, within seconds: TimeInterval = 4) {
        let b = XCUIApplication(bundleIdentifier: "com.apple.springboard").buttons[button]
        if b.waitForExistence(timeout: seconds) { b.tap() }
    }

    /// The words in the first text that contains this.
    func read(_ part: String) -> String {
        let e = app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", part)).firstMatch
        _ = e.waitForExistence(timeout: 12)
        return e.label
    }

    func choosePhoto(_ button: String) {
        tap(button, part: true)
        tap("Choose from my photos")
        let first = app.scrollViews.images.matching(NSPredicate(format: "label CONTAINS 'Photo'")).firstMatch
        let any = first.waitForExistence(timeout: 12) ? first : app.images.matching(NSPredicate(format: "identifier CONTAINS 'PXG'")).firstMatch
        XCTAssertTrue(any.waitForExistence(timeout: 5), "no photos to choose from")
        any.tap()
    }

    // MARK: Whole tasks

    func signUp(_ side: String, phone: String, name: String) {
        let fixer = side == "fixer"
        tap("Create an account")
        tap(fixer ? "I am a Fixer" : "I need a fixer", part: true)
        type("Phone number", phone)
        tap("Send code")
        let code = read("Your code is").components(separatedBy: "Your code is ").last!.prefix(6)
        type("Code", String(code))
        see("Nice to meet you")
        type(fixer ? "Full name" : "Your name", name)
        tap("Pick your area", part: true)
        tap("Yaba, Lagos")
        tap(fixer ? "Continue" : "Find a fixer")
    }

    func becomeFixer(_ trade: String) {
        see("What do you do?")
        tap(trade)
        tap("Continue")
        see("Your visit fee")
        tap("Raise the visit fee")
        tap("Continue")
        see("Show clients they can trust you")
        choosePhoto("Your ID")
        see("Added. Tap to change", within: 15)
        choosePhoto("A clear photo of you")
        choosePhoto("Photos of your work")
        _ = app.buttons["Send for checking"].wait(for: \.isEnabled, toEqual: true, timeout: 20)
    }
}
