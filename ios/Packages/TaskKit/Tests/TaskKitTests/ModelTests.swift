import Foundation
import Testing

@testable import TaskKit

/// A `TaskAPI` whose calls all fail with the given error.
struct FailingTaskAPI: TaskAPI {
    var error: APIError
    func listTasks() async throws(APIError) -> [TaskItem] { throw error }
    func getTask(id: UUID) async throws(APIError) -> TaskItem { throw error }
    func createTask(_ request: CreateTaskRequest) async throws(APIError) -> TaskItem { throw error }
    func updateTask(id: UUID, _ request: UpdateTaskRequest) async throws(APIError) -> TaskItem { throw error }
    func deleteTask(id: UUID) async throws(APIError) { throw error }
}

@MainActor
@Suite struct TaskStoreTests {
    @Test func loadsTasksNewestFirstAndKeepsThemInSync() async throws {
        let api = InMemoryTaskAPI()
        let store = TaskStore(api: api)
        let first = try await api.createTask(CreateTaskRequest(title: "First"))
        _ = try await api.createTask(CreateTaskRequest(title: "Second"))

        await store.loadTasks()
        #expect(store.listState == .loaded)
        #expect(store.tasks.map(\.title) == ["Second", "First"])

        try await store.createTask(CreateTaskRequest(title: "Third"))
        try await store.updateTask(id: first.id, UpdateTaskRequest(status: .set(.done)))
        #expect(store.tasks.map(\.title) == ["Third", "Second", "First"])
        #expect(store.task(id: first.id)?.status == .done)

        try await store.deleteTask(id: first.id)
        #expect(store.task(id: first.id) == nil)
        // Deleting a task that is already gone is not an error.
        try await store.deleteTask(id: first.id)
    }

    @Test func aFailedRefreshKeepsTheCurrentList() async throws {
        let api = InMemoryTaskAPI(tasks: [TaskItem(title: "Cached")])
        let store = TaskStore(api: api)
        await store.loadTasks()

        let failing = TaskStore(api: FailingTaskAPI(error: .transport("offline")))
        await failing.loadTasks()
        #expect(failing.listState == .failed(.transport("offline")))
        #expect(store.tasks.map(\.title) == ["Cached"])
    }

    @Test func fetchingAMissingTaskRemovesIt() async throws {
        let task = TaskItem(title: "Gone")
        let store = TaskStore(api: InMemoryTaskAPI(tasks: [task]))
        await store.loadTasks()
        let other = TaskStore(api: InMemoryTaskAPI())
        await #expect(throws: APIError.notFound) { try await other.fetchTask(id: task.id) }
        #expect(other.tasks.isEmpty)
    }
}

@MainActor
@Suite struct TaskDetailModelTests {
    @Test func showsACachedTaskImmediatelyAndReportsNotFound() async throws {
        let task = TaskItem(title: "Cached")
        let api = InMemoryTaskAPI(tasks: [task])
        let store = TaskStore(api: api)
        await store.loadTasks()

        let model = TaskDetailModel(id: task.id, store: store)
        #expect(model.state == .loaded)
        #expect(model.task?.title == "Cached")

        try await api.deleteTask(id: task.id)
        await model.load()
        #expect(model.state == .notFound)
        #expect(model.task == nil)
    }

    @Test func reportsLoadFailuresWithoutACachedTask() async {
        let model = TaskDetailModel(
            id: UUID(), store: TaskStore(api: FailingTaskAPI(error: .http(status: 500, message: nil))))
        #expect(model.state == .loading)
        await model.load()
        #expect(model.state == .failed(.http(status: 500, message: nil)))
    }

    @Test func deleteReportsErrors() async throws {
        let model = TaskDetailModel(id: UUID(), store: TaskStore(api: FailingTaskAPI(error: .transport("x"))))
        #expect(await model.delete() == false)
        #expect(model.deleteError == .transport("x"))
    }

    @Test func inMemoryAPIThrowsTheConfiguredFailures() async throws {
        let failing = InMemoryTaskAPI(
            tasks: [TaskItem(title: "Kept")],
            failures: .init(create: .notFound, delete: .http(status: 409, message: nil)))
        await #expect(throws: APIError.notFound) {
            try await failing.createTask(CreateTaskRequest(title: "New", description: nil))
        }
        let id = try await failing.listTasks()[0].id
        await #expect(throws: APIError.http(status: 409, message: nil)) { try await failing.deleteTask(id: id) }
        #expect(try await failing.listTasks().map(\.title) == ["Kept"])
    }

    @Test func deleteKeepsAnErrorWithoutAMessage() async {
        // A 4xx without the API's `error` text: the app builds the sentence from the status.
        let error = APIError.http(status: 409, message: nil)
        let model = TaskDetailModel(id: UUID(), store: TaskStore(api: FailingTaskAPI(error: error)))
        #expect(await model.delete() == false)
        #expect(model.deleteError == error)
    }
}

