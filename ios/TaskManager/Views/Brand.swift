import SwiftUI

/// Brand colors from the shared design system that the asset catalog does not
/// cover (the accent color is `AccentColor` in Resources/Assets.xcassets).
enum Brand {
    /// blue-700 (#045486) to sky-blue (#26a9ea), top leading to bottom
    /// trailing. Only for large surfaces such as the app mark; keep white
    /// symbols toward the darker top-leading side.
    static let gradient = LinearGradient(
        colors: [
            Color(red: 0x04 / 255, green: 0x54 / 255, blue: 0x86 / 255),
            Color(red: 0x26 / 255, green: 0xA9 / 255, blue: 0xEA / 255),
        ],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )

    /// The primary buttons' fill: blue-700 to blue-500, reached at 60%, then
    /// flat (`GradientButtonStyle` and the quick add's round ↑). White text on
    /// it passes 4.5:1 in both modes.
    static let buttonGradient = LinearGradient(
        stops: [
            .init(color: AppColor.gradientStart, location: 0),
            .init(color: AppColor.gradientEnd, location: 0.6),
        ],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )
}

/// The iOS design system's app colors (Resources/Assets.xcassets, light and
/// dark), used instead of the OS's semantic colors so the app matches the web
/// app: neutral grays in dark mode, lighter the higher a surface sits.
enum AppColor {
    /// Screen and list background.
    static let ground = Color("Ground")
    /// List rows.
    static let surface = Color("Surface")
    /// Sheets.
    static let elevated = Color("Elevated")
    /// Text field fills.
    static let fill = Color("Fill")
    static let separator = Color("Separator")
    static let ink = Color("Ink")
    static let inkSecondary = Color("InkSecondary")
    /// Error and delete text. The system red is for fills only (3.6:1 on white).
    static let danger = Color("Danger")
    /// Status badge text and fills (the design system's neutral / attention /
    /// positive, the same values as the web app's badges).
    static let statusNeutral = Color("StatusNeutral")
    static let statusAttention = Color("StatusAttention")
    static let statusPositive = Color("StatusPositive")
    static let statusNeutralFill = Color("StatusNeutralFill")
    static let statusAttentionFill = Color("StatusAttentionFill")
    static let statusPositiveFill = Color("StatusPositiveFill")
    static let gradientStart = Color("GradientStart")
    static let gradientEnd = Color("GradientEnd")
}

extension View {
    /// The app's ground behind a `List` or `Form`, with the same ground under
    /// the navigation and bottom bars.
    func appListBackground() -> some View {
        scrollContentBackground(.hidden)
            .background(AppColor.ground)
            .toolbarBackground(AppColor.ground, for: .navigationBar, .bottomBar)
    }

    /// A row of an `appListBackground()` list.
    func appListRow() -> some View {
        listRowBackground(AppColor.surface)
            .listRowSeparatorTint(AppColor.separator)
    }
}
