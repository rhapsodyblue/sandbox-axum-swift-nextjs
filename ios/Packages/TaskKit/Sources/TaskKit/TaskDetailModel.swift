import Foundation
import Observation

/// State of the task detail screen.
@MainActor
@Observable
public final class TaskDetailModel {
    public enum State: Equatable, Sendable {
        case loading
        case loaded
        case notFound
        case failed(APIError)
    }

    public let id: UUID
    public private(set) var state: State
    public private(set) var isDeleting = false
    public var deleteError: APIError?
    /// The status being saved by `setStatus(_:)`, shown until the API answers.
    public private(set) var pendingStatus: TaskStatus?
    public var statusError: APIError?

    private let store: TaskStore

    public init(id: UUID, store: TaskStore) {
        self.id = id
        self.store = store
        // A task already in the list shows immediately and is refreshed by `load()`.
        self.state = store.task(id: id) == nil ? .loading : .loaded
    }

    /// The task, kept current by the store (edits from the form show up here).
    public var task: TaskItem? { store.task(id: id) }

    public func load() async {
        do {
            try await store.fetchTask(id: id)
            state = .loaded
        } catch .notFound {
            state = .notFound
        } catch {
            // Keep showing a cached task when a refresh fails.
            if task == nil { state = .failed(error) }
        }
    }

    /// The status to show: the one being saved, else the task's.
    public var status: TaskStatus? { pendingStatus ?? task?.status }

    /// Saves a new status at once (no form). While saving, `status` shows the
    /// new value; when saving fails, it falls back to the stored one and
    /// `statusError` is set.
    public func setStatus(_ status: TaskStatus) async {
        guard pendingStatus == nil, let task, task.status != status else { return }
        pendingStatus = status
        defer { pendingStatus = nil }
        do {
            try await store.updateTask(id: task.id, UpdateTaskRequest(status: .set(status)))
        } catch {
            statusError = error
        }
    }

    /// Returns `true` when the task is gone and the screen should close.
    public func delete() async -> Bool {
        guard !isDeleting else { return false }
        isDeleting = true
        defer { isDeleting = false }
        do {
            try await store.deleteTask(id: id)
            return true
        } catch {
            deleteError = error
            return false
        }
    }
}
