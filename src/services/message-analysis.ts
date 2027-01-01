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
  "kaartgegevens", "itsme", "beveiligingscode", "verificatiecode",
  "sms-code", "toegangscode", "password", "verification code", "card details",
  "mot de passe", "code de vérification", "code pin", "coordonnées bancaires",
  "passwort", "bestätigungscode", "kartendaten",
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
  const requested = containsAny(text, REQUEST_KEYWORDS) || containsAny(text, URGENCY_KEYWORDS);
  const hasLinks = input.extractedLinks.some((l) => !l.validationError);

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

  if (containsAny(text, WHATSAPP_IMPERSONATION_KEYWORDS)) {
    const isLinkingCode = containsAny(text, ["koppelcode", "8-cijferige code", "apparaat koppelen", "ghost pairing", "appareil associé"]);
    const escalated = isLinkingCode || requested || hasLinks || containsAny(text, PAYMENT_KEYWORDS) || containsAny(text, CREDENTIAL_KEYWORDS);
    reasons.push({
      id: "whatsapp_takeover_or_impersonation",
      label: t("message.reason.whatsappImpersonation.label"),
      detail: t("message.reason.whatsappImpersonation.detail"),
      severity: escalated ? "high_risk" : "suspicious",
    });
  }

  if (containsAny(text, BANK_HELPDESK_COURIER_KEYWORDS)) {
    reasons.push({
      id: "bank_helpdesk_or_courier",
      label: t("message.reason.bankHelpdesk.label"),
      detail: t("message.reason.bankHelpdesk.detail"),
      severity: "high_risk",
    });
  }

  if (containsAny(text, REMOTE_ACCESS_KEYWORDS)) {
    reasons.push({
      id: "remote_access_scam",
      label: t("message.reason.remoteAccess.label"),
      detail: t("message.reason.remoteAccess.detail"),
      severity: "high_risk",
    });
  }

  if (containsAny(text, PARCEL_FINE_KEYWORDS)) {
    reasons.push({
      id: "parcel_or_fine_scam",
      label: t("message.reason.parcelOrFine.label"),
      detail: t("message.reason.parcelOrFine.detail"),
      severity: "suspicious",
    });
  }

  if (containsAny(text, VISHING_OR_MULE_HIGH_KEYWORDS)) {
    reasons.push({
      id: "vishing_or_money_mule",
      label: t("message.reason.vishingMule.label"),
      detail: t("message.reason.vishingMule.detail"),
      severity: "high_risk",
    });
  } else if (containsAny(text, VISHING_OR_CONTEST_KEYWORDS)) {
    reasons.push({
      id: "vishing_or_money_mule",
      label: t("message.reason.vishingMule.label"),
      detail: t("message.reason.vishingMule.detail"),
      severity: "suspicious",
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

  const extractedPhones = input.extractedPhones ?? extractPhoneNumbers(text);
  if (extractedPhones.length > 0) {
    try {
      const riskyPhoneReasons: ScanReason[] = [];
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
      for (const reason of riskyPhoneReasons) {
        if (!reasons.some((existing) => existing.id === reason.id)) {
          reasons.push(reason);
        }
      }
    } catch {
      // phone analysis errors don't block message analysis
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
