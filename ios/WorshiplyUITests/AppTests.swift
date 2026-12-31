import XCTest

/// Opens the real app in a simulator and uses it like a person would.
/// Set TEST_RUNNER_WORSHIPLY_URL to try a local copy of the site instead of the live one.
final class AppTests: XCTestCase {
    private var app: XCUIApplication!
    private var web: XCUIElement { app.webViews.firstMatch }

    override func setUp() {
        continueAfterFailure = false
        app = XCUIApplication()
        if let url = ProcessInfo.processInfo.environment["WORSHIPLY_URL"] { app.launchEnvironment["WORSHIPLY_URL"] = url }
        app.launch()
        // First visit: skip the welcome questions.
        let skip = web.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'skip'")).firstMatch
        if skip.waitForExistence(timeout: 15) { skip.tap() }
        XCTAssertTrue(web.links["AI Planner"].firstMatch.waitForExistence(timeout: 15))
    }
    private func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a)
    }
    private func text(_ part: String) -> XCUIElement { web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", part)).firstMatch }
    private func button(_ part: String) -> XCUIElement { web.buttons.matching(NSPredicate(format: "label CONTAINS %@", part)).firstMatch }

    func testPagesOpenFromTheBottomBar() {
        shot("home")
        for tab in ["Prayer", "Events", "AI Planner"] {
            web.links[tab].firstMatch.tap()
            XCTAssertTrue(web.buttons["Back"].waitForExistence(timeout: 10), tab)
            sleep(1); shot(tab)
        }
        web.buttons["Menu"].firstMatch.tap()
        // The page behind the menu has a Qibla link too, so look inside the menu.
        let menu = web.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Menu, '")).firstMatch
        let qibla = menu.links["Qibla"].firstMatch
        XCTAssertTrue(qibla.waitForExistence(timeout: 5)); sleep(1); shot("menu")
        qibla.tap()
        XCTAssertTrue(text("clockwise from true north").waitForExistence(timeout: 10)); shot("qibla")
    }

    func testRemindersAskAndTurnOn() {
        web.links["Prayer"].firstMatch.tap()
        // On/off buttons count as switches on iPhone.
        let b = web.switches.matching(NSPredicate(format: "label CONTAINS 'eminders'")).firstMatch
        XCTAssertTrue(b.waitForExistence(timeout: 10)); b.tap()
        let allow = XCUIApplication(bundleIdentifier: "com.apple.springboard").buttons["Allow"]
        if allow.waitForExistence(timeout: 5) { shot("ask-notifications"); allow.tap() }
        XCTAssertTrue(text("even when the app is closed").waitForExistence(timeout: 10)); shot("reminders-on")
    }

    func testEventGoesToTheCalendar() {
        web.links["Events"].firstMatch.tap()
        let add = button("Add to calendar")
        XCTAssertTrue(add.waitForExistence(timeout: 10)); add.tap()
        let mine = button("My iPhone calendar")
        XCTAssertTrue(mine.waitForExistence(timeout: 5)); shot("calendar-menu"); mine.tap()
        XCTAssertTrue(app.navigationBars.buttons["Cancel"].waitForExistence(timeout: 10)); sleep(1); shot("calendar-new-event")
        app.navigationBars.buttons["Cancel"].tap()
    }
}
