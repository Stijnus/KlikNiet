import Foundation
import ImageIO
import UIKit
import Vision
import React

@objc(KlikNietOcr)
class KlikNietOcrModule: NSObject {
  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }

  @objc(recognizeText:resolver:rejecter:)
  func recognizeText(
    _ uri: String,
    resolver: @escaping RCTPromiseResolveBlock,
    rejecter: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.global(qos: .userInitiated).async {
      guard let image = Self.loadImage(from: uri), let cgImage = image.cgImage else {
        resolver(["text": "", "blocks": []])
        return
      }

      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.usesLanguageCorrection = true
      request.recognitionLanguages = ["nl-BE", "nl-NL", "fr-BE", "en-US", "de-DE"]

      let orientation = Self.cgOrientation(from: image.imageOrientation)
      let handler = VNImageRequestHandler(cgImage: cgImage, orientation: orientation, options: [:])
      do {
        try handler.perform([request])
        let observations = request.results ?? []
        let lines = observations.compactMap { obs in
          obs.topCandidates(1).first?.string.trimmingCharacters(in: .whitespacesAndNewlines)
        }.filter { !$0.isEmpty }

        resolver([
          "text": lines.joined(separator: "\n"),
          "blocks": lines,
        ])
      } catch {
        rejecter("OCR_PERFORM_FAILED", error.localizedDescription, error)
      }
    }
  }

  private static func cgOrientation(from orientation: UIImage.Orientation) -> CGImagePropertyOrientation {
    switch orientation {
    case .up: return .up
    case .down: return .down
    case .left: return .left
    case .right: return .right
    case .upMirrored: return .upMirrored
    case .downMirrored: return .downMirrored
    case .leftMirrored: return .leftMirrored
    case .rightMirrored: return .rightMirrored
    @unknown default: return .up
    }
  }

  private static func loadImage(from uri: String) -> UIImage? {
    if let url = URL(string: uri), url.isFileURL {
      return UIImage(contentsOfFile: url.path)
    }
    if uri.hasPrefix("/") {
      return UIImage(contentsOfFile: uri)
    }
    if let url = URL(string: uri), url.scheme?.lowercased() == "data", let data = try? Data(contentsOf: url) {
      return UIImage(data: data)
    }
    return nil
  }
}
