import Foundation
import IdentityLookup

final class MessageFilterExtension: ILMessageFilterExtension, ILMessageFilterQueryHandling {
  private let appGroupId = "group.be.klikniet.app"

  private struct RulePack: Decodable {
    let urgencyKeywords: [String]
    let credentialKeywords: [String]
    let paymentKeywords: [String]
    let impersonationKeywords: [String]
    let suspiciousTlds: [String]
    let shorteners: [String]
    let trustedDomains: [String]
  }

  private static let defaultPack = RulePack(
    urgencyKeywords: [
      "dringend", "onmiddellijk", "geblokkeerd", "laatste kans", "verlopen",
      "urgent", "immediately", "blocked", "expires", "immédiatement", "bloqué", "sofort", "gesperrt",
    ],
    credentialKeywords: [
      "pincode", "wachtwoord", "paswoord", "itsme", "beveiligingscode", "verificatiecode",
      "sms-code", "koppelcode", "8-cijferige code", "password", "verification code", "mot de passe", "passwort",
    ],
    paymentKeywords: [
      "overschrijven", "overboeking", "betalen", "betaal", "cadeaukaart", "gift card",
      "boete", "douanekosten", "kluisrekening", "veilige rekening", "payment", "virement", "überweisen",
    ],
    impersonationKeywords: [
      "nieuw nummer", "telefoon stuk", "hoi mam", "hoi pap", "hallo mama", "koerier",
      "bankhelpdesk", "fraudedienst", "anydesk", "teamviewer", "rustdesk",
    ],
    suspiciousTlds: [".xyz", ".top", ".click", ".cfd", ".sbs", ".icu", ".vip", ".buzz", ".zip", ".mov"],
    shorteners: ["bit.ly", "tinyurl.com", "t.co", "rb.gy", "cutt.ly", "is.gd", "shorturl.at"],
    trustedDomains: [
      "belfius.be", "kbc.be", "ing.be", "argenta.be", "itsme.be", "bpost.be", "safeonweb.be",
      "digid.nl", "postnl.nl", "luxtrust.lu", "govcert.lu",
    ]
  )

  func handle(
    _ queryRequest: ILMessageFilterQueryRequest,
    context: ILMessageFilterExtensionContext,
    completion: @escaping (ILMessageFilterQueryResponse) -> Void
  ) {
    let response = ILMessageFilterQueryResponse()
    let body = queryRequest.messageBody ?? ""
    // Strictly offline on-device evaluation — no network call, no storage.
    response.action = isLikelyPhishing(body) ? .junk : .allow
    completion(response)
  }

  private func loadRulePack() -> RulePack {
    guard
      let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupId),
      let data = try? Data(contentsOf: container.appendingPathComponent("proactive-rules.json")),
      let decoded = try? JSONDecoder().decode(RulePack.self, from: data)
    else {
      return Self.defaultPack
    }
    return decoded
  }

  private func isLikelyPhishing(_ text: String) -> Bool {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard trimmed.count >= 8 else { return false }
    let lower = trimmed.lowercased()
    let pack = loadRulePack()
    var score = 0

    if pack.urgencyKeywords.contains(where: { lower.contains($0) }) { score += 1 }
    if pack.credentialKeywords.contains(where: { lower.contains($0) }) { score += 2 }
    if pack.paymentKeywords.contains(where: { lower.contains($0) }) { score += 2 }
    if pack.impersonationKeywords.contains(where: { lower.contains($0) }) { score += 2 }

    if let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue) {
      let range = NSRange(trimmed.startIndex..., in: trimmed)
      for match in detector.matches(in: trimmed, options: [], range: range) {
        guard let host = match.url?.host?.lowercased() else { continue }
        let normalized = host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
        if pack.trustedDomains.contains(where: { normalized == $0 || normalized.hasSuffix(".\($0)") }) {
          continue
        }
        if pack.shorteners.contains(where: { normalized == $0 || normalized.hasSuffix(".\($0)") }) {
          score += 1
        }
        if pack.suspiciousTlds.contains(where: { normalized.hasSuffix($0) }) {
          score += 2
        }
      }
    }

    return score >= 3
  }
}

@available(iOS 16.0, *)
extension MessageFilterExtension: ILMessageFilterCapabilitiesQueryHandling {
  func handle(
    _ capabilitiesQueryRequest: ILMessageFilterCapabilitiesQueryRequest,
    context: ILMessageFilterExtensionContext,
    completion: @escaping (ILMessageFilterCapabilitiesQueryResponse) -> Void
  ) {
    let response = ILMessageFilterCapabilitiesQueryResponse()
    completion(response)
  }
}
