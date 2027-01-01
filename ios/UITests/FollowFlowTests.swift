import XCTest

@MainActor
final class FollowFlowTests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() async throws {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launchEnvironment["LAHLAH_RESET"] = "1" // the Keychain keeps the last run's session
        // TEST_RUNNER_LAHLAH_THEME=dark and TEST_RUNNER_LAHLAH_TEXT=AccessibilityL run the same tests in dark and large text.
        let env = ProcessInfo.processInfo.environment
        if let theme = env["LAHLAH_THEME"] { app.launchArguments += ["-theme", theme] }
        if let text = env["LAHLAH_TEXT"] { app.launchArguments += ["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategory\(text)"] }
    }

    private func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    private func reach(_ e: XCUIElement, _ tries: Int = 8) {
        for _ in 0..<tries where !(e.exists && e.isHittable) { app.swipeUp(velocity: .slow) }
        XCTAssertTrue(e.exists && e.isHittable, "\(e) can be reached")
    }

    /// Sample posts, from the sign-in screen to a post that goes live while you watch.
    func testSamplePosts() {
        app.launch()
        let demo = app.buttons["demo"]
        XCTAssertTrue(demo.waitForExistence(timeout: 20))
        shot("sign-in")
        reach(demo)
        demo.tap()
        XCTAssertTrue(app.staticTexts["Coming up"].waitForExistence(timeout: 10))
        shot("posts")
        let yes = app.buttons["notify-yes"]
        yes.tap()
        let allow = XCUIApplication(bundleIdentifier: "com.apple.springboard").buttons["Allow"]
        if allow.waitForExistence(timeout: 5) { allow.tap() }
        XCTAssertTrue(yes.waitForNonExistence(timeout: 5))
        let noodles = app.buttons["post-demo-noodles"]
        reach(noodles)
        noodles.tap()
        XCTAssertTrue(app.buttons["open-tiktok"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["open-youtube"].exists)
        shot("post-publishing")
        XCTAssertTrue(app.buttons["open-youtube"].waitForExistence(timeout: 70), "the link appears without a pull to refresh")
        shot("post-live")
        app.buttons["copy-youtube"].tap()
        XCTAssertTrue(app.buttons["copy-youtube"].label.contains("Copied"))
        app.buttons["open-youtube"].tap()
        XCTAssertTrue(app.alerts["This is a sample post"].waitForExistence(timeout: 5))
        app.alerts.buttons["OK"].tap()
        app.navigationBars.buttons.element(boundBy: 0).tap()
        let attention = app.buttons["attention"]
        for _ in 0..<5 where !attention.isHittable { app.swipeDown() }
        attention.tap()
        let laksa = app.buttons["post-demo-laksa"]
        reach(laksa)
        XCTAssertFalse(app.buttons["post-demo-noodles"].exists && app.buttons["post-demo-noodles"].label.contains("so far"), "the row follows the post")
        shot("posts-attention")
        laksa.tap()
        reach(app.staticTexts["Instagram needs you to connect your account again."])
        shot("post-failed")
        app.buttons["Settings"].firstMatch.tap()
        XCTAssertTrue(app.switches["notify"].waitForExistence(timeout: 5))
        shot("settings")
    }

    /// The real sign-in and list, against scripts/fake_server.py. Skipped unless TEST_RUNNER_LAHLAH_SERVER is set.
    func testSignInAgainstAServer() throws {
        guard let server = ProcessInfo.processInfo.environment["LAHLAH_SERVER"] else { throw XCTSkip("no server given") }
        app.launchEnvironment["LAHLAH_SERVER"] = server
        app.launch()
        let email = app.textFields["email"]
        XCTAssertTrue(email.waitForExistence(timeout: 20))
        email.tap()
        email.typeText("sunny@example.com")
        app.buttons["submit"].tap()
        let code = app.textFields["code"]
        XCTAssertTrue(code.waitForExistence(timeout: 10))
        code.tap()
        code.typeText("000000")
        XCTAssertTrue(app.staticTexts["error"].waitForExistence(timeout: 10))
        code.typeText("123456")
        XCTAssertTrue(app.staticTexts["Publishing now"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["post-d1"].exists)
        app.buttons["notify-no"].tap()
        XCTAssertTrue(app.staticTexts["Publishing now"].waitForNonExistence(timeout: 50))
        let odd = app.buttons["post-l1"]
        reach(odd)
        odd.tap()
        XCTAssertTrue(app.buttons["open-tiktok"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["open-youtube"].exists)
        XCTAssertFalse(app.buttons["open-instagram"].exists)
        shot("post-odd-links")
        app.buttons["Settings"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["sunny@example.com"].waitForExistence(timeout: 5))
        shot("settings-signed-in")
        app.buttons["sign-out"].tap()
        app.sheets.buttons["Sign out"].firstMatch.tap()
        XCTAssertTrue(email.waitForExistence(timeout: 10))
    }
}
