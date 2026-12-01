import Foundation
import ImageIO
import Vision

struct ImageReview: Encodable {
    let width: Int
    let height: Int
    let hasAlpha: Bool
    let format: String
    let text: [String]
}

let reviews = try CommandLine.arguments.dropFirst().map { path in
    let url = URL(fileURLWithPath: path)
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let format = CGImageSourceGetType(source),
          CGImageSourceGetCount(source) == 1,
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
    else { throw CocoaError(.fileReadCorruptFile, userInfo: [NSFilePathErrorKey: path]) }

    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = false
    request.recognitionLanguages = ["en-US"]
    try VNImageRequestHandler(cgImage: image).perform([request])

    return ImageReview(
        width: image.width,
        height: image.height,
        hasAlpha: ![.none, .noneSkipFirst, .noneSkipLast].contains(image.alphaInfo),
        format: format as String,
        text: (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    )
}
FileHandle.standardOutput.write(try JSONEncoder().encode(reviews))
