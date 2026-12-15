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
}
