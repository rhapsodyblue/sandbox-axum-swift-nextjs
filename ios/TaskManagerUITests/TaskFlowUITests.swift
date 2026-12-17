import XCTest

/// End-to-end flows through the UI against the in-memory APIs
/// (`-ui-testing-in-memory-api`), so no server is needed. The in-memory auth
/// API knows the development users (alice@example.com / password).
@MainActor
final class TaskFlowUITests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() async throws {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launchArguments = [
            "-ui-testing-in-memory-api",
            // Use an English QWERTY keyboard whatever the simulator's settings:
            // other keyboards (e.g. Japanese kana) drop or convert typed text.
            "-AppleLanguages", "(en)",
            "-AppleLocale", "en_US",
            "-AppleKeyboards", "(en_US@sw=QWERTY;hw=Automatic)",
        ]
        app.launch()
    }

    func testSignInErrorsAccountMenuAndLogOut() {
        XCTAssertTrue(app.staticTexts["Welcome to Task Manager"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["Sign in to create and manage your tasks."].exists)

        // Empty fields are reported per field.
        app.buttons["sign_in_submit"].tap()
        XCTAssertTrue(app.staticTexts["Email address is required"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["Password is required"].exists)

        // A wrong password gets the API's message.
        enter("alice@example.com", into: app.textFields["sign_in_email"])
        enter("wrong-password", into: app.secureTextFields["sign_in_password"])
        app.buttons["sign_in_submit"].tap()
        XCTAssertTrue(
            app.staticTexts["Try another email address or password."].waitForExistence(timeout: 5))

        enter("password", into: app.secureTextFields["sign_in_password"], replacing: true)
        app.buttons["sign_in_submit"].tap()
        XCTAssertTrue(app.staticTexts["No tasks yet"].waitForExistence(timeout: 5))

        // The account menu shows who is signed in and logs out.
        app.buttons["account_menu"].tap()
        XCTAssertTrue(app.staticTexts["Logged in as alice@example.com"].waitForExistence(timeout: 5))
        app.buttons["Log out"].tap()
        XCTAssertTrue(app.staticTexts["Welcome to Task Manager"].waitForExistence(timeout: 5))
    }

    func testCreateEditAndDeleteATask() {
        signIn()
        // Empty list.
        XCTAssertTrue(app.staticTexts["No tasks yet"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["Create and manage your tasks."].exists)

        // Quick add from the empty state: the title is focused, and ↑ is off
        // while the title is blank.
        app.buttons["Create task"].tap()
        let title = app.textFields["task_title"]
        XCTAssertTrue(title.waitForExistence(timeout: 5))
        XCTAssertEqual(title.value(forKey: "hasKeyboardFocus") as? Bool, true)
        let submit = app.buttons["task_submit"]
        XCTAssertFalse(submit.isEnabled)
        title.typeText("   ")
        XCTAssertFalse(submit.isEnabled, "a blank title can't be sent")
        XCTAssertFalse(app.buttons["task_status"].exists, "status is only editable after creating")

        enter("  Prepare project proposal  ", into: title, replacing: true)
        enter("Outline and budget", into: descriptionField)
        XCTAssertTrue(submit.isEnabled)
        submit.tap()

        // The sheet closes and the list shows the new task (title trimmed).
        XCTAssertTrue(title.waitForNonExistence(timeout: 5))
        let newRow = taskRow("Prepare project proposal")
        XCTAssertTrue(newRow.waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["task_detail_title"].exists, "the list stays after creating")

        // The row opens its details in a sheet.
        newRow.tap()
        let detailTitle = app.staticTexts["task_detail_title"]
        XCTAssertTrue(detailTitle.waitForExistence(timeout: 5))
        XCTAssertEqual(detailTitle.label, "Prepare project proposal")
        XCTAssertEqual(app.staticTexts["task_detail_description"].label, "Outline and budget")
        // The status shows as a badge; it changes on the edit sheet.
        let detailStatus = app.staticTexts["task_detail_status"]
        XCTAssertEqual(detailStatus.label, "Status: To do")
        XCTAssertFalse(app.buttons["task_status"].exists)

        // The "…" menu shows when the task was added, then Edit task.
        app.buttons["task_more"].tap()
        XCTAssertTrue(
            app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", "Added on ")).firstMatch
                .waitForExistence(timeout: 5))
        app.buttons["Edit task"].tap()
        let editBar = app.navigationBars["Edit task"]
        XCTAssertTrue(editBar.waitForExistence(timeout: 5))
        // ✓ is off until something changes; a new status alone is a change.
        let save = app.buttons["task_submit"]
        XCTAssertFalse(save.isEnabled)
        let status = app.buttons["task_status"]
        XCTAssertEqual(status.label, "Status, To do")
        status.tap()
        app.buttons["In progress"].firstMatch.tap()
        XCTAssertTrue(status.waitForLabel("Status, In progress"))
        XCTAssertTrue(save.isEnabled)

        // Edit the title and clear the description too, then save all at once.
        enter("Send project proposal", into: app.textFields["task_title"], replacing: true)
        enter("", into: descriptionField, replacing: true)
        save.tap()

        XCTAssertTrue(editBar.waitForNonExistence(timeout: 5))
        XCTAssertEqual(detailTitle.label, "Send project proposal")
        XCTAssertEqual(app.staticTexts["task_detail_description"].label, "No description has been added.")
        XCTAssertEqual(detailStatus.label, "Status: In progress")

        // × closes the sheet; the list shows the edit and the status.
        app.buttons["task_close"].tap()
        let row = taskRow("Send project proposal")
        XCTAssertTrue(row.waitForExistence(timeout: 5))
        XCTAssertTrue(row.label.hasSuffix("Status: In progress"))
        XCTAssertFalse(detailTitle.exists)

        // Delete from the sheet's "…" menu, after confirming.
        row.tap()
        XCTAssertTrue(app.buttons["task_more"].waitForExistence(timeout: 5))
        app.buttons["task_more"].tap()
        app.buttons["Delete task"].tap()
        let message = app.staticTexts["Delete “Send project proposal”? This action cannot be undone."]
        XCTAssertTrue(message.waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["Delete task?"].exists)
        app.buttons["Delete task"].firstMatch.tap()

        // The sheet closes with the task.
        XCTAssertTrue(app.staticTexts["No tasks yet"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["task_detail_title"].exists)
    }

    func testClosingTheEditSheetWithChangesAsksFirst() {
        signIn()
        XCTAssertTrue(app.staticTexts["No tasks yet"].waitForExistence(timeout: 5))
        createTask("Keep my title")
        taskRow("Keep my title").tap()
        XCTAssertTrue(app.buttons["task_more"].waitForExistence(timeout: 5))
        app.buttons["task_more"].tap()
        app.buttons["Edit task"].tap()
        let editBar = app.navigationBars["Edit task"]
        XCTAssertTrue(editBar.waitForExistence(timeout: 5))

        enter(" changed", into: app.textFields["task_title"])
        app.buttons["task_cancel"].tap()
        XCTAssertTrue(app.staticTexts["Discard changes?"].waitForExistence(timeout: 5))
        // A tap outside the popover (iPhone shows no Keep editing button; the
        // keyboard covers the bottom) keeps the sheet and the text as they are.
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        XCTAssertTrue(app.staticTexts["Discard changes?"].waitForNonExistence(timeout: 5))
        XCTAssertTrue(editBar.exists)
        XCTAssertEqual(app.textFields["task_title"].value as? String, "Keep my title changed")

        app.buttons["task_cancel"].tap()
        app.buttons["Discard changes"].firstMatch.tap()
        XCTAssertTrue(editBar.waitForNonExistence(timeout: 5))
        XCTAssertEqual(app.staticTexts["task_detail_title"].label, "Keep my title")
    }

    func testSwipeToDeleteAsksForConfirmation() {
        signIn()
        XCTAssertTrue(app.staticTexts["No tasks yet"].waitForExistence(timeout: 5))
        createTask("Remove me")

        let row = taskRow("Remove me")
        XCTAssertTrue(row.waitForExistence(timeout: 5))
        row.swipeLeft()
        app.buttons["Delete Remove me"].tap()

        // Cancel (or a tap outside the popover) keeps the task.
        let message = app.staticTexts["Delete “Remove me”? This action cannot be undone."]
        XCTAssertTrue(message.waitForExistence(timeout: 5))
        cancelDeleteConfirmation()
        XCTAssertFalse(message.waitForExistence(timeout: 2))
        XCTAssertTrue(row.exists)

        row.swipeLeft()
        app.buttons["Delete Remove me"].tap()
        XCTAssertTrue(message.waitForExistence(timeout: 5))
        app.buttons["Delete task"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["No tasks yet"].waitForExistence(timeout: 5))
    }

    /// Creates a task with the round + button's quick add; the list stays.
    fileprivate func createTask(_ title: String) {
        app.buttons["task_new"].tap()
        let field = app.textFields["task_title"]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        enter(title, into: field)
        app.buttons["task_submit"].tap()
        XCTAssertTrue(field.waitForNonExistence(timeout: 5))
        XCTAssertTrue(taskRow(title).waitForExistence(timeout: 5))
    }
}

extension XCUIElement {
    /// Waits until the element's accessibility label is `label`. A form's menu
    /// picker row reads "<title>, <choice>" as its label, with no value.
    func waitForLabel(_ label: String, timeout: TimeInterval = 5) -> Bool {
        wait(for: NSPredicate(format: "label == %@", label), timeout: timeout)
    }

    private func wait(for predicate: NSPredicate, timeout: TimeInterval) -> Bool {
        let expectation = XCTNSPredicateExpectation(predicate: predicate, object: self)
        return XCTWaiter.wait(for: [expectation], timeout: timeout) == .completed
    }
}

extension TaskFlowUITests {
    /// A list row: a button whose label starts with the title (the status follows).
    private func taskRow(_ title: String) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", title)).firstMatch
    }

    /// On iPhone the confirmation is a popover without a Cancel button: a tap
    /// outside it (on the system's "dismiss popup" region) cancels.
    private func cancelDeleteConfirmation() {
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.5)).tap()
    }

    /// Signs in as alice@example.com and waits for the task list.
    private func signIn() {
        enter("alice@example.com", into: app.textFields["sign_in_email"])
        enter("password", into: app.secureTextFields["sign_in_password"])
        app.buttons["sign_in_submit"].tap()
        XCTAssertTrue(app.navigationBars["Tasks"].waitForExistence(timeout: 5))
    }

    /// The multi-line description field (a text view or text field depending on the iOS version).
    private var descriptionField: XCUIElement {
        let textView = app.textViews["task_description"]
        return textView.waitForExistence(timeout: 2) ? textView : app.textFields["task_description"]
    }

    /// Focuses `element`, optionally deletes its text, and types `text`.
    private func enter(_ text: String, into element: XCUIElement, replacing: Bool = false) {
        XCTAssertTrue(element.waitForExistence(timeout: 5))
        // Tap at the end of the first line: a tap in the empty area of a
        // multi-line field does not focus it, and the cursor must land after
        // the existing text for the deletes below to clear it.
        element.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.1)).tap()
        dismissKeyboardTip()
        if replacing, let current = element.value as? String, !current.isEmpty,
            current != element.placeholderValue
        {
            element.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: current.count))
        }
        if !text.isEmpty {
            element.typeText(text)
        }
    }

    /// A fresh simulator shows a "slide to type" tip over the keyboard on first
    /// use, which swallows keystrokes until it is dismissed.
    private func dismissKeyboardTip() {
        let continueButton = app.keyboards.buttons["Continue"]
        if continueButton.waitForExistence(timeout: 1) {
            continueButton.tap()
        } else if app.buttons["Continue"].exists {
            app.buttons["Continue"].tap()
        }
    }
}
