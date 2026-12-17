import SwiftUI
import TaskKit

/// The edit sheet, like Todoist's: × (cancel) at the top left, "Edit task" in
/// the middle, and ✓ (save) at the top right, enabled only once something
/// changed. Title, description, and status (the glass capsule under the
/// fields, saved with the rest). Closing with changes, by × or by swiping
/// down, asks first.
struct TaskEditSheet: View {
    @State private var model: TaskFormModel
    @Environment(\.dismiss) private var dismiss
    @FocusState private var focusedField: Field?
    @State private var isConfirmingDiscard = false

    private enum Field { case title, description }

    init(model: TaskFormModel) {
        _model = State(initialValue: model)
    }

    var body: some View {
        NavigationStack {
            // A scroll view, not a Form: a form row (or footer) makes its
            // whole width the status button, so taps beside it would open it.
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    if let formError = model.formError {
                        Label(formError.localizedMessage, systemImage: "exclamationmark.circle")
                            .foregroundStyle(AppColor.danger)
                            .accessibilityIdentifier("form_error")
                            .padding(.horizontal, 4)
                    }

                    VStack(alignment: .leading, spacing: 0) {
                        // Single line: Return would add a line break to a vertical field.
                        TextField("e.g. Prepare project proposal", text: $model.title)
                            .font(.title3.weight(.semibold))
                            .focused($focusedField, equals: .title)
                            .submitLabel(.next)
                            .onSubmit { focusedField = .description }
                            .accessibilityLabel("Task name")
                            .accessibilityHint("Required")
                            .accessibilityIdentifier("task_title")
                            .padding(.vertical, 14)
                        Divider().overlay(AppColor.separator)
                        TextField(
                            "Add a few details to help you get started...", text: $model.description,
                            axis: .vertical
                        )
                        .lineLimit(3...10)
                        .focused($focusedField, equals: .description)
                        .accessibilityLabel("Description")
                        .accessibilityHint("Optional")
                        .accessibilityIdentifier("task_description")
                        .padding(.vertical, 14)
                    }
                    .foregroundStyle(AppColor.ink)
                    .padding(.horizontal, 20)
                    .background(AppColor.surface, in: .rect(cornerRadius: 26))

                    VStack(alignment: .leading, spacing: 4) {
                        fieldError("title")
                        fieldError("description")
                    }
                    .font(.footnote)
                    .padding(.horizontal, 20)

                    StatusMenuButton(status: $model.status)
                }
                .padding(.horizontal, 16)
                .padding(.top, 8)
                .frame(maxWidth: 640)
                .frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
            .navigationTitle("Edit task")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(role: .close) {
                        if model.hasChanges { isConfirmingDiscard = true } else { dismiss() }
                    }
                    .disabled(model.isSaving)
                    .accessibilityIdentifier("task_cancel")
                    .confirmationDialog(
                        "Discard changes?", isPresented: $isConfirmingDiscard, titleVisibility: .visible
                    ) {
                        Button("Discard changes", role: .destructive) { dismiss() }
                        Button("Keep editing", role: .cancel) {}
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    if model.isSaving {
                        ProgressView()
                    } else {
                        Button(role: .confirm, action: submit)
                            .disabled(!model.hasChanges)
                            .accessibilityIdentifier("task_submit")
                    }
                }
            }
            .appListBackground()
            // With changes, a swipe down does nothing; × asks first.
            .interactiveDismissDisabled(model.hasChanges || model.isSaving)
            .onChange(of: model.formError) { _, error in announce(error?.localizedMessage) }
            .onChange(of: model.fieldErrors) { _, errors in
                announce(errors.isEmpty ? nil : errors.values.map(Localized.message).sorted().joined(separator: " "))
            }
        }
        .presentationBackground(AppColor.elevated)
    }

    private func submit() {
        // The multi-line fields pass their latest edits to the binding
        // asynchronously, so a quick tap on ✓ could read stale text. End
        // editing first and let the pending update land before submitting.
        focusedField = nil
        UIApplication.shared.sendAction(
            #selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
        Task {
            await Task.yield()
            if await model.submit() != nil {
                dismiss()
            } else if model.fieldErrors["title"] != nil {
                focusedField = .title
            }
        }
    }

    /// VoiceOver users hear errors that appear away from the focused control.
    private func announce(_ message: String?) {
        guard let message else { return }
        AccessibilityNotification.Announcement(message).post()
    }

    @ViewBuilder private func fieldError(_ field: String) -> some View {
        if let message = model.fieldErrors[field] {
            Text(Localized.message(message))
                .foregroundStyle(AppColor.danger)
                .accessibilityIdentifier("task_\(field)_error")
        }
    }
}

#Preview {
    Color.clear
        .sheet(isPresented: .constant(true)) {
            TaskEditSheet(
                model: TaskFormModel(
                    mode: .edit(TaskItem(title: "Prepare project proposal", description: "Outline")),
                    store: TaskStore(api: InMemoryTaskAPI())))
        }
}
