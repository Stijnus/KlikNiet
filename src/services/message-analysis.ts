import type { LinkScanInput, MessageScanInput, MessageSource, ScanReason, ScanResult } from "../domain/scan";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { getCountryProfile } from "../domain/country";
import { prepareLinkInput, analyzeLink } from "./link-analysis";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";

const URL_REGEX = /https?:\/\/[^\s]+|www\.[^\s]+/gi;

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
  "kaartgegevens", "itsme", "beveiligingscode", "verificatiecode",
  "sms-code", "toegangscode", "password", "verification code", "card details",
  "mot de passe", "code de vérification", "code pin", "coordonnées bancaires",
  "passwort", "bestätigungscode", "kartendaten",
];

const PAYMENT_KEYWORDS = [
  "overschrijven", "overboeking", "betalen", "cadeaukaart",
  "gift card", "boete", "belasting", "terugstorten", "storting",
  "betaling uitvoeren", "pay", "payment", "gift card", "transfer money",
  "payer", "paiement", "carte cadeau", "virement",
  "bezahlen", "zahlung", "geschenkkarte", "überweisen",
];

const GENERIC_BRAND_KEYWORDS = [
  "belfius", "kbc", "ing ", "bnp paribas", "argenta", "beobank",
  "itsme", "bancontact", "bpost", "belastingdienst",
  "politie", "justitie", "overheid",
];

const GOOD_OFFER_KEYWORDS = [
  "gewonnen", "je hebt gewonnen", "prijs ontvangen", "gratis",
  "terugbetaling", "teruggave", "lotterij", "geld terug", "cash prijs",
  "you won", "lottery", "free prize", "vous avez gagné", "loterie",
  "prix gratuit", "gewonnen", "lotterie", "kostenloser gewinn",
];

function extractUrls(text: string): string[] {
  return text.match(URL_REGEX) ?? [];
}

function containsAny(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((keyword) => {
    const escaped = keyword.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, "u").test(lower);
  });
}

// shortcut: phrase rules cannot understand every context; expand against reviewed multilingual examples.
const REQUEST_KEYWORDS = [
  "geef", "stuur", "deel", "voer", "vul", "koop", "maak over",
  "send", "share", "enter", "provide", "buy", "pay now",
  "envoyez", "partagez", "saisissez", "communiquez", "achetez", "payez",
  "senden", "teilen", "eingeben", "kaufen", "zahlen sie",
];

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

  return { raw, source, extractedLinks, validationError: null };
}

export function analyzeMessage(input: MessageScanInput, config: AppConfig = defaultConfig, enrichedLinks?: ScanResult[]): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  const reasons: ScanReason[] = [];
  const text = input.raw;
  const requested = containsAny(text, REQUEST_KEYWORDS) || containsAny(text, URGENCY_KEYWORDS);

  if (containsAny(text, URGENCY_KEYWORDS)) {
    reasons.push({
      id: "urgency_language",
      label: t("message.reason.urgencyLanguage.label"),
      detail: t("message.reason.urgencyLanguage.detail"),
      severity: "suspicious",
    });
  }

  if (containsAny(text, CREDENTIAL_KEYWORDS)) {
    reasons.push({
      id: "credential_request",
      label: t("message.reason.credentialRequest.label"),
      detail: t("message.reason.credentialRequest.detail"),
      severity: requested ? "high_risk" : "caution",
    });
  }

  if (containsAny(text, PAYMENT_KEYWORDS)) {
    reasons.push({
      id: "payment_pressure",
      label: t("message.reason.paymentPressure.label"),
      detail: t("message.reason.paymentPressure.detail"),
      severity: requested ? "high_risk" : "caution",
    });
  }

  if (containsAny(text, [...GENERIC_BRAND_KEYWORDS, ...getCountryProfile(config.country).brandKeywords])) {
    reasons.push({
      id: "brand_impersonation",
      label: t("message.reason.brandImpersonation.label"),
      detail: t("message.reason.brandImpersonation.detail"),
      severity: "suspicious",
    });
  }

  if (containsAny(text, GOOD_OFFER_KEYWORDS)) {
    reasons.push({
      id: "too_good_offer",
      label: t("message.reason.tooGoodOffer.label"),
      detail: t("message.reason.tooGoodOffer.detail"),
      severity: "suspicious",
    });
  }

  const validLinks = input.extractedLinks.filter((l) => !l.validationError);
  if (validLinks.length > 0) {
    try {
      const linkResults = enrichedLinks ?? validLinks.map((l) => analyzeLink(l, config));
      const unavailableReasons = linkResults.flatMap((result) =>
        result.reasons.filter((reason) => reason.id.endsWith("-unavailable"))
      );
      reasons.push(...unavailableReasons.filter((reason, index, all) =>
        all.findIndex((other) => other.id === reason.id) === index
      ));
      const riskyLinks = linkResults.filter((r) => r.risk !== "low");
      if (riskyLinks.length > 0) {
        reasons.push({
          id: "suspicious_links",
          label: t("message.reason.suspiciousLinks.label"),
          detail: t("message.reason.suspiciousLinks.detail", { count: riskyLinks.length }),
          severity: riskyLinks.some((r) => r.risk === "high_risk") ? "high_risk"
            : riskyLinks.some((r) => r.risk === "suspicious") ? "suspicious" : "caution",
        });
      }
    } catch {
      // link analysis errors don't block message analysis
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
      { label: t("message.evidence.textPreview"), value: text.slice(0, 80) + (text.length > 80 ? "…" : "") },
    ],
    createdAt: new Date().toISOString(),
  };
}
