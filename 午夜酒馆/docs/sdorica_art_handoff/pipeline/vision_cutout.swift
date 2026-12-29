import Foundation
import Vision
import CoreImage
import AppKit

guard CommandLine.arguments.count >= 3 else {
    fputs("Usage: vision_cutout <input_image> <output_png>\n", stderr)
    exit(1)
}

let inputURL = URL(fileURLWithPath: CommandLine.arguments[1])
let outputURL = URL(fileURLWithPath: CommandLine.arguments[2])

guard let inputCI = CIImage(contentsOf: inputURL) else {
    fputs("Failed to load input image\n", stderr)
    exit(1)
}

let request = VNGenerateForegroundInstanceMaskRequest()
let handler = VNImageRequestHandler(ciImage: inputCI, options: [:])

do {
    try handler.perform([request])
    guard let result = request.results?.first else {
        fputs("No foreground instance mask found\n", stderr)
        exit(1)
    }
    let maskPixelBuffer = try result.generateScaledMaskForImage(forInstances: result.allInstances, from: handler)
    let maskCI = CIImage(cvPixelBuffer: maskPixelBuffer)

    let filter = CIFilter(name: "CIBlendWithMask")!
    filter.setValue(inputCI, forKey: kCIInputImageKey)
    filter.setValue(CIImage.empty(), forKey: kCIInputBackgroundImageKey)
    filter.setValue(maskCI, forKey: kCIInputMaskImageKey)

    guard let outputCI = filter.outputImage else {
        fputs("Blend failed\n", stderr)
        exit(1)
    }
    let context = CIContext(options: nil)
    guard let cgImage = context.createCGImage(outputCI, from: inputCI.extent) else {
        fputs("CGImage render failed\n", stderr)
        exit(1)
    }
    let rep = NSBitmapImageRep(cgImage: cgImage)
    guard let pngData = rep.representation(using: .png, properties: [:]) else {
        fputs("PNG encode failed\n", stderr)
        exit(1)
    }
    try pngData.write(to: outputURL)
    print("Cutout saved:", outputURL.path)
} catch {
    fputs("Error: \(error)\n", stderr)
    exit(1)
}
