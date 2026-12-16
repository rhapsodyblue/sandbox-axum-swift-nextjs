import SwiftUI
import TaskKit

/// Create / edit form, shown as a sheet. The status picker appears only when editing.
struct TaskFormView: View {
    @State private var model: TaskFormModel
    private let onSaved: (TaskItem) -> Void
    @Environment(\.dismiss) private var dismiss
    @FocusState private var focusedField: Field?

    private enum Field { case title, description }

    init(model: TaskFormModel, onSaved: @escaping (TaskItem) -> Void = { _ in }) {
        _model = State(initialValue: model)
        self.onSaved = onSaved
    }

    var body: some View {
        NavigationStack {
            Form {
                if let formError = model.formError {
                    Section {
                        Label(formError.localizedMessage, systemImage: "exclamationmark.circle")
                            .foregroundStyle(AppColor.danger)
                            .accessibilityIdentifier("form_error")
                            .appListRow()
                    }
                }

                Section {
                    TextField("e.g. Prepare project proposal", text: $model.title)
                        .focused($focusedField, equals: .title)
                        .submitLabel(.next)
                        .onSubmit { focusedField = .description }
                        .accessibilityLabel("Task name")
                        .accessibilityHint("Required")
                        .accessibilityIdentifier("task_title")
                        .appListRow()
                } header: {
                    VStack(alignment: .leading, spacing: 12) {
                        Text(Localized.message(model.subtitle))
                            .font(.subheadline)
                        // Plain text: a small red asterisk fails the contrast audit.
                        Text("Task name *")
                            .accessibilityLabel("Task name, required")
                    }
                    .foregroundStyle(AppColor.inkSecondary)
                    .textCase(nil)
                } footer: {
                    VStack(alignment: .leading, spacing: 4) {
                        fieldError("title")
                        Text("* Required field")
                            .foregroundStyle(AppColor.inkSecondary)
                    }
                }

                Section {
                    TextField(
                        "Add a few details to help you get started...", text: $model.description,
                        axis: .vertical
                    )
                    .lineLimit(5...10)
                    .focused($focusedField, equals: .description)
                    .accessibilityLabel("Description")
                    .accessibilityHint("Optional")
                    .accessibilityIdentifier("task_description")
                    .appListRow()
                } header: {
                    Text("Description (optional)")
                        .foregroundStyle(AppColor.inkSecondary)
                        .textCase(nil)
                } footer: {
                    fieldError("description")
                }

                if model.isEditing {
                    Section {
                        Picker("Status", selection: $model.status) {
                            ForEach(TaskStatus.allCases) { status in
                                Text(status.localizedLabel).tag(status)
                            }
                        }
                        .accessibilityIdentifier("task_status")
                        .appListRow()
                    } footer: {
                        fieldError("status")
                    }
                }

            }
            .navigationTitle(Localized.message(model.navigationTitle))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                        .disabled(model.isSaving)
                }
            }
            // The submit button is pinned to the bottom, within reach of the
            // thumb; it rides above the keyboard while typing.
            .safeAreaBar(edge: .bottom) {
                Button(action: submit) {
                    Text(model.isSaving ? String(localized: "Saving…") : Localized.message(model.submitLabel))
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.gradient)
                .disabled(model.isSaving)
                .accessibilityIdentifier("task_submit")
                .padding(.horizontal)
                .padding(.bottom, 8)
            }
            .appListBackground()
            .interactiveDismissDisabled(model.isSaving)
            .onChange(of: model.formError) { _, error in announce(error?.localizedMessage) }
            .onChange(of: model.fieldErrors) { _, errors in
                announce(errors.isEmpty ? nil : errors.values.map(Localized.message).sorted().joined(separator: " "))
            }
            .onAppear {
                if !model.isEditing { focusedField = .title }
            }
        }
        .presentationBackground(AppColor.elevated)
    }

    private func submit() {
        // The multi-line description field passes its latest edits to the
        // binding asynchronously, so a quick tap on Save could read stale text.
        // End editing first and let the pending update land before submitting.
        focusedField = nil
        UIApplication.shared.sendAction(
            #selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
        Task {
            await Task.yield()
            if let task = await model.submit() {
                dismiss()
                onSaved(task)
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

#Preview("Create") {
    TaskFormView(model: TaskFormModel(mode: .create, store: TaskStore(api: InMemoryTaskAPI())))
}

#Preview("Edit") {
    TaskFormView(
        model: TaskFormModel(
            mode: .edit(TaskItem(title: "Prepare project proposal", description: "Outline")),
            store: TaskStore(api: InMemoryTaskAPI())))
}
