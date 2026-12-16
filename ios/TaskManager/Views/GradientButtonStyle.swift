import SwiftUI

/// The design system's prominent button: a capsule filled with blue-700 to
/// blue-500 (reached at 60%, then flat) from top leading to bottom trailing,
/// with white text, the same in light and dark mode. Only for a screen's main
/// action. `.borderedProminent` can't fill with a gradient. Ported from
/// sandbox-kmp-ktor-swift-remix.
struct GradientButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .foregroundStyle(.white)
            .padding(.horizontal, 20)
            .padding(.vertical, 14)
            .background {
                Capsule()
                    .fill(
                        LinearGradient(
                            stops: [
                                .init(color: AppColor.gradientStart, location: 0),
                                .init(color: AppColor.gradientEnd, location: 0.6),
                            ],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    )
                    .overlay(Capsule().fill(.black.opacity(configuration.isPressed ? 0.15 : 0)))
            }
            .opacity(isEnabled ? 1 : 0.35)
            .contentShape(.capsule)
    }
}

extension ButtonStyle where Self == GradientButtonStyle {
    static var gradient: GradientButtonStyle { .init() }
}
