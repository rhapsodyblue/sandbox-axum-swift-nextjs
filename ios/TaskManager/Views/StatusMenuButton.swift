import SwiftUI
import TaskKit

/// The status as a glass capsule (like Todoist's Priority button): a flag in
/// the status color, or a check for Done. Its menu picks another status; the
/// edit sheet saves it with ✓.
struct StatusMenuButton: View {
    @Binding var status: TaskStatus

    var body: some View {
        Menu {
            Picker("Status", selection: $status) {
                ForEach(TaskStatus.allCases) { status in
                    Text(status.localizedLabel).tag(status)
                }
            }
        } label: {
            Label {
                Text(status.localizedLabel)
                    .foregroundStyle(AppColor.ink)
            } icon: {
                Image(systemName: status == .done ? "checkmark.circle" : "flag")
                    .foregroundStyle(status.textColor)
            }
            .font(.subheadline)
        }
        .buttonStyle(.glass)
        .accessibilityLabel("Status")
        .accessibilityValue(status.localizedLabel)
        .accessibilityIdentifier("task_status")
    }
}

#Preview {
    @Previewable @State var status = TaskStatus.inProgress
    StatusMenuButton(status: $status)
}
