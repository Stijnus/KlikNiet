import type { LinkScanInput, ScanReason, ScanResult } from "../domain/scan";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { getCountryProfile } from "../domain/country";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";

const GENERIC_BRAND_KEYWORDS = ["bank", "visa", "mastercard", "paypal"];
const CROSS_BENELUX_BRAND_KEYWORDS = [
  "belfius", "kbc", "ing", "argenta", "beobank", "itsme", "bancontact",
  "bpost", "payconiq", "digid", "belastingdienst", "postnl", "rabobank",
  "abnamro", "marktplaats", "tikkie", "luxtrust", "spuerkeess", "myguichet",
  "dhl", "dpd", "bol", "vinted", "2dehands",
];
const EXACT_TOKEN_ONLY_KEYWORDS = new Set(["bank", "post"]);
const SHORT_BRAND_PREFIXES = [
  "my", "mijn", "mon", "mein", "login", "secure", "portal", "online",
  "client", "klant", "mobile", "mobiel", "auth", "service", "info", "app", "web",
];
const SHORT_BRAND_SUFFIXES = [
  "online", "bank", "banking", "pay", "payment", "app", "mobile", "mobiel", "touch",
  "live", "direct", "net", "web", "portal", "login", "signin", "auth", "secure",
  "security", "beveiliging", "veilig", "verify", "verificatie", "bevestig", "check",
  "controle", "update", "account", "card", "kaart", "pass", "code", "id", "client",
  "clients", "klant", "klanten", "service", "support", "help", "helpdesk", "info",
  "alert", "parcel", "pakket", "pakketten", "delivery", "levering", "express", "post",
  "track", "tracking", "colis", "livraison", "be", "nl", "lu", "eu", "com", "group",
  "fortis", "paribas", "amro", "belgie", "belgium", "nederland", "lux", "shop", "store",
  "order", "orders", "factuur", "invoice", "refund", "terugbetaling", "boete", "fine",
  "wallet", "plus", "pro", "business", "zakelijk", "prive", "private",
];
const MULTI_PART_PUBLIC_SUFFIXES = [
  "co.uk", "org.uk", "net.uk", "com.au", "co.za", "co.jp", "com.br", "com.be",
];
const HIGH_LURE_TERMS = [
  "verify", "verifieer", "verifier", "bevestig", "bestaetigen",
  "heractiveer", "deblokkeer", "unlock", "entsperren",
  "terugbetaling", "remboursement", "boete", "reward", "gift", "securite",
];
const AUTH_CONTEXT_TERMS = [
  "login", "account", "secure", "update", "wallet",
  "betaling", "pakket", "levering", "colis", "facture", "zahlung",
];
export const SHORTENER_HOSTS = [
  "bit.ly", "tinyurl.com", "t.co", "shorturl.at", "tiny.cc", "cutt.ly",
  "qrco.de", "me-qr.com", "qr.io", "linktr.ee", "rebrand.ly", "rb.gy", "is.gd", "s.id", "t.ly", "ow.ly",
];
const ABUSED_HOSTING_SUFFIXES = [
  "pages.dev", "workers.dev", "vercel.app", "netlify.app", "web.app",
  "firebaseapp.com", "github.io", "sites.google.com", "notion.site", "canva.site", "typeform.com",
];
const SUSPICIOUS_TLDS = [
  ".click", ".top", ".xyz", ".ru", ".zip",
  ".cfd", ".sbs", ".shop", ".online", ".site", ".icu", ".vip", ".buzz", ".cc", ".mov",
];
const MAX_LINK_LENGTH = 2048;

function normalizeHostname(hostname: string) {
  return hostname.toLowerCase().replace(/\.$/, "");
}

function normalizeLeetspeak(value: string, oneAs: "i" | "l" = "i"): string {
  return value
    .replace(/0/g, "o")
    .replace(/1/g, oneAs)
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s");
}

export function isShortenerHost(hostname: string): boolean {
  const host = normalizeHostname(hostname);
  return SHORTENER_HOSTS.some((item) => host === item || host.endsWith(`.${item}`));
}

function isAbusedHosting(hostname: string, pathname: string): boolean {
  if (hostname === "docs.google.com" && pathname.toLowerCase().startsWith("/forms/")) {
    return true;
  }
  return ABUSED_HOSTING_SUFFIXES.some((suffix) => hostname === suffix || hostname.endsWith(`.${suffix}`));
}

