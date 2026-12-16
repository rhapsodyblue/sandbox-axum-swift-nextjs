import SwiftUI
import TaskKit

/// The status pill: a 14% system gray / orange / green fill with the design
/// system's status text colors (the system colors as text fail 4.5:1).
struct StatusBadge: View {
    let status: TaskStatus

    var body: some View {
        Text(status.localizedLabel)
            .font(.caption2.weight(.medium))
            .padding(.horizontal, 8)
            .padding(.vertical, 3)
            .foregroundStyle(status.textColor)
            .background(status.fillColor.opacity(0.14), in: Capsule())
            .accessibilityLabel("Status: \(status.localizedLabel)")
    }
}

extension TaskStatus {
    /// The design system's status text color (also the detail sheet's flag).
    var textColor: Color {
        switch self {
        case .todo: AppColor.statusNeutral
        case .inProgress: AppColor.statusWarning
        case .done: AppColor.statusSuccess
        }
    }

    /// The system color under the badge, at 14%.
    var fillColor: Color {
        switch self {
        case .todo: .gray
        case .inProgress: .orange
        case .done: .green
        }
    }
}

#Preview {
    VStack(spacing: 8) {
        ForEach(TaskStatus.allCases) { StatusBadge(status: $0) }
    }
}
