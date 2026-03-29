import type { LinkScanInput, ScanReason, ScanResult } from "../domain/scan";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";

const BRAND_KEYWORDS = ["belfius", "kbc", "ing", "itsme", "bancontact", "bank", "visa", "mastercard"];
const SUSPICIOUS_TERMS = ["verify", "secure", "update", "wallet", "gift", "reward", "login", "account", "unlock"];
const SHORTENER_HOSTS = ["bit.ly", "tinyurl.com", "t.co", "shorturl.at", "tiny.cc", "cutt.ly"];
const SUSPICIOUS_TLDS = [".click", ".top", ".xyz", ".ru", ".zip"];

function normalizeHostname(hostname: string) {
  return hostname.toLowerCase().replace(/\.$/, "");
}

function isTrustedDomain(hostname: string, trustedDomains: string[]) {
  return trustedDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

function hasBrandKeyword(hostname: string) {
  return BRAND_KEYWORDS.some((keyword) => hostname.includes(keyword));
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
      validationError: "Plak eerst een link om te controleren.",
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      raw,
      normalized: "",
      hostname: "",
      protocol: "",
      hadImplicitProtocol: false,
      validationError: "Deze link bevat spaties en lijkt daardoor onvolledig of onjuist.",
    };
  }

  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    const hostname = normalizeHostname(parsed.hostname);

    if (!hostname || !hostname.includes(".")) {
      return {
        raw,
        normalized: "",
        hostname: "",
        protocol: "",
        hadImplicitProtocol: !hasScheme,
        validationError: "We herkennen geen volledig domein in deze link.",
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
      validationError: "Deze link kon niet veilig worden gelezen. Controleer of de URL volledig is.",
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
  const rawLower = input.raw.toLowerCase();
  const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();
  const reasons: ScanReason[] = [];
  const evidence = [
    { label: "Domein", value: host },
    { label: "Protocol", value: input.protocol.toUpperCase(), highlighted: input.protocol !== "https" },
    { label: "Pad + query", value: `${parsed.pathname}${parsed.search}` || "/" },
  ];

  if (input.protocol === "http") {
    reasons.push({
      id: "http",
      label: "Geen beveiligde verbinding",
      detail: "De link gebruikt geen HTTPS. Dat is ongebruikelijk voor een betrouwbare login- of betaalpagina.",
      severity: "caution",
    });
  }

  if (SHORTENER_HOSTS.some((item) => host === item || host.endsWith(`.${item}`))) {
    reasons.push({
      id: "shortener",
      label: "Verkorte link",
      detail: "Verkorte links verbergen het echte doel en worden vaak misbruikt in phishingcampagnes.",
      severity: "suspicious",
    });
  }

  if (hasSuspiciousTld(host) || isIpHost(host) || host.startsWith("xn--")) {
    reasons.push({
      id: "host-shape",
      label: "Ongebruikelijk domein",
      detail: "De domeinvorm wijkt af van wat je verwacht bij een officiële organisatie.",
      severity: "suspicious",
    });
  }

  if (parsed.username || parsed.password || rawLower.includes("@")) {
    reasons.push({
      id: "at-sign",
      label: "Misleidende login-structuur",
      detail: "Deze link gebruikt een vorm die het echte doel kan verbergen voor de gebruiker.",
      severity: "high_risk",
    });
  }

  if (host.split(".").length > 4) {
    reasons.push({
      id: "subdomains",
      label: "Veel subdomeinen",
      detail: "Een lange keten van subdomeinen komt vaak voor bij imitatie- of omleidingslinks.",
      severity: "caution",
    });
  }

  if (hasBrandKeyword(host) && !trustedDomain) {
    reasons.push({
      id: "brand-impersonation",
      label: "Merknaam in verdacht domein",
      detail: "De link verwijst naar een merk of banknaam, maar niet via het verwachte officiële domein.",
      severity: "high_risk",
    });
  }

  if (hasSuspiciousTerm(host) || (!trustedDomain && hasSuspiciousTerm(pathAndQuery))) {
    reasons.push({
      id: "manipulative-terms",
      label: "Druk- of verificatietaal in de link",
      detail: "Woorden zoals verify, secure of update worden vaak gebruikt om vertrouwen of urgentie te forceren.",
      severity: "suspicious",
    });
  }

  if (parsed.search.length > 90 || parsed.searchParams.size >= 4 || parsed.pathname.length > 40) {
    reasons.push({
      id: "long-query",
      label: "Onnodig complexe link",
      detail: "Een lange query of ongewone padstructuur kan wijzen op tracking, omleiding of imitatie.",
      severity: "caution",
    });
  }

  if (input.hadImplicitProtocol) {
    reasons.push({
      id: "implicit-protocol",
      label: "Link was onvolledig geplakt",
      detail: "Er stond geen protocol bij de invoer. Controleer extra zorgvuldig of de bron en het domein kloppen.",
      severity: "caution",
    });
  }

  if (reasons.length === 0 && trustedDomain && input.protocol === "https") {
    reasons.push({
      id: "trusted-domain",
      label: "Officieel ogend domein",
      detail: "De link gebruikt HTTPS en het domein past bij een bekende Belgische organisatie of bank.",
      severity: "low",
    });
  }

  if (reasons.length === 0) {
    reasons.push({
      id: "neutral-link",
      label: "Beperkte technische signalen",
      detail: "De link valt niet direct op als phishing, maar controleer nog steeds afzender en context.",
      severity: "low",
    });
  }

  const risk = deriveRiskFromReasons(reasons, "low");

  return {
    kind: "link",
    risk,
    headline:
      risk === "high_risk"
        ? "Deze link lijkt sterk op phishing."
        : risk === "suspicious"
          ? "Deze link verdient extra wantrouwen."
          : risk === "caution"
            ? "Controleer deze link zorgvuldig."
            : "We zien weinig directe alarmsignalen in de link.",
    summary:
      risk === "low"
        ? "De URL oogt technisch rustig, maar verifieer nog steeds via een officieel kanaal."
        : "De structuur van deze URL bevat signalen die vaak samengaan met misleiding of omleiding.",
    reasons,
    recommendedActions: buildRecommendedActions(risk, "link"),
    evidence,
    createdAt: new Date().toISOString(),
  };
}