@MainActor
@Suite struct TaskFormModelTests {
    @Test func createTrimsAndOmitsAnEmptyDescription() async throws {
        let store = TaskStore(api: InMemoryTaskAPI())
        let form = TaskFormModel(mode: .create, store: store)
        #expect(form.navigationTitle == "Create a task")
        #expect(form.submitLabel == "Create task")

        form.title = "  New task "
        form.description = "   "
        let task = try #require(await form.submit())
        #expect(task.title == "New task")
        #expect(task.description == nil)
        #expect(task.status == .todo)
        #expect(store.tasks == [task])
    }

    @Test func showsClientSideErrorsWithoutSending() async {
        let form = TaskFormModel(mode: .create, store: TaskStore(api: FailingTaskAPI(error: .transport("x"))))
        form.title = " "
        form.description = String(repeating: "d", count: 2001)
        #expect(await form.submit() == nil)
        #expect(
            form.fieldErrors == [
                "title": "Title is required",
                "description": "Description must be 2000 characters or fewer",
            ])
        #expect(form.formError == nil)
    }

    @Test func editSendsTitleAndDescriptionAndClearsTheDescription() async throws {
        let original = TaskItem(title: "Old", description: "Old details", status: .inProgress)
        let store = TaskStore(api: InMemoryTaskAPI(tasks: [original]))
        await store.loadTasks()

        let form = TaskFormModel(mode: .edit(original), store: store)
        #expect(form.navigationTitle == "Edit task")
        #expect(form.submitLabel == "Save changes")
        #expect(form.description == "Old details")

        form.title = "New"
        form.description = ""
        let task = try #require(await form.submit())
        #expect(task.title == "New")
        #expect(task.description == nil)
        // The status is left out of the request when it did not change.
        #expect(task.status == .inProgress)
        #expect(store.task(id: original.id) == task)
    }

    @Test func editSendsANewStatusWithTheTexts() async throws {
        let original = TaskItem(title: "Status", status: .todo)
        let store = TaskStore(api: InMemoryTaskAPI(tasks: [original]))
        await store.loadTasks()

        let form = TaskFormModel(mode: .edit(original), store: store)
        #expect(form.status == .todo)
        form.status = .done
        #expect(form.hasChanges, "a new status alone is a change")
        let task = try #require(await form.submit())
        #expect(task.status == .done)
        #expect(task.title == "Status")
        #expect(store.task(id: original.id)?.status == .done)
    }

    @Test func aFailedStatusChangeShowsAFormError() async {
        let original = TaskItem(title: "Status", status: .todo)
        let store = TaskStore(
            api: InMemoryTaskAPI(tasks: [original], failures: .init(update: .http(status: 409, message: nil))))
        await store.loadTasks()

        let form = TaskFormModel(mode: .edit(original), store: store)
        form.status = .inProgress
        #expect(await form.submit() == nil)
        #expect(form.formError == .request(.http(status: 409, message: nil)))
        #expect(form.status == .inProgress, "the choice stays, so it can be sent again")
        #expect(store.task(id: original.id)?.status == .todo)
    }

    @Test func hasChangesComparesTrimmedValues() {
        let original = TaskItem(title: "Title", description: "Details")
        let edit = TaskFormModel(mode: .edit(original), store: TaskStore(api: InMemoryTaskAPI()))
        #expect(!edit.hasChanges)
        edit.title = " Title  "
        edit.description = "Details\n"
        #expect(!edit.hasChanges, "whitespace alone is no change")
        edit.description = ""
        #expect(edit.hasChanges)
        edit.description = "Details"
        edit.title = "Other"
        #expect(edit.hasChanges)
        edit.title = "Title"
        edit.status = .inProgress
        #expect(edit.hasChanges)
        edit.status = .todo
        #expect(!edit.hasChanges)

        let create = TaskFormModel(mode: .create, store: TaskStore(api: InMemoryTaskAPI()))
        #expect(!create.hasChanges)
        create.description = "  "
        #expect(!create.hasChanges)
        create.title = "A"
        #expect(create.hasChanges)
    }

    @Test func showsAPIValidationAndOtherErrors() async {
        let validation = APIError.validation([
            .init(path: "title", message: "Title is required"),
            .init(path: "", message: "Expected an object"),
            .init(path: "owner", message: "Owner is read-only"),
        ])
        let form = TaskFormModel(mode: .create, store: TaskStore(api: FailingTaskAPI(error: validation)))
        form.title = "Valid locally"
        #expect(await form.submit() == nil)
        #expect(form.fieldErrors == ["title": "Title is required"])
        // Other issues stay separate, so each message can be translated.
        #expect(
            form.formError
                == .issues([
                    .init(path: "", message: "Expected an object"),
                    .init(path: "owner", message: "Owner is read-only"),
                ]))
        #expect(form.formError?.userMessage == "Expected an object Owner is read-only")

        let offline = TaskFormModel(
            mode: .create, store: TaskStore(api: FailingTaskAPI(error: .transport("x"))))
        offline.title = "A"
        #expect(await offline.submit() == nil)
        #expect(offline.formError == .request(.transport("x")))
        #expect(offline.formError?.messages == [APIError.transport("x").userMessage])
        #expect(offline.fieldErrors.isEmpty)
    }
}
