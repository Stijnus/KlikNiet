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
  "dringend", "onmiddellijk", "geblokkeerd", "laatste kans", "verlopen",
  "urgent", "immediately", "blocked", "expires", "immédiatement", "bloqué", "sofort", "gesperrt",
];

const SHARED_CREDENTIALS = [
  "pincode", "wachtwoord", "paswoord", "itsme", "beveiligingscode", "verificatiecode",
  "sms-code", "koppelcode", "8-cijferige code", "password", "verification code", "mot de passe", "passwort",
];

const SHARED_PAYMENT = [
  "overschrijven", "overboeking", "betalen", "betaal", "cadeaukaart", "gift card",
  "boete", "douanekosten", "kluisrekening", "veilige rekening", "payment", "virement", "überweisen",
];

const SHARED_IMPERSONATION = [
  "nieuw nummer", "telefoon stuk", "hoi mam", "hoi pap", "hallo mama", "koerier",
  "bankhelpdesk", "fraudedienst", "anydesk", "teamviewer", "rustdesk",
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

function hasAny(lower: string, list: string[]): boolean {
  return list.some((term) => lower.includes(term.toLowerCase()));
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
  const lower = trimmed.toLowerCase();
  const pack = buildOfflineRulePack(country);
  const matchedRules: string[] = [];
  let score = 0;

  if (hasAny(lower, pack.urgencyKeywords)) {
    matchedRules.push("urgency");
    score += 1;
  }
  if (hasAny(lower, pack.credentialKeywords)) {
    matchedRules.push("credentials");
    score += 2;
  }
  if (hasAny(lower, pack.paymentKeywords)) {
    matchedRules.push("payment");
    score += 2;
  }
  if (hasAny(lower, pack.impersonationKeywords)) {
    matchedRules.push("impersonation");
    score += 2;
  }

  const urls = trimmed.match(/https?:\/\/[^\s<>[\]"')]+|www\.[^\s<>[\]"')]+/gi) ?? [];
  for (const raw of urls) {
    const cleaned = raw.replace(/[.,;:!?<>[\]"')]+$/, "");
    const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    try {
      const host = new URL(normalized).hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
      if (pack.trustedDomains.some((td) => host === td || host.endsWith(`.${td}`))) continue;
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

  return {
    isHighRisk: score >= 3,
    score,
    matchedRules,
  };
}
