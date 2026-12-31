import type { LinkScanInput, ScanReason, ScanResult } from "../domain/scan";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { getCountryProfile } from "../domain/country";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";

const GENERIC_BRAND_KEYWORDS = ["bank", "visa", "mastercard", "paypal"];
const SUSPICIOUS_TERMS = [
  "verify", "secure", "update", "wallet", "gift", "reward", "login", "account", "unlock",
  "bevestig", "verifieer", "heractiveer", "deblokkeer", "betaling", "terugbetaling", "pakket", "levering", "boete",
  "verifier", "securite", "remboursement", "colis", "facture",
  "bestaetigen", "entsperren", "zahlung",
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

function hasBrandKeyword(hostname: string, config: AppConfig) {
  const countryKeywords = getCountryProfile(config.country).brandKeywords;
  const hostVariants = [
    hostname,
    normalizeLeetspeak(hostname, "i"),
    normalizeLeetspeak(hostname, "l"),
  ];
  return hostVariants.some((variant) => {
    const tokens = variant.split(/[.-]+/).filter(Boolean);
    return [...countryKeywords, ...GENERIC_BRAND_KEYWORDS].some((keyword) => {
      const kw = keyword.toLowerCase().trim();
      if (kw.includes(" ")) {
        return variant.includes(kw.replace(/\s+/g, "-")) || variant.includes(kw.replace(/\s+/g, ""));
      }
      if (kw.length <= 4) {
        return tokens.includes(kw);
      }
      return tokens.includes(kw) || variant.includes(kw);
    });
  });
}

function hasSuspiciousTerm(value: string) {
  return SUSPICIOUS_TERMS.some((term) => value.includes(term));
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

  if (hasSuspiciousTerm(host) || (!trustedDomain && hasSuspiciousTerm(pathAndQuery))) {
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
