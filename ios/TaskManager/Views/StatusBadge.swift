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
            .foregroundStyle(colors.text)
            .background(colors.fill.opacity(0.14), in: Capsule())
            .accessibilityLabel("Status: \(status.localizedLabel)")
    }

    private var colors: (fill: Color, text: Color) {
        switch status {
        case .todo: (.gray, AppColor.statusNeutral)
        case .inProgress: (.orange, AppColor.statusWarning)
        case .done: (.green, AppColor.statusSuccess)
        }
    }
}

#Preview {
    VStack(spacing: 8) {
        ForEach(TaskStatus.allCases) { StatusBadge(status: $0) }
    }
}
