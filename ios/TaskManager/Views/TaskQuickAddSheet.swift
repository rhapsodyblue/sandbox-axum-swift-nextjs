import SwiftUI
import TaskKit

/// Quick add, like Todoist's: a small sheet that rides above the keyboard,
/// with the title focused, an optional description, and a round ↑ button
/// that creates the task. The sheet closes after creating; the list shows
/// the new task first.
struct TaskQuickAddSheet: View {
    @State private var model: TaskFormModel
    @Environment(\.dismiss) private var dismiss
    @FocusState private var focusedField: Field?
    /// The content's height, so the sheet is exactly as tall as it needs.
    @State private var height: CGFloat = 160

    private enum Field { case title, description }

    init(model: TaskFormModel) {
        _model = State(initialValue: model)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let formError = model.formError {
                Label(formError.localizedMessage, systemImage: "exclamationmark.circle")
                    .font(.footnote)
                    .foregroundStyle(AppColor.danger)
                    .accessibilityIdentifier("form_error")
            }
            // Single line: Return moves on instead of adding a line break.
            TextField("e.g. Prepare project proposal", text: $model.title)
                .font(.title3.weight(.semibold))
                .foregroundStyle(AppColor.ink)
                .focused($focusedField, equals: .title)
                .submitLabel(.next)
                .onSubmit { focusedField = .description }
                .accessibilityLabel("Task name")
                .accessibilityHint("Required")
                .accessibilityIdentifier("task_title")
            fieldError("title")
            TextField("Description (optional)", text: $model.description, axis: .vertical)
                .font(.subheadline)
                .foregroundStyle(AppColor.ink)
                .lineLimit(1...4)
                .focused($focusedField, equals: .description)
                .accessibilityLabel("Description")
                .accessibilityHint("Optional")
                .accessibilityIdentifier("task_description")
            fieldError("description")
            HStack {
                Spacer()
                submitButton
            }
        }
        .padding(.horizontal, 20)
        .padding(.top, 20)
        .padding(.bottom, 12)
        .onGeometryChange(for: CGFloat.self) {
            $0.size.height
        } action: {
            height = $0
        }
        .presentationDetents([.height(height)])
        .presentationDragIndicator(.hidden)
        .presentationBackground(AppColor.elevated)
        .interactiveDismissDisabled(model.isSaving)
        .onAppear { focusedField = .title }
        .onChange(of: model.formError) { _, error in announce(error?.localizedMessage) }
        .onChange(of: model.fieldErrors) { _, errors in
            announce(errors.isEmpty ? nil : errors.values.map(Localized.message).sorted().joined(separator: " "))
        }
    }

    /// The round ↑ button: the gradient of `GradientButtonStyle`, faded while
    /// there is no title (or while saving).
    private var submitButton: some View {
        let isEnabled = canSubmit && !model.isSaving
        return Button(action: submit) {
            Group {
                if model.isSaving {
                    ProgressView().tint(.white)
                } else {
                    Image(systemName: "arrow.up")
                        .font(.body.weight(.bold))
                        // The circle keeps its size; so does the symbol, past xxLarge.
                        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
                        .foregroundStyle(.white)
                }
            }
            .frame(width: 36, height: 36)
            .background(Circle().fill(Brand.buttonGradient))
            .opacity(isEnabled || model.isSaving ? 1 : 0.35)
        }
        .buttonStyle(.plain)
        .contentShape(.circle)
        .disabled(!isEnabled)
        // A long press shows the label large (the Large Content Viewer).
        .accessibilityShowsLargeContentViewer { Label("Create task", systemImage: "arrow.up") }
        .accessibilityLabel("Create task")
        .accessibilityIdentifier("task_submit")
    }

    private var canSubmit: Bool {
        !model.title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    private func submit() {
        // End editing first: it commits text still being converted (Japanese
        // input) and lets the multi-line field's last edits reach the model.
        focusedField = nil
        UIApplication.shared.sendAction(
            #selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
        Task {
            await Task.yield()
            if await model.submit() != nil {
                dismiss()
            } else {
                focusedField = model.fieldErrors["description"] != nil ? .description : .title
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
                .font(.footnote)
                .foregroundStyle(AppColor.danger)
                .accessibilityIdentifier("task_\(field)_error")
        }
    }
}

#Preview {
    Color.clear
        .sheet(isPresented: .constant(true)) {
            TaskQuickAddSheet(model: TaskFormModel(mode: .create, store: TaskStore(api: InMemoryTaskAPI())))
        }
}