function isTrustedDomain(hostname: string, trustedDomains: string[]) {
  return trustedDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

function stripTld(hostname: string): string {
  const parts = hostname.split(".").filter(Boolean);
  if (parts.length <= 1) return hostname;
  for (const suffix of MULTI_PART_PUBLIC_SUFFIXES) {
    if (hostname.endsWith(`.${suffix}`)) {
      const suffixParts = suffix.split(".").length;
      if (parts.length > suffixParts) {
        return parts.slice(0, -suffixParts).join(".");
      }
    }
  }
  return parts.slice(0, -1).join(".");
}

function matchesShortBrandToken(token: string, kw: string): boolean {
  if (token === kw) return true;
  if (EXACT_TOKEN_ONLY_KEYWORDS.has(kw)) return false;

  if (token.startsWith(kw)) {
    const rest = token.slice(kw.length);
    if (SHORT_BRAND_SUFFIXES.includes(rest)) return true;
  }
  if (token.endsWith(kw)) {
    const rest = token.slice(0, token.length - kw.length);
    if (SHORT_BRAND_PREFIXES.includes(rest)) return true;
  }
  for (const prefix of SHORT_BRAND_PREFIXES) {
    if (!token.startsWith(prefix)) continue;
    const afterPrefix = token.slice(prefix.length);
    if (afterPrefix === kw) return true;
    if (afterPrefix.startsWith(kw)) {
      const rest = afterPrefix.slice(kw.length);
      if (SHORT_BRAND_SUFFIXES.includes(rest)) return true;
    }
  }
  return false;
}

function tokenize(value: string): string[] {
  return value.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

function hasAnyToken(value: string, terms: string[]): boolean {
  const tokens = tokenize(value);
  return terms.some((term) => tokens.includes(term));
}

function hasCompoundAuthContextInHost(hostWithoutTld: string): boolean {
  const labels = hostWithoutTld.split(".").filter(Boolean);
  return labels.some((label) => {
    const parts = label.split("-").filter(Boolean);
    return parts.length >= 2 && AUTH_CONTEXT_TERMS.some((term) => parts.includes(term));
  });
}

function hasBrandKeyword(hostname: string, config: AppConfig) {
  const countryKeywords = getCountryProfile(config.country).brandKeywords;
  const keywords = [...new Set([...countryKeywords, ...CROSS_BENELUX_BRAND_KEYWORDS, ...GENERIC_BRAND_KEYWORDS])];
  const hostVariants = [
    hostname,
    normalizeLeetspeak(hostname, "i"),
    normalizeLeetspeak(hostname, "l"),
  ];
  return hostVariants.some((variant) => {
    const hostWithoutTld = stripTld(variant);
    const tokens = hostWithoutTld.split(/[.-]+/).filter(Boolean);
    return keywords.some((keyword) => {
      const kw = keyword.toLowerCase().trim();
      if (!kw) return false;
      if (kw.includes(" ")) {
        return hostWithoutTld.includes(kw.replace(/\s+/g, "-")) || hostWithoutTld.includes(kw.replace(/\s+/g, ""));
      }
      if (kw.includes(".")) {
        return variant === kw || variant.startsWith(`${kw}.`) || variant.includes(`.${kw}.`) || variant.endsWith(`.${kw}`);
      }
      if (kw.length <= 4) {
        return tokens.some((token) => matchesShortBrandToken(token, kw));
      }
      return tokens.includes(kw) || hostWithoutTld.includes(kw);
    });
  });
}

function hasSuspiciousTld(hostname: string) {
  return SUSPICIOUS_TLDS.some((tld) => hostname.endsWith(tld));
}

function isIpHost(hostname: string) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
}

export function prepareLinkInput(raw: string): LinkScanInput {
  const trimmed = raw.trim();

  if (!trimmed) {
    return {
      raw,
      normalized: "",
      hostname: "",
      protocol: "",
      hadImplicitProtocol: false,
      validationError: t("link.validate.empty"),
    };
  }

  if (trimmed.length > MAX_LINK_LENGTH) {
    return {
      raw,
      normalized: "",
      hostname: "",
      protocol: "",
      hadImplicitProtocol: false,
      validationError: t("link.validate.tooLong"),
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      raw,
      normalized: "",
      hostname: "",
      protocol: "",
      hadImplicitProtocol: false,
      validationError: t("link.validate.spaces"),
    };
  }

  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Unsupported protocol");
    const hostname = normalizeHostname(parsed.hostname);

    if (!hostname || !hostname.includes(".")) {
      return {
        raw,
        normalized: "",
        hostname: "",
        protocol: "",
        hadImplicitProtocol: !hasScheme,
        validationError: t("link.validate.noDomain"),
      };
    }

    return {
      raw,
      normalized: parsed.toString(),
      hostname,
      protocol: parsed.protocol.replace(":", "").toLowerCase(),
      hadImplicitProtocol: !hasScheme,
      validationError: null,
    };
  } catch {
    return {
      raw,
      normalized: "",
      hostname: "",
      protocol: "",
      hadImplicitProtocol: !hasScheme,
      validationError: t("link.validate.malformed"),
    };
  }
}

