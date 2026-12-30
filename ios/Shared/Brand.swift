import UIKit

/// The site's colours (the tokens at the top of assets/css/site.css).
/// The launch screen and app icon can't use code, so theirs are in Assets.xcassets.
enum Brand {
    static let deep = hex(0x0a3622), green = hex(0x0f5132), gold = hex(0xc8a24a), goldBright = hex(0xe2c174)
    static let page = UIColor { $0.userInterfaceStyle == .dark ? hex(0x0c1511) : hex(0xfbfaf6) }

    private static func hex(_ v: Int) -> UIColor {
        UIColor(red: CGFloat(v >> 16 & 255) / 255, green: CGFloat(v >> 8 & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1)
    }
}
