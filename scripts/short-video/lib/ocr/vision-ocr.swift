// vision-ocr.swift — macOS Vision OCR helper for the 2C vertical text audit
// (#1711 2C-5).
//
// Compiled on demand by lib/vertical-ocr.mjs; one image path in, one JSON
// object out. English + Simplified Chinese recognition covers the two languages
// the pool actually mixes; `automaticallyDetectsLanguage` lets Vision pick the
// rest without a per-image language guess from us.
//
// Output shape:
//   {"backend":"macos-vision","width":720,"height":1282,
//    "lines":[{"text":"...","confidence":0.98,"x":0.1,"y":0.2,"w":0.8,"h":0.05}]}
import AppKit
import Foundation
import Vision

guard CommandLine.arguments.count == 2 else {
    FileHandle.standardError.write(Data("usage: vision-ocr <image>\n".utf8))
    exit(2)
}

let path = CommandLine.arguments[1]
guard let image = NSImage(contentsOfFile: path),
      let tiff = image.tiffRepresentation,
      let bitmap = NSBitmapImageRep(data: tiff),
      let cgImage = bitmap.cgImage else {
    FileHandle.standardError.write(Data("cannot read image: \(path)\n".utf8))
    exit(3)
}

let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = true
request.recognitionLanguages = ["en-US", "zh-Hans"]
if #available(macOS 13.0, *) {
    request.automaticallyDetectsLanguage = true
}

let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
do {
    try handler.perform([request])
} catch {
    FileHandle.standardError.write(Data("vision: \(error)\n".utf8))
    exit(4)
}

var lines: [[String: Any]] = []
for observation in request.results ?? [] {
    guard let candidate = observation.topCandidates(1).first else { continue }
    let box = observation.boundingBox
    lines.append([
        "text": candidate.string,
        "confidence": candidate.confidence,
        "x": box.origin.x,
        "y": box.origin.y,
        "w": box.size.width,
        "h": box.size.height,
    ])
}

let payload: [String: Any] = [
    "backend": "macos-vision",
    "width": cgImage.width,
    "height": cgImage.height,
    "lines": lines,
]
let data = try JSONSerialization.data(withJSONObject: payload, options: [])
FileHandle.standardOutput.write(data)
