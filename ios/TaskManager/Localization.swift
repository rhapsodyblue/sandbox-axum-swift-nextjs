import Foundation
import TaskKit

/// TaskKit and the API produce English messages (the API's wording is shared
/// with the other sandboxes, and TaskKit's tests check it). The app translates
/// them here, so the String Catalog extracts every one.
///
/// When TaskKit or the API adds or changes a message, add or change it here
/// too; an unknown message is shown in English. Models keep errors as data
/// (`APIError`, `FormError`), never as joined or formatted sentences, so every
/// message reaches this map on its own.
enum Localized {
    static func message(_ english: String) -> String {
        messages[english] ?? english
    }

    private static let messages: [String: String] = [
        // TaskValidator and the API's task validation
        "Title is required": String(localized: "Title is required"),
        "Title must be 200 characters or fewer": String(localized: "Title must be 200 characters or fewer"),
        "Description must be 2000 characters or fewer": String(
            localized: "Description must be 2000 characters or fewer"),
        "Title must be a string": String(localized: "Title must be a string"),
        "Description must be a string": String(localized: "Description must be a string"),
        "Status must be one of TODO, IN_PROGRESS, DONE": String(
            localized: "Status must be one of TODO, IN_PROGRESS, DONE"),
        "Expected an object": String(localized: "Expected an object"),
        // The API's request errors (4xx `error` texts; 5xx texts are never shown)
        "Malformed JSON in request body": String(localized: "Malformed JSON in request body"),
        "Not Found": String(localized: "Not Found"),
        // The API's sign-in validation and errors
        "Email address is required": String(localized: "Email address is required"),
        "Password is required": String(localized: "Password is required"),
        "Refresh token is required": String(localized: "Refresh token is required"),
        "Try another email address or password.": String(localized: "Try another email address or password."),
        "Bearer access token required": String(localized: "Bearer access token required"),
        "Invalid or expired access token": String(localized: "Invalid or expired access token"),
        "Invalid or expired refresh token": String(localized: "Invalid or expired refresh token"),
        // APIError.userMessage
        APIError.sessionExpiredMessage: String(localized: "Your session has expired. Please log in again."),
        "Please fix the errors below.": String(localized: "Please fix the errors below."),
        "Task not found.": String(localized: "Task not found."),
        "The server ran into a problem. Please try again.": String(
            localized: "The server ran into a problem. Please try again."),
        "Could not reach the server. Check your connection and try again.": String(
            localized: "Could not reach the server. Check your connection and try again."),
        "The server sent an unexpected response.": String(localized: "The server sent an unexpected response."),
        // TaskFormModel
        "Create a task": String(localized: "Create a task"),
        "Edit task": String(localized: "Edit task"),
        "Write it down, then make it happen.": String(localized: "Write it down, then make it happen."),
        "Make changes to keep things up to date.": String(localized: "Make changes to keep things up to date."),
        "Create task": String(localized: "Create task"),
        "Save changes": String(localized: "Save changes"),
    ]
}

extension TaskStatus {
    var localizedLabel: String {
        switch self {
        case .todo: String(localized: "To do")
        case .inProgress: String(localized: "In progress")
        case .done: String(localized: "Done")
        }
    }
}

extension APIError {
    var localizedMessage: String {
        switch self {
        case .http(let status, nil) where status < 500:
            String(localized: "The request failed (HTTP \(status)).")
        default:
            Localized.message(userMessage)
        }
    }
}

extension FormError {
    /// Each message translated on its own, then joined.
    var localizedMessage: String {
        switch self {
        case .issues(let issues): issues.map { Localized.message($0.message) }.joined(separator: " ")
        case .request(let error): error.localizedMessage
        }
    }
}
