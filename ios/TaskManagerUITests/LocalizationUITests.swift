import XCTest

/// Runs the app in Japanese against the in-memory APIs: the String Catalog is
/// bundled, and messages from TaskKit and the API (which are English) are
/// translated by `Localized`.
@MainActor
final class LocalizationUITests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() async throws {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launchArguments = [
            "-ui-testing-in-memory-api",
            "-AppleLanguages", "(ja)",
            "-AppleLocale", "ja_JP",
            // An English keyboard: a kana keyboard converts typed text.
            "-AppleKeyboards", "(en_US@sw=QWERTY;hw=Automatic)",
        ]
        app.launch()
    }

    func testSignInErrorsAreJapanese() {
        XCTAssertTrue(app.staticTexts["Task Manager へようこそ"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["ログイン"].exists)

        // The API's validation issues ("Email address is required", ...).
        app.buttons["sign_in_submit"].tap()
        XCTAssertTrue(app.staticTexts["メールアドレスを入力してください"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["パスワードを入力してください"].exists)

        // The API's 401 message ("Try another email address or password.").
        type("alice@example.com", into: app.textFields["sign_in_email"])
        type("wrong-password", into: app.secureTextFields["sign_in_password"])
        app.buttons["sign_in_submit"].tap()
        XCTAssertTrue(
            app.staticTexts["メールアドレスまたはパスワードが正しくありません。"].waitForExistence(timeout: 5))
    }

    func testTaskScreensAreJapanese() {
        type("alice@example.com", into: app.textFields["sign_in_email"])
        type("password", into: app.secureTextFields["sign_in_password"])
        app.buttons["sign_in_submit"].tap()

        XCTAssertTrue(app.staticTexts["タスクはまだありません"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.navigationBars["タスク"].exists)

        // TaskFormModel's texts and TaskValidator's message.
        app.buttons["作成"].tap()
        XCTAssertTrue(app.navigationBars["タスクを作成"].waitForExistence(timeout: 5))
        app.buttons["task_submit"].tap()
        XCTAssertTrue(app.staticTexts["タイトルを入力してください"].waitForExistence(timeout: 5))

        type("Translate me", into: app.textFields["task_title"])
        app.buttons["task_submit"].tap()
        XCTAssertTrue(app.staticTexts["task_detail_title"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["ステータス：未着手"].exists)
        XCTAssertTrue(app.staticTexts["説明はまだありません。"].exists)

        app.navigationBars.buttons.element(boundBy: 0).tap()
        app.buttons["account_menu"].tap()
        XCTAssertTrue(app.staticTexts["alice@example.com でログイン中"].waitForExistence(timeout: 5))
        app.buttons["ログアウト"].tap()
        XCTAssertTrue(app.staticTexts["Task Manager へようこそ"].waitForExistence(timeout: 5))
    }

    private func type(_ text: String, into element: XCUIElement) {
        XCTAssertTrue(element.waitForExistence(timeout: 5))
        element.tap()
        element.typeText(text)
    }
}
