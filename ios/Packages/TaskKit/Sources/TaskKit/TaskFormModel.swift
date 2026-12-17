import Foundation
import Observation

/// State of the create / edit form. Texts follow sandbox-rails-hotwire. The
/// form edits title and description, and when editing also the status (a new
/// task starts as To do).
@MainActor
@Observable
public final class TaskFormModel {
    public enum Mode: Equatable, Sendable {
        case create
        case edit(TaskItem)
    }

    public let mode: Mode
    public var title: String
    public var description: String
    /// Sent only when editing, and only when it changed.
    public var status: TaskStatus

    /// The first message per field (`title`, `description`, `status`).
    public private(set) var fieldErrors: [String: String] = [:]
    /// An error that is not about a single field (network, server, not found).
    public var formError: FormError?
    public private(set) var isSaving = false

    private let store: TaskStore

    public init(mode: Mode, store: TaskStore) {
        self.mode = mode
        self.store = store
        switch mode {
        case .create:
            title = ""
            description = ""
            status = .todo
        case .edit(let task):
            title = task.title
            description = task.description ?? ""
            status = task.status
        }
    }

    /// Whether saving would change something: compared after trimming, as
    /// `submit()` sends it. Enables the edit sheet's ✓ and asks before
    /// discarding.
    public var hasChanges: Bool {
        let (title, description) = trimmedValues
        switch mode {
        case .create:
            return !title.isEmpty || description != nil
        case .edit(let task):
            return title != task.title || description != task.description || status != task.status
        }
    }

    private var trimmedValues: (title: String, description: String?) {
        let title = title.trimmingCharacters(in: .whitespacesAndNewlines)
        let description = description.trimmingCharacters(in: .whitespacesAndNewlines)
        return (title, description.isEmpty ? nil : description)
    }

    public var isEditing: Bool { mode != .create }
    public var navigationTitle: String { isEditing ? "Edit task" : "Create a task" }
    public var subtitle: String {
        isEditing ? "Make changes to keep things up to date." : "Write it down, then make it happen."
    }
    public var submitLabel: String { isEditing ? "Save changes" : "Create task" }

    /// Validates, sends, and returns the saved task, or `nil` when the form
    /// shows errors. Title and description are trimmed; an empty description
    /// is omitted on create and cleared (`null`) on edit.
    public func submit() async -> TaskItem? {
        guard !isSaving else { return nil }
        formError = nil

        let (trimmedTitle, descriptionValue) = trimmedValues

        let issues = TaskValidator.issues(title: trimmedTitle, description: descriptionValue)
        guard issues.isEmpty else {
            show(issues)
            return nil
        }
        fieldErrors = [:]

        isSaving = true
        defer { isSaving = false }
        do {
            switch mode {
            case .create:
                return try await store.createTask(
                    CreateTaskRequest(title: trimmedTitle, description: descriptionValue))
            case .edit(let task):
                return try await store.updateTask(
                    id: task.id,
                    UpdateTaskRequest(
                        title: .set(trimmedTitle), description: .set(descriptionValue),
                        status: status == task.status ? .unchanged : .set(status)))
            }
        } catch .validation(let issues) {
            show(issues)
            return nil
        } catch {
            formError = .request(error)
            return nil
        }
    }

    private func show(_ issues: [ValidationIssue]) {
        var errors: [String: String] = [:]
        for issue in issues where errors[issue.path] == nil {
            errors[issue.path] = issue.message
        }
        fieldErrors = errors.filter { $0.key == "title" || $0.key == "description" }
        let other = issues.filter { fieldErrors[$0.path] == nil }
        formError = other.isEmpty ? nil : .issues(other)
    }
}

/// The form's error that is not about a single field. Kept as data, not as a
/// sentence, so the app can translate each message (see `userMessage`).
public enum FormError: Equatable, Sendable {
    /// Validation issues of the API for other paths than the form's fields.
    case issues([ValidationIssue])
    /// The request failed (network, server, not found, ...).
    case request(APIError)

    /// The English messages, one per issue or one for the request.
    public var messages: [String] {
        switch self {
        case .issues(let issues): issues.map(\.message)
        case .request(let error): [error.userMessage]
        }
    }

    /// The English text: the messages joined with spaces.
    public var userMessage: String { messages.joined(separator: " ") }
}
