import SwiftUI
import TaskKit

struct TaskListView: View {
    @Environment(TaskStore.self) private var store
    @Environment(AuthSession.self) private var session

    /// The task whose detail sheet is open.
    @State private var selection: SelectedTask?
    /// A task just created; its details open once the create sheet is gone.
    @State private var createdTaskID: UUID?
    @State private var isCreating = false
    @State private var pendingDeletion: TaskItem?
    @State private var deleteError: String?

    var body: some View {
        List {
            Section {
                if case .failed(let error) = store.listState, !store.tasks.isEmpty {
                    // A refresh failed: keep the stale list and offer a retry.
                    ErrorRow(error: error) { Task { await store.loadTasks() } }
                        .appListRow()
                }
                ForEach(store.tasks) { task in
                    Button {
                        selection = SelectedTask(id: task.id)
                    } label: {
                        TaskRow(task: task)
                            .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .appListRow()
                    .swipeActions {
                        Button("Delete", systemImage: "trash", role: .destructive) {
                            pendingDeletion = task
                        }
                        .accessibilityLabel("Delete \(task.title)")
                    }
                }
            } header: {
                Text("Create and manage your tasks.")
                    .foregroundStyle(AppColor.inkSecondary)
                    .textCase(nil)
            }
        }
        .appListBackground()
        .accessibilityIdentifier("tasks")
        .overlay { overlay }
        .navigationTitle("Tasks")
        // Actions sit in the bottom toolbar, within reach of the thumb.
        .toolbar {
            ToolbarItem(placement: .bottomBar) { accountMenu }
            ToolbarSpacer(.flexible, placement: .bottomBar)
            ToolbarItem(placement: .bottomBar) {
                Button("New task", systemImage: "plus") { isCreating = true }
                    .buttonStyle(.borderedProminent)
            }
        }
        .task {
            if store.listState == .idle { await store.loadTasks() }
        }
        .refreshable { await store.loadTasks() }
        .sheet(
            isPresented: $isCreating,
            onDismiss: {
                // Like the web apps, show the new task after creating it.
                if let id = createdTaskID {
                    createdTaskID = nil
                    selection = SelectedTask(id: id)
                }
            }
        ) {
            TaskFormView(model: TaskFormModel(mode: .create, store: store)) { task in
                createdTaskID = task.id
            }
        }
        .sheet(item: $selection) { selected in
            TaskDetailSheet(model: TaskDetailModel(id: selected.id, store: store))
        }
        .deleteConfirmation(task: $pendingDeletion) { task in
            do throws(APIError) {
                try await store.deleteTask(id: task.id)
            } catch {
                deleteError = error.localizedMessage
            }
        }
        .alert(
            "Could not delete the task",
            isPresented: Binding(get: { deleteError != nil }, set: { if !$0 { deleteError = nil } })
        ) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(deleteError ?? "")
        }
    }

    /// "Signed in as EMAIL (admin)" and Log out, like the web apps' sidebar.
    private var accountMenu: some View {
        Menu {
            if let user = session.user {
                // One literal per case, so each is a localized string key.
                let account = user.email ?? user.displayName
                Section(
                    user.isAdmin
                        ? String(localized: "Signed in as \(account) (admin)")
                        : String(localized: "Signed in as \(account)")
                ) {
                    Button("Log out", systemImage: "rectangle.portrait.and.arrow.right", role: .destructive) {
                        Task { await session.signOut() }
                    }
                }
            }
        } label: {
            Label("Account", systemImage: "person.crop.circle")
        }
        .accessibilityIdentifier("account_menu")
    }

    @ViewBuilder private var overlay: some View {
        if store.tasks.isEmpty {
            switch store.listState {
            case .idle, .loading:
                ProgressView()
            case .failed(let error):
                ErrorStateView(error: error) { await store.loadTasks() }
            case .loaded:
                ContentUnavailableView {
                    Label("No tasks yet", systemImage: "checklist")
                } description: {
                    Text("Create a task to get started.")
                } actions: {
                    Button("Create task") { isCreating = true }
                        .buttonStyle(.gradient)
                }
            }
        }
    }
}

/// The ID of the task shown in the detail sheet (`UUID` is not `Identifiable`).
private struct SelectedTask: Identifiable {
    let id: UUID
}

private struct TaskRow: View {
    let task: TaskItem

    var body: some View {
        HStack(alignment: .center, spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(task.title)
                    .font(.body.weight(.medium))
                    .foregroundStyle(AppColor.ink)
                    .lineLimit(2)
                if let description = task.description {
                    Text(description)
                        .font(.caption)
                        .foregroundStyle(AppColor.inkSecondary)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 0)
            StatusBadge(status: task.status)
        }
        .accessibilityElement(children: .combine)
    }
}

private struct ErrorRow: View {
    let error: APIError
    let retry: () -> Void

    var body: some View {
        HStack {
            Label(error.localizedMessage, systemImage: "exclamationmark.circle")
                .font(.footnote)
                .foregroundStyle(AppColor.danger)
            if error.isRetryable {
                Spacer()
                Button("Retry", action: retry)
                    .font(.footnote)
            }
        }
    }
}

#Preview {
    @Previewable @State var store = TaskStore(
        api: InMemoryTaskAPI(tasks: [
            TaskItem(title: "Prepare project proposal", description: "Outline and budget"),
            TaskItem(title: "Review pull request", status: .inProgress),
            TaskItem(title: "Book flights", status: .done),
        ]))
    NavigationStack {
        TaskListView()
    }
    .environment(store)
    .environment(
        AuthSession(
            vault: TokenVault(authAPI: InMemoryAuthAPI(), storage: InMemoryTokenStorage()),
            restoredUser: InMemoryAuthAPI.developmentAccounts[0].user))
}
