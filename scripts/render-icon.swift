// Renders an SVG into a square PNG with AppKit (NSImage reads SVG), so no image tool is needed on
// the host. Usage: xcrun swift scripts/render-icon.swift INPUT.svg OUTPUT.png SIZE [opaque]
// `opaque` leaves out the alpha channel (the App Store refuses app icons with one).
//
// Ported from sandbox-kmp-ktor-swift-remix, but drawn into a Core Graphics context: AppKit can't
// draw into a 3-sample (RGB) NSBitmapImageRep, so the original wrote an all-black opaque icon.
// Here `opaque` uses an RGBX context (`noneSkipLast`), which the PNG encoder writes as RGB.
import AppKit
import UniformTypeIdentifiers

let arguments = CommandLine.arguments
guard (4...5).contains(arguments.count), let size = Int(arguments[3]), size > 0 else {
    FileHandle.standardError.write(Data("usage: render-icon.swift INPUT.svg OUTPUT.png SIZE [opaque]\n".utf8))
    exit(2)
}
guard let image = NSImage(contentsOf: URL(fileURLWithPath: arguments[1])) else {
    FileHandle.standardError.write(Data("cannot read \(arguments[1])\n".utf8))
    exit(1)
}
let opaque = arguments.count == 5 && arguments[4] == "opaque"
let alphaInfo: CGImageAlphaInfo = opaque ? .noneSkipLast : .premultipliedLast
guard
    let context = CGContext(
        data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: alphaInfo.rawValue)
else { exit(1) }
context.interpolationQuality = .high
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(cgContext: context, flipped: false)
image.draw(in: NSRect(x: 0, y: 0, width: size, height: size))
NSGraphicsContext.restoreGraphicsState()
guard
    let rendered = context.makeImage(),
    let destination = CGImageDestinationCreateWithURL(
        URL(fileURLWithPath: arguments[2]) as CFURL, UTType.png.identifier as CFString, 1, nil)
else { exit(1) }
CGImageDestinationAddImage(destination, rendered, nil)
guard CGImageDestinationFinalize(destination) else { exit(1) }
