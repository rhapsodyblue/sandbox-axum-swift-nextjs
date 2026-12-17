import SwiftUI
import TaskKit

/// The status pill: the design system's status fill and text colors
/// (neutral / attention / positive), opaque so they read on any surface.
struct StatusBadge: View {
    let status: TaskStatus

    var body: some View {
        Text(status.localizedLabel)
            .font(.caption2.weight(.medium))
            .padding(.horizontal, 8)
            .padding(.vertical, 3)
            .foregroundStyle(status.textColor)
            .background(status.fillColor, in: Capsule())
            .accessibilityLabel("Status: \(status.localizedLabel)")
    }
}

extension TaskStatus {
    /// The design system's status text color.
    var textColor: Color {
        switch self {
        case .todo: AppColor.statusNeutral
        case .inProgress: AppColor.statusAttention
        case .done: AppColor.statusPositive
        }
    }

    /// The design system's status fill color.
    var fillColor: Color {
        switch self {
        case .todo: AppColor.statusNeutralFill
        case .inProgress: AppColor.statusAttentionFill
        case .done: AppColor.statusPositiveFill
        }
    }
}

#Preview {
    VStack(spacing: 8) {
        ForEach(TaskStatus.allCases) { StatusBadge(status: $0) }
    }
}
