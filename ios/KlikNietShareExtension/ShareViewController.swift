import ImageIO
import UIKit
import UniformTypeIdentifiers

class ShareViewController: UIViewController {
  private let appGroupId = "group.be.klikniet.app"
  private let maxTextBytes = 32 * 1024
  private let maxRawImageBytes = 25 * 1024 * 1024
  private let maxEncodedImageBytes = 10 * 1024 * 1024
  private let maxImageDimension: CGFloat = 2048
  private var didStartHandling = false

  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    guard !didStartHandling else { return }
    didStartHandling = true
    handleSharedItems()
  }

  private func handleSharedItems() {
    guard let items = extensionContext?.inputItems as? [NSExtensionItem] else {
      finish()
      return
    }

    let providers = items.compactMap { $0.attachments }.flatMap { $0 }
    if let imageProvider = providers.first(where: { $0.hasItemConformingToTypeIdentifier(UTType.image.identifier) }) {
      imageProvider.loadItem(forTypeIdentifier: UTType.image.identifier, options: nil) { [weak self] item, _ in
        self?.handleImageItem(item)
      }
      return
    }

    let emailType = "com.apple.mail.email"
    if let emlProvider = providers.first(where: {
      $0.hasItemConformingToTypeIdentifier(UTType.emailMessage.identifier) ||
      $0.hasItemConformingToTypeIdentifier(emailType)
    }) {
      let identifier = emlProvider.hasItemConformingToTypeIdentifier(UTType.emailMessage.identifier)
        ? UTType.emailMessage.identifier
        : emailType
      emlProvider.loadDataRepresentation(forTypeIdentifier: identifier) { [weak self] data, _ in
        guard let self = self, let data = data else {
          self?.finish()
          return
        }
        let clipped = data.prefix(self.maxTextBytes)
        let text = String(decoding: clipped, as: UTF8.self)
        if !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
          self.openHostApp(key: "text", value: text)
        } else {
          self.finish()
        }
      }
      return
    }

    if let urlProvider = providers.first(where: {
      $0.hasItemConformingToTypeIdentifier(UTType.url.identifier) &&
      !$0.hasItemConformingToTypeIdentifier(UTType.fileURL.identifier)
    }) {
      urlProvider.loadItem(forTypeIdentifier: UTType.url.identifier, options: nil) { [weak self] item, _ in
        if let url = item as? URL, !url.isFileURL {
          self?.openHostApp(key: "url", value: url.absoluteString)
        } else if let str = item as? String, !str.lowercased().hasPrefix("file://") {
          self?.openHostApp(key: "url", value: str)
        } else {
          self?.finish()
        }
      }
      return
    }

    if let textProvider = providers.first(where: { $0.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) }) {
      textProvider.loadItem(forTypeIdentifier: UTType.plainText.identifier, options: nil) { [weak self] item, _ in
        guard let self = self else { return }
        if let text = item as? String {
          self.openHostApp(key: "text", value: self.clipUtf8(text))
        } else if let url = item as? URL, let data = try? Data(contentsOf: url) {
          let clipped = data.prefix(self.maxTextBytes)
          let text = String(decoding: clipped, as: UTF8.self)
          if !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            self.openHostApp(key: "text", value: text)
          } else {
            self.finish()
          }
        } else {
          self.finish()
        }
      }
      return
    }

    finish()
  }

  private func handleImageItem(_ item: NSSecureCoding?) {
    var rawData: Data?
    if let url = item as? URL {
      if let fileSize = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize,
         fileSize > maxRawImageBytes {
        finish()
        return
      }
      rawData = try? Data(contentsOf: url)
    } else if let image = item as? UIImage {
      rawData = image.jpegData(compressionQuality: 0.85)
    } else if let data = item as? Data {
      rawData = data
    }

    guard
      let sourceData = rawData,
      sourceData.count <= maxRawImageBytes,
      let containerURL = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupId)
    else {
      finish()
      return
    }

    let preparedData = downscaleToJpeg(sourceData) ?? sourceData
    guard preparedData.count <= maxEncodedImageBytes else {
      finish()
      return
    }

    let fm = FileManager.default
    if let existingFiles = try? fm.contentsOfDirectory(
      at: containerURL,
      includingPropertiesForKeys: nil,
      options: [.skipsHiddenFiles]
    ) {
      for fileURL in existingFiles where fileURL.lastPathComponent.hasPrefix("shared-image-") {
        try? fm.removeItem(at: fileURL)
      }
    }

    let filename = "shared-image-\(Int(Date().timeIntervalSince1970 * 1000)).jpg"
    var destination = containerURL.appendingPathComponent(filename)
    do {
      try preparedData.write(to: destination, options: .atomic)
      var resourceValues = URLResourceValues()
      resourceValues.isExcludedFromBackup = true
      try? destination.setResourceValues(resourceValues)
      openHostApp(key: "imageUri", value: destination.absoluteString)
    } catch {
      finish()
    }
  }

  private func downscaleToJpeg(_ data: Data) -> Data? {
    guard let source = CGImageSourceCreateWithData(data as CFData, nil) else {
      return nil
    }
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceShouldCacheImmediately: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: Int(maxImageDimension),
    ]
    guard let cgImage = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else {
      return nil
    }
    return UIImage(cgImage: cgImage).jpegData(compressionQuality: 0.85)
  }

  private func encodeQueryValue(_ value: String) -> String {
    var allowed = CharacterSet.urlQueryAllowed
    allowed.remove(charactersIn: "+&=#")
    return value.addingPercentEncoding(withAllowedCharacters: allowed) ?? value
  }

  private func clipUtf8(_ text: String) -> String {
    guard let data = text.data(using: .utf8), data.count > maxTextBytes else {
      return text
    }
    return String(decoding: data.prefix(maxTextBytes), as: UTF8.self)
  }

  private func openHostApp(key: String, value: String) {
    var components = URLComponents()
    components.scheme = "klikniet"
    components.host = "share"
    let encodedKey = encodeQueryValue(key)
    let encodedValue = encodeQueryValue(value)
    let encodedShareId = encodeQueryValue(UUID().uuidString)
    components.percentEncodedQuery = "\(encodedKey)=\(encodedValue)&shareId=\(encodedShareId)"
    guard let deepLink = components.url else {
      finish()
      return
    }

    DispatchQueue.main.async { [weak self] in
      guard let self = self else { return }
      var responder: UIResponder? = self
      while let current = responder {
        if let application = current as? UIApplication {
          application.open(deepLink, options: [:]) { [weak self] _ in
            self?.finish()
          }
          return
        }
        responder = current.next
      }
      let selector = NSSelectorFromString("openURL:")
      responder = self
      while let current = responder {
        if current.responds(to: selector) {
          current.perform(selector, with: deepLink)
          break
        }
        responder = current.next
      }
      self.finish()
    }
  }

  private func finish() {
    DispatchQueue.main.async { [weak self] in
      self?.extensionContext?.completeRequest(returningItems: [], completionHandler: nil)
    }
  }
}
