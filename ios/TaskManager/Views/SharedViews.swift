import SwiftUI
import TaskKit

/// Full-screen error with a Retry button for errors that retrying can fix.
struct ErrorStateView: View {
    let error: APIError
    let retry: () async -> Void

    var body: some View {
        ContentUnavailableView {
            Label("Something went wrong", systemImage: "exclamationmark.triangle")
        } description: {
            Text(error.localizedMessage)
                .foregroundStyle(AppColor.inkSecondary)
        } actions: {
            if error.isRetryable {
                Button("Retry") { Task { await retry() } }
                    .buttonStyle(.bordered)
            }
        }
    }
}

extension View {
    /// The delete confirmation shared by the list's swipe action and the detail
    /// sheet's "…" menu (texts from sandbox-rails-hotwire). A confirmation
    /// dialog, not an alert: on iPhone it opens as a popover from the view it
    /// is attached to, like Todoist's.
    func deleteConfirmation(
        task: Binding<TaskItem?>,
        onConfirm: @escaping @MainActor (TaskItem) async -> Void
    ) -> some View {
        confirmationDialog(
            "Delete task?",
            isPresented: Binding(get: { task.wrappedValue != nil }, set: { if !$0 { task.wrappedValue = nil } }),
            titleVisibility: .visible,
            presenting: task.wrappedValue
        ) { pending in
            Button("Delete task", role: .destructive) {
                Task { await onConfirm(pending) }
            }
            Button("Cancel", role: .cancel) {}
        } message: { pending in
            Text("Delete “\(pending.title)”? This action cannot be undone.")
        }
    }
}
