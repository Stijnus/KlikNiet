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
      "dringend", "dringende", "dringender", "dringendes", "dringenden",
      "onmiddellijk", "onmiddellijke",
      "geblokkeerd", "geblokkeerde",
      "laatste kans", "verlopen",
      "urgent", "urgente", "urgents", "urgentes", "urgently",
      "immediately", "blocked", "expires", "expired", "expiring",
      "immédiatement", "immédiat", "immédiate", "immédiats", "immédiates",
      "bloqué", "bloquée", "bloqués", "bloquées",
      "sofort", "sofortige", "sofortiger", "sofortiges",
      "gesperrt", "gesperrte", "gesperrter", "gesperrtes", "gesperrten",
      "expire", "expiré", "expirée", "expirés", "expirées",
    ],
    credentialKeywords: [
      "pincode", "wachtwoord", "paswoord", "itsme-code", "itsme code", "beveiligingscode", "verificatiecode",
      "sms-code", "password", "verification code", "mot de passe", "passwort",
    ],
    paymentKeywords: [
      "overschrijven", "overboeking", "betalen", "betaal", "boete", "payment", "virement", "überweisen",
    ],
    impersonationKeywords: [
      "nieuw nummer", "telefoon stuk", "hoi mam", "hoi pap", "hallo mama", "koerier",
      "bankhelpdesk", "fraudedienst", "anydesk", "teamviewer", "rustdesk",
      "koppelcode", "8-cijferige code", "kluisrekening", "veilige rekening",
      "cadeaukaart", "gift card", "douanekosten",
    ],
    suspiciousTlds: [".xyz", ".top", ".click", ".cfd", ".sbs", ".icu", ".vip", ".buzz", ".zip", ".mov"],
    shorteners: ["bit.ly", "tinyurl.com", "t.co", "rb.gy", "cutt.ly", "is.gd", "shorturl.at"],
    trustedDomains: [
      "belfius.be", "kbc.be", "kbc.com", "ing.be", "ing.nl", "argenta.be", "itsme.be", "itsme-id.com",
      "payconiq.be", "payconiq.com", "bpost.be", "safeonweb.be", "dhl.com", "bol.com",
      "vinted.be", "2dehands.be", "paypal.com", "digid.nl", "postnl.nl",
      "rabobank.nl", "abnamro.nl", "luxtrust.com", "luxtrust.lu", "spuerkeess.lu", "govcert.lu",
    ]
  )

  private static let actionRequestKeywords = [
    "geef", "stuur", "voer", "vul", "koop", "maak over", "klik", "bevestig", "verifieer",
    "send", "enter", "click", "verify", "buy",
    "envoyez", "cliquez", "saisissez", "achetez",
    "senden", "klicken", "eingeben", "kaufen",
  ]

  private static let noActionPhrases = [
    "geen actie nodig", "u hoeft niets te doen", "je hoeft niets te doen",
    "no action needed", "no action required",
    "aucune action requise", "vous n'avez rien à faire",
    "keine aktion erforderlich", "sie müssen nichts tun",
  ]

  private static let safetyWarningPatterns: [NSRegularExpression] = [
    #"\b(?:deel|geef|stuur)\b.*\b(?:nooit|niet)\b|\b(?:nooit|niet)\b.*\b(?:delen|doorgeven|doorsturen|geven)\b"#,
    #"\b(?:never|do\s+not|don't)\b.*\b(?:share|give|send|tell)\b|\b(?:share|give|send)\b.*\b(?:never|nobody|no\s+one)\b"#,
    #"\bne\b.*\b(?:partagez|communiquez|donnez|envoyez)\b.*\b(?:jamais|pas)\b|\bjamais\b.*\b(?:partager|communiquer|donner)\b"#,
    #"\b(?:teilen|geben|senden)\b.*\b(?:niemals|nie|nicht)\b|\b(?:niemals|nie|nicht)\b.*\b(?:teilen|weitergeben|senden)\b"#,
  ].compactMap { try? NSRegularExpression(pattern: $0, options: [.caseInsensitive]) }

  private static let safetyWarningSegmentSplitter: NSRegularExpression? = try? NSRegularExpression(
    pattern: "[.!?\\n;,]+|\\b(?:maar|but|mais|aber|echter|however|toutefois|jedoch|and|en|et|und)\\b",
    options: [.caseInsensitive]
  )
  private static let negatedListContinuation: NSRegularExpression? = try? NSRegularExpression(
    pattern: "^(?:or|of|ou|oder|nor|noch)\\b",
    options: [.caseInsensitive]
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

  private func matchesWord(_ text: String, term: String) -> Bool {
    let escaped = NSRegularExpression.escapedPattern(for: term.lowercased().trimmingCharacters(in: .whitespaces))
    guard let regex = try? NSRegularExpression(
      pattern: "(?:^|[^\\p{L}\\p{N}])\(escaped)(?:$|[^\\p{L}\\p{N}])",
      options: [.caseInsensitive]
    ) else {
      return false
    }
    let range = NSRange(text.startIndex..., in: text)
    return regex.firstMatch(in: text, options: [], range: range) != nil
  }

  private func containsAnyWord(_ text: String, keywords: [String]) -> Bool {
    return keywords.contains(where: { matchesWord(text, term: $0) })
  }

  private func isSafetyWarningClause(_ clause: String) -> Bool {
    let range = NSRange(clause.startIndex..., in: clause)
    return Self.safetyWarningPatterns.contains(where: {
      $0.firstMatch(in: clause, options: [], range: range) != nil
    })
  }

  private func splitSafetyWarningClause(_ clause: String) -> [String] {
    guard let splitter = Self.safetyWarningSegmentSplitter else {
      return [clause]
    }
    let nsClause = clause as NSString
    let matches = splitter.matches(
      in: clause,
      options: [],
      range: NSRange(location: 0, length: nsClause.length)
    )
    var segments: [String] = []
    var start = 0
    for match in matches {
      if match.range.location > start {
        segments.append(
          nsClause.substring(with: NSRange(location: start, length: match.range.location - start))
        )
      }
      start = match.range.location + match.range.length
    }
    if start < nsClause.length {
      segments.append(nsClause.substring(from: start))
    }
    return segments
  }

  private func isNegatedListContinuation(_ segment: String) -> Bool {
    guard let regex = Self.negatedListContinuation else { return false }
    let range = NSRange(segment.startIndex..., in: segment)
    return regex.firstMatch(in: segment, options: [], range: range) != nil
  }

  private func stripSafetyWarningClauses(_ text: String) -> String {
    var actionable: [String] = []
    for clause in text.components(separatedBy: CharacterSet(charactersIn: ".!?\n;")) {
      if clause.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { continue }
      if !isSafetyWarningClause(clause) {
        actionable.append(clause)
        continue
      }
      for segment in splitSafetyWarningClause(clause) {
        let trimmed = segment.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty || isNegatedListContinuation(trimmed) { continue }
        if !isSafetyWarningClause(trimmed) {
          actionable.append(trimmed)
        }
      }
    }
    return actionable.joined(separator: " ")
  }

  private func isLikelyPhishing(_ text: String) -> Bool {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard trimmed.count >= 8 else { return false }
    let pack = loadRulePack()
    var score = 0
    var hasUntrustedUrl = false

    if let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue) {
      let range = NSRange(trimmed.startIndex..., in: trimmed)
      for match in detector.matches(in: trimmed, options: [], range: range) {
        guard let host = match.url?.host?.lowercased() else { continue }
        let normalized = host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
        if pack.trustedDomains.contains(where: { normalized == $0 || normalized.hasSuffix(".\($0)") }) {
          continue
        }
        hasUntrustedUrl = true
        if pack.shorteners.contains(where: { normalized == $0 || normalized.hasSuffix(".\($0)") }) {
          score += 1
        }
        if pack.suspiciousTlds.contains(where: { normalized.hasSuffix($0) }) {
          score += 2
        }
      }
    }

    let hasImpersonation = containsAnyWord(trimmed, keywords: pack.impersonationKeywords)
    let clauses = trimmed.components(separatedBy: CharacterSet(charactersIn: ".!?\n;"))
    let hasSafetyWarning = clauses.contains(where: { isSafetyWarningClause($0) })
    let hasNoAction = containsAnyWord(trimmed, keywords: Self.noActionPhrases)
    let nonWarningText = stripSafetyWarningClauses(trimmed)
    let hasActionRequest =
      containsAnyWord(nonWarningText, keywords: Self.actionRequestKeywords) ||
      containsAnyWord(nonWarningText, keywords: ["deel", "share", "partagez", "teilen"])

    if (hasSafetyWarning || hasNoAction) && !hasUntrustedUrl && !hasImpersonation && !hasActionRequest {
      return false
    }

    let hasUrgency = containsAnyWord(trimmed, keywords: pack.urgencyKeywords)
    let hasCredentials = containsAnyWord(trimmed, keywords: pack.credentialKeywords)
    let hasPayment = containsAnyWord(trimmed, keywords: pack.paymentKeywords)

    if hasUrgency { score += 1 }
    if hasImpersonation {
      score += (hasUrgency || hasPayment || hasCredentials || hasUntrustedUrl) ? 3 : 2
    }
    if hasCredentials {
      score += (hasActionRequest || hasUntrustedUrl || hasImpersonation) ? 2 : 1
    }
    if hasPayment {
      score += (hasActionRequest || hasUntrustedUrl || hasImpersonation) ? 2 : 1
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
