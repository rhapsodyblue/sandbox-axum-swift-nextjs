import XCTest

/// Runs the app in Japanese against the in-memory APIs: the String Catalog is
/// bundled, and messages from TaskKit and the API (which are English) are
/// translated by `Localized`.
@MainActor
final class LocalizationUITests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() async throws {
        continueAfterFailure = false
    }

    /// Launches in Japanese; `failures` are AppEnvironment's `-ui-testing-fail-*` arguments.
    private func launch(failures: [String] = []) {
        app = XCUIApplication()
        app.launchArguments =
            [
                "-ui-testing-in-memory-api",
                "-AppleLanguages", "(ja)",
                "-AppleLocale", "ja_JP",
                // An English keyboard: a kana keyboard converts typed text.
                "-AppleKeyboards", "(en_US@sw=QWERTY;hw=Automatic)",
            ] + failures
        app.launch()
    }

    func testSignInErrorsAreJapanese() {
        launch()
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
        launch()
        type("alice@example.com", into: app.textFields["sign_in_email"])
        type("password", into: app.secureTextFields["sign_in_password"])
        app.buttons["sign_in_submit"].tap()

        XCTAssertTrue(app.staticTexts["タスクはまだありません"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.navigationBars["タスク"].exists)

        // The quick add's texts and TaskValidator's message.
        app.buttons["作成"].tap()
        let title = app.textFields["task_title"]
        XCTAssertTrue(title.waitForExistence(timeout: 5))
        XCTAssertEqual(title.placeholderValue, "例：企画書を準備する")
        XCTAssertEqual(app.buttons["task_submit"].label, "作成")
        type(String(repeating: "a", count: 201), into: title)
        app.buttons["task_submit"].tap()
        XCTAssertTrue(app.staticTexts["タイトルは200文字以内で入力してください"].waitForExistence(timeout: 5))
        // The title has the focus again, with the cursor at the end.
        title.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 201) + "Translate me")
        app.buttons["task_submit"].tap()
        openTask("Translate me")
        XCTAssertEqual(app.staticTexts["task_detail_status"].label, "ステータス：未着手")
        XCTAssertTrue(app.staticTexts["説明はまだありません。"].exists)

        // The "…" menu's label, creation date, and items.
        XCTAssertEqual(app.buttons["task_more"].label, "その他")
        app.buttons["task_more"].tap()
        XCTAssertTrue(
            app.staticTexts.matching(NSPredicate(format: "label ENDSWITH %@", " に追加")).firstMatch
                .waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["タスクを編集"].exists)
        app.buttons["タスクを編集"].tap()
        XCTAssertTrue(app.navigationBars["タスクを編集"].waitForExistence(timeout: 5))
        // ✓ is off until something changes; without changes × just closes.
        XCTAssertFalse(app.buttons["task_submit"].isEnabled)
        app.buttons["task_cancel"].tap()

        XCTAssertTrue(app.buttons["task_close"].waitForExistence(timeout: 5))
        app.buttons["task_close"].tap()
        app.buttons["account_menu"].tap()
        XCTAssertTrue(app.staticTexts["alice@example.com でログイン中"].waitForExistence(timeout: 5))
        app.buttons["ログアウト"].tap()
        XCTAssertTrue(app.staticTexts["Task Manager へようこそ"].waitForExistence(timeout: 5))
    }

    /// Several API issues outside the form's fields are translated one by one.
    func testFormIssuesAreTranslatedOneByOne() {
        launch(failures: ["-ui-testing-fail-create"])
        signIn()
        app.buttons["作成"].tap()
        type("Rejected", into: app.textFields["task_title"])
        app.buttons["task_submit"].tap()

        let formError = app.staticTexts["form_error"]
        XCTAssertTrue(formError.waitForExistence(timeout: 5))
        XCTAssertEqual(formError.label, "リクエストの形式が正しくありません リクエストの JSON が正しくありません")
    }

    /// A 4xx without the API's message gets a translated sentence with the status.
    func testDeleteFailureWithoutAMessageIsJapanese() {
        launch(failures: ["-ui-testing-fail-delete"])
        signIn()
        createTask("Keep me")

        app.buttons["task_more"].tap()
        app.buttons["削除"].tap()
        XCTAssertTrue(app.staticTexts["タスクを削除しますか？"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["「Keep me」を削除しますか？この操作は取り消せません。"].exists)
        app.buttons["削除"].firstMatch.tap()
        let failure = app.alerts["タスクを削除できませんでした"]
        XCTAssertTrue(failure.waitForExistence(timeout: 5))
        XCTAssertTrue(failure.staticTexts["リクエストに失敗しました（HTTP 409）。"].exists)
    }

    /// A failed save of a new status shows the translated form error on the
    /// edit sheet, which keeps the choice; the task keeps its status.
    func testStatusFailureIsJapanese() {
        launch(failures: ["-ui-testing-fail-update"])
        signIn()
        createTask("Stay to do")
        app.buttons["task_more"].tap()
        app.buttons["タスクを編集"].tap()
        let status = app.buttons["task_status"]
        XCTAssertTrue(status.waitForExistence(timeout: 5))
        XCTAssertEqual(status.label, "ステータス、未着手")

        // Not 完了 (Done): ✓ reads 完了 too.
        status.tap()
        app.buttons["進行中"].firstMatch.tap()
        XCTAssertTrue(status.waitForLabel("ステータス、進行中"))
        app.buttons["task_submit"].tap()
        let formError = app.staticTexts["form_error"]
        XCTAssertTrue(formError.waitForExistence(timeout: 5))
        XCTAssertEqual(formError.label, "リクエストに失敗しました（HTTP 409）。")
        XCTAssertEqual(status.label, "ステータス、進行中")

        app.buttons["task_cancel"].tap()
        app.buttons["破棄"].firstMatch.tap()
        XCTAssertEqual(app.staticTexts["task_detail_status"].label, "ステータス：未着手")
    }

    /// Creates a task with the empty state's quick add and opens its sheet.
    private func createTask(_ title: String) {
        app.buttons["作成"].tap()
        type(title, into: app.textFields["task_title"])
        app.buttons["task_submit"].tap()
        openTask(title)
    }

    private func openTask(_ title: String) {
        let row = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", title)).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 5))
        row.tap()
        XCTAssertTrue(app.staticTexts["task_detail_title"].waitForExistence(timeout: 5))
    }

    private func signIn() {
        type("alice@example.com", into: app.textFields["sign_in_email"])
        type("password", into: app.secureTextFields["sign_in_password"])
        app.buttons["sign_in_submit"].tap()
        XCTAssertTrue(app.staticTexts["タスクはまだありません"].waitForExistence(timeout: 5))
    }

    private func type(_ text: String, into element: XCUIElement) {
        XCTAssertTrue(element.waitForExistence(timeout: 5))
        element.tap()
        element.typeText(text)
    }
}
