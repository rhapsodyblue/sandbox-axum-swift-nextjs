import SwiftUI
import TaskKit

struct TaskListView: View {
    @Environment(TaskStore.self) private var store
    @Environment(AuthSession.self) private var session

    /// The task whose detail sheet is open.
    @State private var selection: SelectedTask?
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
        // Room below the last row, so the round + button never covers it.
        .contentMargins(.bottom, 88, for: .scrollContent)
        .accessibilityIdentifier("tasks")
        .overlay { overlay }
        .overlay(alignment: .bottomTrailing) {
            NewTaskButton { isCreating = true }
                .padding(.trailing, 20)
                .padding(.bottom, 12)
        }
        .navigationTitle("Tasks")
        // The account menu sits in the bottom toolbar; New task is the round
        // button above it, at the bottom right (like Todoist's).
        .toolbar {
            ToolbarItem(placement: .bottomBar) { accountMenu }
            ToolbarSpacer(.flexible, placement: .bottomBar)
        }
        .task {
            if store.listState == .idle { await store.loadTasks() }
        }
        .refreshable { await store.loadTasks() }
        // Like Todoist's quick add: after creating, the list stays (the new
        // task comes first).
        .sheet(isPresented: $isCreating) {
            TaskQuickAddSheet(model: TaskFormModel(mode: .create, store: store))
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
                    // The icon is decorative: VoiceOver reads only the heading.
                    Label {
                        Text("No tasks yet")
                    } icon: {
                        Image(systemName: "checklist").accessibilityHidden(true)
                    }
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

/// The round + button at the bottom right, filled like the primary buttons.
private struct NewTaskButton: View {
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: "plus")
                .font(.title2.weight(.semibold))
                // The circle keeps its size; so does the symbol, past xxLarge.
                .dynamicTypeSize(...DynamicTypeSize.xxLarge)
                .foregroundStyle(.white)
                .frame(width: 56, height: 56)
                .background(Circle().fill(Brand.buttonGradient))
                .shadow(color: .black.opacity(0.2), radius: 8, y: 4)
        }
        .buttonStyle(.plain)
        .contentShape(.circle)
        // A long press shows the label large (the Large Content Viewer).
        .accessibilityShowsLargeContentViewer { Label("New task", systemImage: "plus") }
        .accessibilityLabel("New task")
        .accessibilityIdentifier("task_new")
    }
}

/// The ID of the task shown in the detail sheet (`UUID` is not `Identifiable`).
private struct SelectedTask: Identifiable {
    let id: UUID
}

private struct TaskRow: View {
    let task: TaskItem
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        // With accessibility text sizes the badge goes under the texts, or it
        // squeezes the title into a word per line.
        let layout =
            dynamicTypeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
            : AnyLayout(HStackLayout(alignment: .center, spacing: 12))
        layout {
            VStack(alignment: .leading, spacing: 2) {
                Text(task.title)
                    .font(.body.weight(.medium))
                    .foregroundStyle(AppColor.ink)
                    .lineLimit(dynamicTypeSize.isAccessibilitySize ? 4 : 2)
                if let description = task.description {
                    Text(description)
                        .font(.caption)
                        .foregroundStyle(AppColor.inkSecondary)
                        .lineLimit(1)
                }
            }
            if !dynamicTypeSize.isAccessibilitySize { Spacer(minLength: 0) }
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
