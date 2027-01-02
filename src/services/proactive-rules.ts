import { getCountryProfile, type CountryCode } from "../domain/country";

export interface OfflinePhishingRulePack {
  version: number;
  country: CountryCode;
  urgencyKeywords: string[];
  credentialKeywords: string[];
  paymentKeywords: string[];
  impersonationKeywords: string[];
  suspiciousTlds: string[];
  shorteners: string[];
  trustedDomains: string[];
  brandKeywords: string[];
}

export interface ProactiveEvaluation {
  isHighRisk: boolean;
  score: number;
  matchedRules: string[];
}

const SHARED_URGENCY = [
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
];

const SHARED_CREDENTIALS = [
  "pincode", "wachtwoord", "paswoord", "itsme-code", "itsme code", "beveiligingscode", "verificatiecode",
  "sms-code", "password", "verification code", "mot de passe", "passwort",
];

const SHARED_PAYMENT = [
  "overschrijven", "overboeking", "betalen", "betaal", "boete", "payment", "virement", "überweisen",
];

const SHARED_IMPERSONATION = [
  "nieuw nummer", "telefoon stuk", "hoi mam", "hoi pap", "hallo mama", "koerier",
  "bankhelpdesk", "fraudedienst", "anydesk", "teamviewer", "rustdesk",
  "koppelcode", "8-cijferige code", "kluisrekening", "veilige rekening",
  "cadeaukaart", "gift card", "douanekosten",
];

const ACTION_REQUEST_KEYWORDS = [
  "geef", "stuur", "voer", "vul", "koop", "maak over", "klik", "bevestig", "verifieer",
  "send", "enter", "click", "verify", "buy",
  "envoyez", "cliquez", "saisissez", "achetez",
  "senden", "klicken", "eingeben", "kaufen",
];

const SAFETY_WARNING_REGEXES = [
  /\b(?:deel|geef|stuur)\b.*\b(?:nooit|niet)\b|\b(?:nooit|niet)\b.*\b(?:delen|doorgeven|doorsturen|geven)\b/i,
  /\b(?:never|do\s+not|don't)\b.*\b(?:share|give|send|tell)\b|\b(?:share|give|send)\b.*\b(?:never|nobody|no\s+one)\b/i,
  /\bne\b.*\b(?:partagez|communiquez|donnez|envoyez)\b.*\b(?:jamais|pas)\b|\bjamais\b.*\b(?:partager|communiquer|donner)\b/i,
  /\b(?:teilen|geben|senden)\b.*\b(?:niemals|nie|nicht)\b|\b(?:niemals|nie|nicht)\b.*\b(?:teilen|weitergeben|senden)\b/i,
];

const NO_ACTION_PHRASES = [
  "geen actie nodig", "u hoeft niets te doen", "je hoeft niets te doen",
  "no action needed", "no action required",
  "aucune action requise", "vous n'avez rien à faire",
  "keine aktion erforderlich", "sie müssen nichts tun",
];

const SUSPICIOUS_TLDS = [".xyz", ".top", ".click", ".cfd", ".sbs", ".icu", ".vip", ".buzz", ".zip", ".mov"];
const SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "rb.gy", "cutt.ly", "is.gd", "shorturl.at"];

export function buildOfflineRulePack(country: CountryCode = "BE"): OfflinePhishingRulePack {
  const profile = getCountryProfile(country);
  return {
    version: 1,
    country,
    urgencyKeywords: SHARED_URGENCY,
    credentialKeywords: SHARED_CREDENTIALS,
    paymentKeywords: SHARED_PAYMENT,
    impersonationKeywords: SHARED_IMPERSONATION,
    suspiciousTlds: SUSPICIOUS_TLDS,
    shorteners: SHORTENERS,
    trustedDomains: profile.trustedDomains,
    brandKeywords: profile.brandKeywords,
  };
}

function hasAny(text: string, list: string[]): boolean {
  const lower = text.toLowerCase();
  return list.some((term) => {
    const escaped = term.toLowerCase().trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, "u").test(lower);
  });
}

function isSafetyWarningClause(clause: string): boolean {
  return SAFETY_WARNING_REGEXES.some((regex) => regex.test(clause));
}

// A warning must not mask an extra request in the same sentence, e.g.
// "Deel deze code nooit met iemand, maar stuur hem wel naar mij."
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

/**
 * Pure offline heuristic matching the iOS ILMessageFilterExtension and
 * Android NotificationListenerService scoring rules.
 */
export function evaluateProactiveSnippet(text: string, country: CountryCode = "BE"): ProactiveEvaluation {
  const trimmed = text.trim();
  if (trimmed.length < 8) {
    return { isHighRisk: false, score: 0, matchedRules: [] };
  }
  const pack = buildOfflineRulePack(country);
  const matchedRules: string[] = [];
  let score = 0;
  let hasUntrustedUrl = false;

  const urls = trimmed.match(/https?:\/\/[^\s<>[\]"')]+|www\.[^\s<>[\]"')]+/gi) ?? [];
  for (const raw of urls) {
    const cleaned = raw.replace(/[.,;:!?<>[\]"')]+$/, "");
    const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    try {
      const host = new URL(normalized).hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
      if (pack.trustedDomains.some((td) => host === td || host.endsWith(`.${td}`))) continue;
      hasUntrustedUrl = true;
      if (pack.shorteners.some((s) => host === s || host.endsWith(`.${s}`))) {
        if (!matchedRules.includes("shortener")) {
          matchedRules.push("shortener");
          score += 1;
        }
      }
      if (pack.suspiciousTlds.some((tld) => host.endsWith(tld))) {
        if (!matchedRules.includes("suspicious_tld")) {
          matchedRules.push("suspicious_tld");
          score += 2;
        }
      }
    } catch {
      // ignore malformed URL fragments
    }
  }

  const hasImpersonation = hasAny(trimmed, pack.impersonationKeywords);
  const clauses = trimmed.split(/[.!?\n;]+/);
  const hasSafetyWarning = clauses.some((clause) => isSafetyWarningClause(clause));
  const hasNoAction = hasAny(trimmed, NO_ACTION_PHRASES);
  const nonWarningText = stripSafetyWarningClauses(trimmed);
  const hasActionRequest =
    hasAny(nonWarningText, ACTION_REQUEST_KEYWORDS) ||
    hasAny(nonWarningText, ["deel", "share", "partagez", "teilen"]);

  if ((hasSafetyWarning || hasNoAction) && !hasUntrustedUrl && !hasImpersonation && !hasActionRequest) {
    return { isHighRisk: false, score: 0, matchedRules: [] };
  }

  const hasUrgency = hasAny(trimmed, pack.urgencyKeywords);
  const hasCredentials = hasAny(trimmed, pack.credentialKeywords);
  const hasPayment = hasAny(trimmed, pack.paymentKeywords);

  if (hasUrgency) {
    matchedRules.push("urgency");
    score += 1;
  }
  if (hasImpersonation) {
    matchedRules.push("impersonation");
    score += hasUrgency || hasPayment || hasCredentials || hasUntrustedUrl ? 3 : 2;
  }
  if (hasCredentials) {
    matchedRules.push("credentials");
    score += hasActionRequest || hasUntrustedUrl || hasImpersonation ? 2 : 1;
  }
  if (hasPayment) {
    matchedRules.push("payment");
    score += hasActionRequest || hasUntrustedUrl || hasImpersonation ? 2 : 1;
  }

  return {
    isHighRisk: score >= 3,
    score,
    matchedRules,
  };
}