export function analyzeLink(input: LinkScanInput, config: AppConfig = defaultConfig): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  const parsed = new URL(input.normalized);
  const host = input.hostname;
  const trustedDomain = isTrustedDomain(host, config.trustedDomains);
  const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();
  const reasons: ScanReason[] = [];
  const evidence = [
    { label: t("link.evidence.domain"), value: host },
    { label: t("link.evidence.protocol"), value: input.protocol.toUpperCase(), highlighted: input.protocol !== "https" },
    { label: t("link.evidence.pathQuery"), value: `${parsed.pathname}${parsed.search}` || "/" },
  ];

  if (input.protocol === "http") {
    reasons.push({
      id: "http",
      label: t("link.reason.http.label"),
      detail: t("link.reason.http.detail"),
      severity: "caution",
    });
  }

  if (isShortenerHost(host)) {
    reasons.push({
      id: "shortener",
      label: t("link.reason.shortener.label"),
      detail: t("link.reason.shortener.detail"),
      severity: "suspicious",
    });
  }

  if (isAbusedHosting(host, parsed.pathname)) {
    reasons.push({
      id: "abused-hosting",
      label: t("link.reason.abusedHosting.label"),
      detail: t("link.reason.abusedHosting.detail"),
      severity: "caution",
    });
  }

  if (hasSuspiciousTld(host) || isIpHost(host) || host.split(".").some((label) => label.startsWith("xn--"))) {
    reasons.push({
      id: "host-shape",
      label: t("link.reason.hostShape.label"),
      detail: t("link.reason.hostShape.detail"),
      severity: "suspicious",
    });
  }

  if (parsed.username || parsed.password) {
    reasons.push({
      id: "at-sign",
      label: t("link.reason.atSign.label"),
      detail: t("link.reason.atSign.detail"),
      severity: "high_risk",
    });
  }

  if (host.split(".").length > 4) {
    reasons.push({
      id: "subdomains",
      label: t("link.reason.subdomains.label"),
      detail: t("link.reason.subdomains.detail"),
      severity: "caution",
    });
  }

  if (hasBrandKeyword(host, config) && !trustedDomain) {
    reasons.push({
      id: "brand-impersonation",
      label: t("link.reason.brandImpersonation.label"),
      detail: t("link.reason.brandImpersonation.detail"),
      severity: "high_risk",
    });
  }

  const hostWithoutTld = stripTld(host);
  const hasRiskyHostSignal = reasons.some((reason) =>
    ["brand-impersonation", "abused-hosting", "host-shape", "shortener", "http", "at-sign"].includes(reason.id)
  );
  const hostHasHighLure = hasAnyToken(hostWithoutTld, HIGH_LURE_TERMS);
  const hostHasAuthContext = hasAnyToken(hostWithoutTld, AUTH_CONTEXT_TERMS);
  const pathHasHighLure = hasAnyToken(pathAndQuery, HIGH_LURE_TERMS);

  if (
    !trustedDomain &&
    (
      hostHasHighLure ||
      hasCompoundAuthContextInHost(hostWithoutTld) ||
      (hasRiskyHostSignal && (hostHasAuthContext || pathHasHighLure))
    )
  ) {
    reasons.push({
      id: "manipulative-terms",
      label: t("link.reason.manipulativeTerms.label"),
      detail: t("link.reason.manipulativeTerms.detail"),
      severity: "suspicious",
    });
  }

  if (parsed.search.length > 90 || parsed.searchParams.size >= 4 || parsed.pathname.length > 40) {
    reasons.push({
      id: "long-query",
      label: t("link.reason.longQuery.label"),
      detail: t("link.reason.longQuery.detail"),
      severity: "caution",
    });
  }

  if (input.hadImplicitProtocol) {
    reasons.push({
      id: "implicit-protocol",
      label: t("link.reason.implicitProtocol.label"),
      detail: t("link.reason.implicitProtocol.detail"),
      severity: "caution",
    });
  }

  if (reasons.length === 0 && trustedDomain && input.protocol === "https") {
    reasons.push({
      id: "trusted-domain",
      label: t("link.reason.trustedDomain.label"),
      detail: t("link.reason.trustedDomain.detail"),
      severity: "low",
    });
  }

  if (reasons.length === 0) {
    reasons.push({
      id: "neutral-link",
      label: t("link.reason.neutralLink.label"),
      detail: t("link.reason.neutralLink.detail"),
      severity: "low",
    });
  }

  const risk = deriveRiskFromReasons(reasons, "low");

  return {
    kind: "link",
    risk,
    headline:
      risk === "high_risk" ? t("link.headline.high_risk")
      : risk === "suspicious" ? t("link.headline.suspicious")
      : risk === "caution" ? t("link.headline.caution")
      : t("link.headline.low"),
    summary:
      risk === "low" ? t("link.summary.low") : t("link.summary.nonLow"),
    reasons,
    recommendedActions: buildRecommendedActions(risk, "link"),
    evidence,
    createdAt: new Date().toISOString(),
  };
}
