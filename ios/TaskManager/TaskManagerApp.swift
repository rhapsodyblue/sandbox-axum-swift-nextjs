import SwiftUI
import TaskKit

@main
struct TaskManagerApp: App {
    @State private var services = AppEnvironment.makeServices()

    var body: some Scene {
        WindowGroup {
            RootView(taskAPI: services.taskAPI)
                .environment(services.session)
                .task {
                    await services.session.start()
                    // Pick up role changes made since the last launch.
                    await services.session.refreshUser()
                }
        }
    }
}

/// The objects the app runs on, created once at launch.
struct AppServices {
    let session: AuthSession
    let taskAPI: any TaskAPI
}

/// Chooses the APIs at launch.
@MainActor
enum AppEnvironment {
    /// UI tests launch the app with this argument to use in-memory APIs (with
    /// the development users alice@example.com / bob@example.com, password
    /// `password`) and a session that is not kept between launches.
    static let inMemoryAPIArgument = "-ui-testing-in-memory-api"
    /// With the in-memory APIs: deleting a task fails with a 409 without the
    /// API's message (the app builds "The request failed (HTTP 409).").
    static let failDeleteArgument = "-ui-testing-fail-delete"
    /// With the in-memory APIs: creating a valid task fails with two
    /// validation issues outside the form's fields (shown together above the form).
    static let failCreateArgument = "-ui-testing-fail-create"
    /// With the in-memory APIs: every update fails with a 409 without the API's
    /// message (changing the status on the detail sheet shows the alert).
    static let failUpdateArgument = "-ui-testing-fail-update"

    static func makeServices() -> AppServices {
        let arguments = ProcessInfo.processInfo.arguments
        if arguments.contains(inMemoryAPIArgument) {
            let storage = InMemoryTokenStorage()
            let vault = TokenVault(authAPI: InMemoryAuthAPI(), storage: storage)
            var failures = InMemoryTaskAPI.Failures()
            if arguments.contains(failDeleteArgument) {
                failures.delete = .http(status: 409, message: nil)
            }
            if arguments.contains(failUpdateArgument) {
                failures.update = .http(status: 409, message: nil)
            }
            if arguments.contains(failCreateArgument) {
                failures.create = .validation([
                    ValidationIssue(path: "", message: "Expected an object"),
                    ValidationIssue(path: "", message: "Malformed JSON in request body"),
                ])
            }
            return AppServices(
                session: AuthSession(vault: vault, restoredUser: storage.load()?.user),
                taskAPI: InMemoryTaskAPI(failures: failures))
        }

        let client = HTTPClient(baseURL: apiBaseURL)
        let storage = KeychainTokenStorage(service: Bundle.main.bundleIdentifier ?? "TaskManager")
        let vault = TokenVault(authAPI: HTTPAuthAPI(client: client), storage: storage)
        return AppServices(
            session: AuthSession(vault: vault, restoredUser: storage.load()?.user),
            taskAPI: HTTPTaskAPI(client: client, tokens: vault))
    }

    /// `APIBaseURL` from Info.plist, set per configuration in `Config/*.xcconfig`.
    static var apiBaseURL: URL {
        guard
            let value = Bundle.main.object(forInfoDictionaryKey: "APIBaseURL") as? String,
            let url = URL(string: value)
        else {
            fatalError("APIBaseURL is missing from Info.plist")
        }
        return url
    }
}
