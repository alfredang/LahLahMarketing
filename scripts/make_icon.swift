import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

// The Mac and Windows icon: the phone apps' square master in the rounded shape a desktop icon has.
// Usage: swift scripts/make_icon.swift ios/LahLahMarketing/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png public/icon.png
let source = URL(fileURLWithPath: CommandLine.arguments[1])
let output = URL(fileURLWithPath: CommandLine.arguments[2])
let size = 1024
guard let reader = CGImageSourceCreateWithURL(source as CFURL, nil), let master = CGImageSourceCreateImageAtIndex(reader, 0, nil) else { fatalError("No picture at \(source.path)") }
let context = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
// Apple's macOS grid: an 824 point shape on a 1024 canvas.
let shape = CGRect(x: 100, y: 100, width: 824, height: 824)
context.interpolationQuality = .high
context.addPath(CGPath(roundedRect: shape, cornerWidth: 185, cornerHeight: 185, transform: nil))
context.clip()
context.draw(master, in: shape)
let writer = CGImageDestinationCreateWithURL(output as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(writer, context.makeImage()!, nil)
guard CGImageDestinationFinalize(writer) else { fatalError("Could not write \(output.path)") }
