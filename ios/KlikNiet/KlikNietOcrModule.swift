import Foundation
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

      let request = VNRecognizeTextRequest { req, error in
        if let error = error {
          rejecter("OCR_FAILED", error.localizedDescription, error)
          return
        }
        let observations = (req.results as? [VNRecognizedTextObservation]) ?? []
        let lines = observations.compactMap { obs in
          obs.topCandidates(1).first?.string.trimmingCharacters(in: .whitespacesAndNewlines)
        }.filter { !$0.isEmpty }

        resolver([
          "text": lines.joined(separator: "\n"),
          "blocks": lines,
        ])
      }

      request.recognitionLevel = .accurate
      request.usesLanguageCorrection = true
      request.recognitionLanguages = ["nl-BE", "nl-NL", "fr-BE", "en-US", "de-DE"]

      let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
      do {
        try handler.perform([request])
      } catch {
        rejecter("OCR_PERFORM_FAILED", error.localizedDescription, error)
      }
    }
  }

  private static func loadImage(from uri: String) -> UIImage? {
    if let url = URL(string: uri), url.isFileURL {
      return UIImage(contentsOfFile: url.path)
    }
    if uri.hasPrefix("/") {
      return UIImage(contentsOfFile: uri)
    }
    if let url = URL(string: uri), let data = try? Data(contentsOf: url) {
      return UIImage(data: data)
    }
    return nil
  }
}
