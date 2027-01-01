import AppKit
import ImageIO
import UniformTypeIdentifiers

// Renders the LahLah Marketing icon in the LahLah family style (same paper, white disc and ember ring
// as LahLah Post, Video and Voice): a play shape whose tip starts a path that climbs.
//
// Usage (from the ios folder): swift scripts/icon/make_icon.swift [extra 1024 copy]
// Writes the iPhone icon, then the Android and Play Store icons in ../android.

let space = CGColorSpace(name: CGColorSpace.sRGB)!
func color(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat, _ a: CGFloat = 1) -> CGColor {
    CGColor(colorSpace: space, components: [r, g, b, a])!
}
let ink = color(0.11, 0.106, 0.098)
let ember = color(0.91, 0.455, 0.231)
let white = color(1, 1, 1)

enum Style {
    case square      // opaque, full bleed: App Store, Play Store
    case layer       // no paper, inside Android's adaptive-icon safe area
    case monochrome  // the layer as one colour, for Android's themed icons
}

/// App Store icons must have no alpha channel.
func render(size: Int, style: Style) -> CGImage {
    let alpha: CGImageAlphaInfo = style == .square ? .noneSkipLast : .premultipliedLast
    let context = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
                            space: space, bitmapInfo: alpha.rawValue)!
    // Everything is drawn on a 1024 grid, origin at the bottom left.
    context.scaleBy(x: CGFloat(size) / 1024, y: CGFloat(size) / 1024)

    if style == .square {
        let paper = CGGradient(colorsSpace: space,
                               colors: [color(0.985, 0.978, 0.958), color(0.925, 0.912, 0.878)] as CFArray,
                               locations: [0, 1])!
        context.drawLinearGradient(paper, start: CGPoint(x: 0, y: 1024), end: CGPoint(x: 1024, y: 0), options: [])
    } else {
        context.translateBy(x: 512, y: 512)
        context.scaleBy(x: 0.74, y: 0.74)
        context.translateBy(x: -512, y: -512)
    }

    let mono = style == .monochrome
    let centre = CGPoint(x: 512, y: 512)
    let radius: CGFloat = 390

    // The white disc with a soft shadow, then the ember ring.
    if !mono {
        context.saveGState()
        context.setShadow(offset: CGSize(width: 0, height: -14 * CGFloat(size) / 1024),
                          blur: 40 * CGFloat(size) / 1024, color: color(0, 0, 0, 0.2))
        context.setFillColor(white)
        context.addArc(center: centre, radius: radius, startAngle: 0, endAngle: .pi * 2, clockwise: false)
        context.fillPath()
        context.restoreGState()
    }
    context.setStrokeColor(mono ? ink : ember)
    context.setLineWidth(52)
    context.addArc(center: centre, radius: radius - 26, startAngle: 0, endAngle: .pi * 2, clockwise: false)
    context.strokePath()

    // The mark, on the 24-unit grid the apps draw it on (MarketingMark in Theme.swift and Theme.kt).
    context.saveGState()
    context.translateBy(x: 512, y: 512)
    context.scaleBy(x: 19, y: -19)
    context.translateBy(x: -12, y: -12)
    context.setLineWidth(2)
    context.setLineCap(.round)
    context.setLineJoin(.round)
    context.setStrokeColor(ink)
    let tip = CGPoint(x: 13.5, y: 14)
    context.addLines(between: [CGPoint(x: 3.5, y: 8), tip, CGPoint(x: 3.5, y: 20)])
    context.closePath()
    context.setFillColor(mono ? color(0, 0, 0, 0) : ember)
    context.drawPath(using: .fillStroke)
    context.addLines(between: [tip, CGPoint(x: 21, y: 4.5)])
    context.addLines(between: [CGPoint(x: 14.8, y: 4.5), CGPoint(x: 21, y: 4.5), CGPoint(x: 21, y: 10.7)])
    context.strokePath()
    context.restoreGState()
    return context.makeImage()!
}

func write(_ image: CGImage, to path: String) {
    let url = URL(fileURLWithPath: path)
    try! FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    let destination = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(destination, image, nil)
    precondition(CGImageDestinationFinalize(destination))
    print("Wrote \(path)")
}

// iOS rounds the icon itself, so it is an opaque square.
let master = render(size: 1024, style: .square)
write(master, to: "LahLahMarketing/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png")
if let extra = CommandLine.arguments.dropFirst().first { write(master, to: extra) }

let drawable = "../android/app/src/main/res/drawable-nodpi"
write(render(size: 432, style: .layer), to: "\(drawable)/ic_launcher_foreground.png")
write(render(size: 432, style: .monochrome), to: "\(drawable)/ic_launcher_monochrome.png")
write(render(size: 512, style: .square), to: "../android/store/assets/icon-512.png")
