import SwiftUI
import TaskKit

/// A task's details in a sheet from the bottom, like Todoist's: × at the top
/// left, at the top right a "…" menu with the creation date, Edit task, and
/// Delete task. The status shows as a badge; it changes on the edit sheet.
struct TaskDetailSheet: View {
    @State private var model: TaskDetailModel
    @Environment(TaskStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    @State private var isEditing = false
    @State private var pendingDeletion: TaskItem?

    init(model: TaskDetailModel) {
        _model = State(initialValue: model)
    }

    var body: some View {
        NavigationStack {
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .accessibilityIdentifier("task_sheet")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button(role: .close) { dismiss() }
                            .accessibilityIdentifier("task_close")
                    }
                    if let task = model.task {
                        ToolbarItem(placement: .primaryAction) { moreMenu(task) }
                    }
                }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        // Opaque, so the list's buttons don't show through the glass.
        .presentationBackground(AppColor.elevated)
        .task { await model.load() }
        .sheet(isPresented: $isEditing) {
            if let task = model.task {
                TaskEditSheet(model: TaskFormModel(mode: .edit(task), store: store))
            }
        }
        .alert(
            "Could not delete the task",
            isPresented: Binding(
                get: { model.deleteError != nil }, set: { if !$0 { model.deleteError = nil } })
        ) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(model.deleteError?.localizedMessage ?? "")
        }
    }

    /// The "…" menu. The delete confirmation hangs from it, so on iPhone it
    /// opens as a popover from the "…" button.
    private func moreMenu(_ task: TaskItem) -> some View {
        Menu {
            Section(
                String(
                    localized: "Added on \(task.createdAt.formatted(date: .abbreviated, time: .shortened))")
            ) {
                // Lucide's pencil (an SVG template image), like Todoist's Edit Task.
                Button("Edit task", image: .pencil) { isEditing = true }
            }
            Section {
                Button("Delete task", systemImage: "trash", role: .destructive) { pendingDeletion = task }
            }
        } label: {
            Label("More", systemImage: "ellipsis")
        }
        .accessibilityIdentifier("task_more")
        .disabled(model.isDeleting)
        .deleteConfirmation(task: $pendingDeletion) { _ in
            if await model.delete() { dismiss() }
        }
    }

    @ViewBuilder private var content: some View {
        switch model.state {
        case .loading:
            ProgressView()
        case .notFound:
            ContentUnavailableView("Task not found.", systemImage: "questionmark.folder")
        case .failed(let error):
            ErrorStateView(error: error) { await model.load() }
        case .loaded:
            if let task = model.task {
                details(task)
            } else {
                ContentUnavailableView("Task not found.", systemImage: "questionmark.folder")
            }
        }
    }

    private func details(_ task: TaskItem) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text(task.title)
                    .font(.title2.bold())
                    .foregroundStyle(AppColor.ink)
                    .accessibilityIdentifier("task_detail_title")
                // A literal of its own, so it is localized (`??` would make it a plain String).
                Group {
                    if let description = task.description {
                        Text(description)
                    } else {
                        Text("No description has been added.")
                    }
                }
                .font(.body)
                .foregroundStyle(AppColor.inkSecondary)
                .accessibilityIdentifier("task_detail_description")
                StatusBadge(status: task.status)
                    .accessibilityIdentifier("task_detail_status")
                    .padding(.top, 4)
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 8)
            .frame(maxWidth: 640, alignment: .leading)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .refreshable { await model.load() }
    }
}

#Preview {
    @Previewable @State var store = TaskStore(
        api: InMemoryTaskAPI(tasks: [
            TaskItem(
                id: UUID(uuidString: "00000000-0000-0000-0000-000000000001")!,
                title: "Prepare project proposal",
                description: "Outline, budget, and timeline.",
                status: .inProgress)
        ]))
    Color.clear
        .sheet(isPresented: .constant(true)) {
            TaskDetailSheet(
                model: TaskDetailModel(
                    id: UUID(uuidString: "00000000-0000-0000-0000-000000000001")!, store: store))
        }
        .environment(store)
}
