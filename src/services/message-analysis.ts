import type { LinkScanInput, MessageScanInput, MessageSource, ScanReason, ScanResult } from "../domain/scan";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { getCountryProfile } from "../domain/country";
import { prepareLinkInput, analyzeLink } from "./link-analysis";
import { analyzePhone, preparePhoneInput } from "./phone-analysis";
import { extractPhoneNumbers } from "./input-classifier";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";

const FULL_URL_REGEX = /https?:\/\/[^\s<>[\]"')]+|www\.[^\s<>[\]"')]+/gi;
const BARE_DOMAIN_REGEX = /(?:^|[\s(])([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.(?:be|nl|lu|com|net|org|eu|info|xyz|top|click|cfd|sbs|shop|online|site|icu|vip|buzz|cc|de|fr|io|dev|app)(?:\/[^\s)]*)?)/gi;

const URGENCY_KEYWORDS = [
  "dringend", "onmiddellijk", "geblokkeerd", "laatste kans",
  "verlopen", "deadline", "nu meteen", "blokkeer", "vervallen",
  "direct actie", "onverwijld",
  "urgent", "immediately", "blocked", "last chance", "expires",
  "immédiatement", "bloqué", "dernière chance", "expire",
  "sofort", "gesperrt", "letzte chance", "ablauf",
];

const CREDENTIAL_KEYWORDS = [
  "paswoord", "wachtwoord", "pincode", "pin code", "rekeningnummer",
  "kaartgegevens", "itsme-code", "itsme code", "beveiligingscode", "verificatiecode",
  "sms-code", "toegangscode", "password", "verification code", "card details",
  "mot de passe", "code de vérification", "code pin", "coordonnées bancaires",
  "passwort", "bestätigungscode", "kartendaten",
];

const ACTIVE_URGENCY_PRESSURE_KEYWORDS = [
  "handel dringend", "direct actie", "nu meteen", "onmiddellijk", "laatste kans",
  "onverwijld", "immediately", "last chance", "act now",
  "immédiatement", "dernière chance", "sofort", "letzte chance",
];

const NO_ACTION_PHRASES = [
  "geen actie nodig", "u hoeft niets te doen", "je hoeft niets te doen", "geen verdere actie",
  "no action needed", "no action required", "nothing to do",
  "aucune action requise", "vous n'avez rien à faire",
  "keine aktion erforderlich", "sie müssen nichts tun",
];

const OFFICIAL_CHANNEL_PHRASES = [
  "officiële nummer", "officiele nummer", "officiële app", "officiele app",
  "officiële website", "officiele website",
  "official number", "official app", "official website",
  "numéro officiel", "application officielle", "site officiel",
  "offizielle nummer", "offizielle app", "offizielle website",
];

const SENDER_CLAIM_PROBLEM_PATTERNS = [
  "dit is uw bank", "hier spreekt", "probleem met uw account", "probleem met uw rekening",
  "this is your bank", "problem with your account",
  "c'est votre banque", "problème avec votre compte",
  "dies ist ihre bank", "problem mit ihrem konto",
];

const SAFETY_WARNING_CLAUSE_REGEXES = [
  /\b(?:deel|geef|stuur)\b.*\b(?:nooit|niet)\b|\b(?:nooit|niet)\b.*\b(?:delen|doorgeven|doorsturen|geven)\b/i,
  /\b(?:never|do\s+not|don't)\b.*\b(?:share|give|send|tell)\b|\b(?:share|give|send)\b.*\b(?:never|nobody|no\s+one)\b/i,
  /\bne\b.*\b(?:partagez|communiquez|donnez|envoyez)\b.*\b(?:jamais|pas)\b|\bjamais\b.*\b(?:partager|communiquer|donner)\b/i,
  /\b(?:teilen|geben|senden)\b.*\b(?:niemals|nie|nicht)\b|\b(?:niemals|nie|nicht)\b.*\b(?:teilen|weitergeben|senden)\b/i,
];

const PAYMENT_KEYWORDS = [
  "overschrijven", "overboeking", "betalen", "cadeaukaart",
  "gift card", "boete", "belasting", "terugstorten", "storting",
  "betaling uitvoeren", "pay", "payment", "transfer money",
  "payer", "paiement", "carte cadeau", "virement",
  "bezahlen", "zahlung", "geschenkkarte", "überweisen",
];

const WHATSAPP_IMPERSONATION_KEYWORDS = [
  "nieuw nummer", "telefoon stuk", "koppelcode", "8-cijferige code", "apparaat koppelen",
  "ghost pairing", "appareil associé", "nouveau numéro", "neue nummer", "new number",
  "hoi mam", "hoi pap", "hallo mama", "stemkloon", "voice clone",
];

const BANK_HELPDESK_COURIER_KEYWORDS = [
  "koerier", "kaart ophalen", "bankkaart ophalen", "kaart knippen", "kluisrekening",
  "veilige rekening", "fraudedienst", "nepagent", "bankhelpdesk", "geld op veilige",
  "coursier", "compte sécurisé", "sicheres konto",
];

const REMOTE_ACCESS_KEYWORDS = [
  "anydesk", "teamviewer", "rustdesk", "quickassist", "quick assist",
  "scherm delen", "op afstand overnemen", "contrôle à distance", "fernzugriff",
];

const PARCEL_FINE_KEYWORDS = [
  "douanekosten", "invoerkosten", "openstaande boete", "verkeersboete",
  "1 cent", "verificatiebetaling", "frais de douane", "amende impayée",
  "zollgebühren", "tikkie", "betaalverzoek",
];

const VISHING_OR_MULE_HIGH_KEYWORDS = [
  "geldezel", "money mule", "rekening uitlenen", "recovery room",
  "terugvorderen van verlies", "onverwachte itsme",
];

const VISHING_OR_CONTEST_KEYWORDS = [
  "druk op 1", "press 1", "appuyez sur 1", "wedstrijd", "sms-code doorsturen",
];

const GENERIC_BRAND_KEYWORDS = [
  "belfius", "kbc", "ing ", "bnp paribas", "argenta", "beobank",
  "itsme", "bancontact", "bpost", "belastingdienst",
  "politie", "justitie", "overheid", "myminfin", "fod financiën",
  "christelijke mutualiteit", "cm.be", "solidaris", "helan", "doccle", "ebox", "csam",
];

const GOOD_OFFER_KEYWORDS = [
  "gewonnen", "je hebt gewonnen", "prijs ontvangen", "gratis",
  "terugbetaling", "teruggave", "lotterij", "geld terug", "cash prijs",
  "you won", "lottery", "free prize", "vous avez gagné", "loterie",
  "prix gratuit", "kostenloser gewinn",
];

const REQUEST_KEYWORDS = [
  "geef", "stuur", "deel", "voer", "vul", "koop", "maak over",
  "send", "share", "enter", "provide", "buy", "pay now",
  "envoyez", "partagez", "saisissez", "communiquez", "achetez", "payez",
  "senden", "teilen", "eingeben", "kaufen", "zahlen sie",
];

function stripTrailingPunctuation(url: string): string {
  return url.replace(/[.,;:!?)"'>\]]+$/, "");
}

function extractUrls(text: string): string[] {
  const results = new Set<string>();
  const matchedFull: string[] = [];

  for (const raw of text.match(FULL_URL_REGEX) ?? []) {
    const cleaned = stripTrailingPunctuation(raw);
    matchedFull.push(cleaned);
    results.add(cleaned);
  }

  for (const match of text.matchAll(BARE_DOMAIN_REGEX)) {
    const raw = stripTrailingPunctuation(match[1] ?? "");
    if (!raw) continue;
    const startIdx = (match.index ?? 0) + (match[0].indexOf(raw));
    if (startIdx > 0 && text[startIdx - 1] === "@") continue;
    if (matchedFull.some((full) => full.includes(raw))) continue;
    results.add(raw);
  }

  return [...results];
}

function containsAny(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((keyword) => {
    const escaped = keyword.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, "u").test(lower);
  });
}

function isSafetyWarningClause(clause: string): boolean {
  return SAFETY_WARNING_CLAUSE_REGEXES.some((regex) => regex.test(clause));
}

// A warning must not mask an extra request in the same sentence, e.g.
// "Deel deze code nooit met iemand, maar stuur hem wel naar mij."
// Evaluate warning clauses in segments so only the negated directive is removed.
const SAFETY_WARNING_SEGMENT_SPLIT_REGEX =
  /[.!?\n;,]+|\b(?:maar|but|mais|aber|echter|however|toutefois|jedoch|and|en|et|und)\b/iu;
const NEGATED_LIST_CONTINUATION_REGEX = /^(?:or|of|ou|oder|nor|noch)\b/iu;

function stripSafetyWarningClauses(text: string): string {
  const actionable: string[] = [];
  for (const clause of text.split(/[.!?\n;]+/)) {
    if (!clause.trim()) continue;
    if (!isSafetyWarningClause(clause)) {
      actionable.push(clause);
      continue;
    }
    for (const segment of clause.split(SAFETY_WARNING_SEGMENT_SPLIT_REGEX)) {
      const trimmed = segment.trim();
      if (!trimmed || NEGATED_LIST_CONTINUATION_REGEX.test(trimmed)) continue;
      if (!isSafetyWarningClause(trimmed)) {
        actionable.push(trimmed);
      }
    }
  }
  return actionable.join(" ");
}

function hasOtpSafetyWarning(text: string): boolean {
  return text.split(/[.!?\n;]+/).some((clause) => isSafetyWarningClause(clause));
}

function isTrustedLinkHost(hostname: string, trustedDomains: string[]): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return trustedDomains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

const SOURCE_KEY: Record<MessageSource, TranslationKey> = {
  sms: "message.source.sms",
  whatsapp: "message.source.whatsapp",
  email: "message.source.email",
  messenger: "message.source.messenger",
  other: "message.source.other",
};

export function prepareMessageInput(raw: string, source: MessageSource): MessageScanInput {
  if (!raw.trim()) {
    return { raw, source, extractedLinks: [], validationError: t("message.validate.empty") };
  }
  if (raw.trim().length < 10) {
    return { raw, source, extractedLinks: [], validationError: t("message.validate.tooShort") };
  }

  const urls = [...new Set(extractUrls(raw))];
  const extractedLinks: LinkScanInput[] = urls.map((url) => prepareLinkInput(url));
  const extractedPhones = extractPhoneNumbers(raw);

  return { raw, source, extractedLinks, extractedPhones, validationError: null };
}

export function analyzeMessage(input: MessageScanInput, config: AppConfig = defaultConfig, enrichedLinks?: ScanResult[]): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  const reasons: ScanReason[] = [];
  const text = input.raw;
  const nonWarningText = stripSafetyWarningClauses(text);
  const hasActiveRequest = containsAny(nonWarningText, REQUEST_KEYWORDS);
  const hasUrgency = containsAny(text, URGENCY_KEYWORDS);
  const hasCredentials = containsAny(text, CREDENTIAL_KEYWORDS);
  const hasPayment = containsAny(text, PAYMENT_KEYWORDS);
  const hasWhatsappImpersonation = containsAny(text, WHATSAPP_IMPERSONATION_KEYWORDS);
  const hasBankHelpdesk = containsAny(text, BANK_HELPDESK_COURIER_KEYWORDS);
  const hasRemoteAccess = containsAny(text, REMOTE_ACCESS_KEYWORDS);
  const hasParcelOrFine = containsAny(text, PARCEL_FINE_KEYWORDS);
  const hasVishingHigh = containsAny(text, VISHING_OR_MULE_HIGH_KEYWORDS);
  const hasVishingContest = containsAny(text, VISHING_OR_CONTEST_KEYWORDS);
  const hasGoodOffer = containsAny(text, GOOD_OFFER_KEYWORDS);
  const hasBrandMention = containsAny(text, [...GENERIC_BRAND_KEYWORDS, ...getCountryProfile(config.country).brandKeywords]);
  const hasSenderClaimProblem = containsAny(text, SENDER_CLAIM_PROBLEM_PATTERNS);
  const hasHardScamSignal =
    hasWhatsappImpersonation ||
    hasBankHelpdesk ||
    hasRemoteAccess ||
    hasParcelOrFine ||
    hasVishingHigh ||
    hasVishingContest;

  // Evaluate links and phones first so contextual severity rules have complete evidence.
  const validLinks = input.extractedLinks.filter((l) => !l.validationError);
  let linkResults: ScanResult[] = [];
  let unavailableLinkReasons: ScanReason[] = [];
  let riskyLinks: ScanResult[] = [];
  let hasUntrustedLink = false;
  if (validLinks.length > 0) {
    try {
      linkResults = enrichedLinks ?? validLinks.map((l) => analyzeLink(l, config));
      unavailableLinkReasons = linkResults.flatMap((result) =>
        result.reasons.filter((reason) => reason.id.endsWith("-unavailable"))
      );
      riskyLinks = linkResults.filter((r) => r.risk !== "low");
      hasUntrustedLink =
        validLinks.some((link) => !isTrustedLinkHost(link.hostname, config.trustedDomains)) ||
        riskyLinks.length > 0;
    } catch {
      // link analysis errors don't block message analysis
    }
  }

  const extractedPhones = input.extractedPhones ?? extractPhoneNumbers(text);
  const riskyPhoneReasons: ScanReason[] = [];
  if (extractedPhones.length > 0) {
    try {
      for (const phone of extractedPhones.slice(0, 3)) {
        const preparedPhone = preparePhoneInput(phone, config.country);
        if (preparedPhone.validationError) continue;
        const phoneResult = analyzePhone(preparedPhone, config.country);
        for (const reason of phoneResult.reasons) {
          if (reason.severity === "suspicious" || reason.severity === "high_risk") {
            riskyPhoneReasons.push(reason);
          }
        }
      }
    } catch {
      // phone analysis errors don't block message analysis
    }
  }
  const hasRiskyPhone = riskyPhoneReasons.length > 0;
  const hasLinks = validLinks.length > 0;

  const isBenignOtpNotice =
    hasOtpSafetyWarning(text) &&
    !hasActiveRequest &&
    !hasUntrustedLink &&
    !hasRiskyPhone &&
    !hasHardScamSignal;
  const isNoActionNotice =
    containsAny(text, NO_ACTION_PHRASES) &&
    !hasActiveRequest &&
    !hasUntrustedLink &&
    !hasRiskyPhone &&
    !hasHardScamSignal;
  const isOfficialChannelDirection =
    containsAny(text, OFFICIAL_CHANNEL_PHRASES) &&
    !hasActiveRequest &&
    !hasUntrustedLink &&
    !hasRiskyPhone &&
    !hasHardScamSignal;

  const hasActiveUrgencyPressure =
    containsAny(text, ACTIVE_URGENCY_PRESSURE_KEYWORDS) ||
    hasActiveRequest ||
    hasUntrustedLink ||
    hasRiskyPhone ||
    hasHardScamSignal ||
    hasGoodOffer;

  const requested =
    hasActiveRequest ||
    (hasActiveUrgencyPressure && !isOfficialChannelDirection && !isNoActionNotice && !isBenignOtpNotice);

  if (hasUrgency && !isNoActionNotice && !isBenignOtpNotice) {
    reasons.push({
      id: "urgency_language",
      label: t("message.reason.urgencyLanguage.label"),
      detail: t("message.reason.urgencyLanguage.detail"),
      severity: !isOfficialChannelDirection && hasActiveUrgencyPressure ? "suspicious" : "caution",
    });
  }

  if (hasCredentials && !isBenignOtpNotice) {
    reasons.push({
      id: "credential_request",
      label: t("message.reason.credentialRequest.label"),
      detail: t("message.reason.credentialRequest.detail"),
      severity: requested ? "high_risk" : "caution",
    });
  }

  if (hasPayment) {
    reasons.push({
      id: "payment_pressure",
      label: t("message.reason.paymentPressure.label"),
      detail: t("message.reason.paymentPressure.detail"),
      severity: requested ? "high_risk" : "caution",
    });
  }

  if (hasWhatsappImpersonation) {
    const isLinkingCode = containsAny(text, ["koppelcode", "8-cijferige code", "apparaat koppelen", "ghost pairing", "appareil associé"]);
    const escalated = isLinkingCode || requested || hasLinks || hasPayment || hasCredentials;
    reasons.push({
      id: "whatsapp_takeover_or_impersonation",
      label: t("message.reason.whatsappImpersonation.label"),
      detail: t("message.reason.whatsappImpersonation.detail"),
      severity: escalated ? "high_risk" : "suspicious",
    });
  }

  if (hasBankHelpdesk) {
    reasons.push({
      id: "bank_helpdesk_or_courier",
      label: t("message.reason.bankHelpdesk.label"),
      detail: t("message.reason.bankHelpdesk.detail"),
      severity: "high_risk",
    });
  }

  if (hasRemoteAccess) {
    reasons.push({
      id: "remote_access_scam",
      label: t("message.reason.remoteAccess.label"),
      detail: t("message.reason.remoteAccess.detail"),
      severity: "high_risk",
    });
  }

  if (hasParcelOrFine) {
    reasons.push({
      id: "parcel_or_fine_scam",
      label: t("message.reason.parcelOrFine.label"),
      detail: t("message.reason.parcelOrFine.detail"),
      severity: "suspicious",
    });
  }

  if (hasVishingHigh) {
    reasons.push({
      id: "vishing_or_money_mule",
      label: t("message.reason.vishingMule.label"),
      detail: t("message.reason.vishingMule.detail"),
      severity: "high_risk",
    });
  } else if (hasVishingContest) {
    reasons.push({
      id: "vishing_or_money_mule",
      label: t("message.reason.vishingMule.label"),
      detail: t("message.reason.vishingMule.detail"),
      severity: "suspicious",
    });
  }

  const hasBrandImpersonationEvidence =
    hasUntrustedLink ||
    hasRiskyPhone ||
    hasActiveRequest ||
    hasHardScamSignal ||
    hasGoodOffer ||
    hasSenderClaimProblem;
  if (
    hasBrandMention &&
    !isNoActionNotice &&
    !isBenignOtpNotice &&
    !isOfficialChannelDirection &&
    hasBrandImpersonationEvidence
  ) {
    const strongImpersonation =
      hasUntrustedLink ||
      hasRiskyPhone ||
      hasHardScamSignal ||
      hasActiveRequest ||
      hasSenderClaimProblem;
    reasons.push({
      id: "brand_impersonation",
      label: t("message.reason.brandImpersonation.label"),
      detail: t("message.reason.brandImpersonation.detail"),
      severity: strongImpersonation ? "suspicious" : "caution",
    });
  }

  if (hasGoodOffer) {
    reasons.push({
      id: "too_good_offer",
      label: t("message.reason.tooGoodOffer.label"),
      detail: t("message.reason.tooGoodOffer.detail"),
      severity: "suspicious",
    });
  }

  if (unavailableLinkReasons.length > 0) {
    reasons.push(...unavailableLinkReasons.filter((reason, index, all) =>
      all.findIndex((other) => other.id === reason.id) === index
    ));
  }
  if (riskyLinks.length > 0) {
    reasons.push({
      id: "suspicious_links",
      label: t("message.reason.suspiciousLinks.label"),
      detail: t("message.reason.suspiciousLinks.detail", { count: riskyLinks.length }),
      severity: riskyLinks.some((r) => r.risk === "high_risk") ? "high_risk"
        : riskyLinks.some((r) => r.risk === "suspicious") ? "suspicious" : "caution",
    });
  }

  for (const reason of riskyPhoneReasons) {
    if (!reasons.some((existing) => existing.id === reason.id)) {
      reasons.push(reason);
    }
  }

  if (reasons.length === 0) {
    reasons.push({
      id: "neutral_message",
      label: t("message.reason.neutralMessage.label"),
      detail: t("message.reason.neutralMessage.detail"),
      severity: "low",
    });
  }

  const risk = deriveRiskFromReasons(reasons, "low");
  const sourceLabel = t(SOURCE_KEY[input.source]);

  return {
    kind: "message",
    risk,
    headline:
      risk === "high_risk" ? t("message.headline.high_risk")
      : risk === "suspicious" ? t("message.headline.suspicious")
      : risk === "caution" ? t("message.headline.caution")
      : t("message.headline.low"),
    summary:
      risk === "low" ? t("message.summary.low") : t("message.summary.nonLow"),
    reasons,
    recommendedActions: buildRecommendedActions(risk, "message"),
    evidence: [
      { label: t("message.evidence.channel"), value: sourceLabel },
      { label: t("message.evidence.linksFound"), value: String(input.extractedLinks.length) },
      ...(extractedPhones.length > 0
        ? [{ label: t("message.evidence.phonesFound"), value: extractedPhones.slice(0, 3).join(", ") }]
        : []),
      { label: t("message.evidence.textPreview"), value: text.slice(0, 80) + (text.length > 80 ? "…" : "") },
    ],
    createdAt: new Date().toISOString(),
  };
}
