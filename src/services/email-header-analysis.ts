import type { ScanReason, EvidenceItem, EmailHeaderScanInput, ScanResult } from "../domain/scan";
import type { AppConfig, AppFeatureFlags } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { getAllBrandKeywords, getAllTrustedDomains } from "../domain/country";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { analyzeMessage, prepareMessageInput } from "./message-analysis";
import {
  buildIpReputationEvidence,
  buildIpReputationReasons,
  type IpReputationResponse,
} from "./ip-reputation";
import { t } from "../i18n/index";

export interface EmailHeaderAnalysis {
  spf: "pass" | "fail" | "softfail" | "neutral" | "none" | null;
  dkim: "pass" | "fail" | "none" | null;
  dmarc: "pass" | "fail" | "none" | null;
  fromDomain: string | null;
  fromDisplayName?: string | null;
  replyToDomain: string | null;
  returnPathDomain: string | null;
  receivedCountries: string[];
  receivedIps?: string[];
  xMailer: string | null;
  error: string | null;
}

const HIGH_RISK_RELAY_COUNTRIES = ["RU", "CN", "NG", "PK", "KP", "BY", "IR"];
const BULK_MAILER_PATTERNS = ["phpmailer", "sendgrid", "mailchimp", "bulkmailer", "massmailer", "smtp2go"];
const MULTI_PART_TLDS = ["co.uk", "org.uk", "net.uk", "com.au", "co.za", "co.jp", "com.br"];
const FREEMAIL_DOMAINS = [
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com",
  "yahoo.com", "yahoo.fr", "yahoo.de", "icloud.com", "me.com", "proton.me", "protonmail.com",
  "gmx.com", "gmx.de", "gmx.net", "web.de", "mail.ru", "yandex.com", "yandex.ru",
  "aol.com", "tutanota.com", "tuta.io", "zoho.com",
];
const SUSPICIOUS_EMAIL_TLDS = [
  ".click", ".top", ".xyz", ".ru", ".zip",
  ".cfd", ".sbs", ".shop", ".online", ".site", ".icu", ".vip", ".buzz", ".cc", ".mov",
];
const KNOWN_ESP_DOMAINS = [
  "sendgrid.net", "mcsv.net", "mcdlv.net", "rsgsv.net", "mailchimp.com", "amazonses.com",
  "mailgun.org", "mailgun.net", "mailjet.com", "brevo.com", "sendinblue.com", "hubspotemail.net",
  "postmarkapp.com", "sparkpostmail.com", "klaviyomail.com", "cmail19.com", "cmail20.com",
  "createsend.com", "exacttarget.com", "salesforce.com", "zendesk.com", "freshdesk.com",
  "intercom-mail.com", "constantcontact.com", "campaignmonitor.com",
];

function isDomainInList(domain: string, list: string[]): boolean {
  const normalized = domain.toLowerCase().replace(/\.$/, "");
  return list.some((entry) => normalized === entry || normalized.endsWith(`.${entry}`));
}

function isTrustedBrandDomain(domain: string): boolean {
  return isDomainInList(domain, getAllTrustedDomains());
}

function hasBrandTokenInDomain(domain: string): boolean {
  const normalized = domain.toLowerCase().replace(/\.$/, "");
  if (isTrustedBrandDomain(normalized)) return false;
  const labels = normalized.split(".").slice(0, -1).join(".");
  const tokens = labels.split(/[.-]+/).filter(Boolean);
  for (const keyword of getAllBrandKeywords()) {
    const kw = keyword.toLowerCase().trim();
    if (kw.length < 3 || kw === "bank" || kw === "post") continue;
    if (kw.includes(" ")) {
      if (labels.includes(kw.replace(/\s+/g, "-")) || labels.includes(kw.replace(/\s+/g, ""))) {
        return true;
      }
      continue;
    }
    if (kw.length <= 4) {
      if (tokens.includes(kw)) return true;
    } else if (tokens.includes(kw) || labels.includes(kw)) {
      return true;
    }
  }
  return false;
}

function rootDomain(domain: string): string {
  const normalized = domain.toLowerCase().replace(/\.$/, "");
  const parts = normalized.split(".");
  if (parts.length <= 2) return normalized;
  for (const tld of MULTI_PART_TLDS) {
    if (normalized.endsWith(`.${tld}`)) {
      return parts.slice(-(tld.split(".").length + 1)).join(".");
    }
  }
  return parts.slice(-2).join(".");
}

function domainsAligned(a: string, b: string): boolean {
  return rootDomain(a) === rootDomain(b);
}

function isDisplayNameSpoof(displayName: string, fromDomain: string): boolean {
  const nameLower = displayName.toLowerCase();
  const domainLower = fromDomain.toLowerCase();
  const trustedDomains = getAllTrustedDomains();

  if (trustedDomains.some((td) => domainLower === td || domainLower.endsWith(`.${td}`))) {
    return false;
  }

  for (const keyword of getAllBrandKeywords()) {
    const kw = keyword.toLowerCase().trim();
    if (kw.length < 3 || kw === "bank" || kw === "post") continue;
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matchedInName = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, "u").test(nameLower);
    if (matchedInName) return true;
  }

  return false;
}

export function buildEmailHeaderReasons(response: EmailHeaderAnalysis): ScanReason[] {
  if (response.error) {
    throw new Error(t("emailHeader.error.unavailable"));
  }

  const reasons: ScanReason[] = [];

  if (response.dmarc === "fail") {
    reasons.push({
      id: "email-dmarc-fail",
      label: t("emailHeader.reason.dmarcFail.label"),
      detail: t("emailHeader.reason.dmarcFail.detail"),
      severity: "high_risk",
    });
  }

  if (response.fromDisplayName && response.fromDomain && isDisplayNameSpoof(response.fromDisplayName, response.fromDomain)) {
    reasons.push({
      id: "email-displayname-spoof",
      label: t("emailHeader.reason.displayNameSpoof.label"),
      detail: t("emailHeader.reason.displayNameSpoof.detail", {
        displayName: response.fromDisplayName,
        fromDomain: response.fromDomain,
      }),
      severity: "high_risk",
    });
  }

  const noAuth = [response.spf, response.dkim, response.dmarc].every(
    (value) => value === null || value === "none",
  );
  const hasAuthFail =
    response.dmarc === "fail" || response.spf === "fail" || response.dkim === "fail";

  if (response.replyToDomain && response.fromDomain && !domainsAligned(response.replyToDomain, response.fromDomain)) {
    const replyToLower = response.replyToDomain.toLowerCase().replace(/\.$/, "");
    const replyToHighRisk =
      isDomainInList(replyToLower, FREEMAIL_DOMAINS) ||
      SUSPICIOUS_EMAIL_TLDS.some((tld) => replyToLower.endsWith(tld)) ||
      (isTrustedBrandDomain(response.fromDomain) && !isTrustedBrandDomain(replyToLower)) ||
      hasBrandTokenInDomain(replyToLower) ||
      hasAuthFail ||
      noAuth;
    reasons.push({
      id: "email-replyto-mismatch",
      label: t("emailHeader.reason.replyToMismatch.label"),
      detail: t("emailHeader.reason.replyToMismatch.detail", {
        fromDomain: response.fromDomain,
        replyToDomain: response.replyToDomain,
      }),
      severity: replyToHighRisk ? "high_risk" : "caution",
    });
  }

  if (response.spf === "fail") {
    reasons.push({
      id: "email-spf-fail",
      label: t("emailHeader.reason.spfFail.label.fail"),
      detail: t("emailHeader.reason.spfFail.detail.fail"),
      severity: "suspicious",
    });
  }

  if (response.dkim === "fail") {
    reasons.push({
      id: "email-dkim-fail",
      label: t("emailHeader.reason.dkimFail.label"),
      detail: t("emailHeader.reason.dkimFail.detail"),
      severity: "suspicious",
    });
  }

  if (response.returnPathDomain && response.fromDomain && !domainsAligned(response.returnPathDomain, response.fromDomain)) {
    const isAuthenticatedEsp =
      response.dmarc === "pass" &&
      response.dkim === "pass" &&
      isDomainInList(response.returnPathDomain, KNOWN_ESP_DOMAINS);
    if (!isAuthenticatedEsp) {
      reasons.push({
        id: "email-returnpath-mismatch",
        label: t("emailHeader.reason.returnPathMismatch.label"),
        detail: t("emailHeader.reason.returnPathMismatch.detail", {
          fromDomain: response.fromDomain,
          returnPathDomain: response.returnPathDomain,
        }),
        severity: "suspicious",
      });
    }
  }

  if (response.spf === "softfail") {
    reasons.push({
      id: "email-spf-fail",
      label: t("emailHeader.reason.spfFail.label.softfail"),
      detail: t("emailHeader.reason.spfFail.detail.softfail"),
      severity: "caution",
    });
  }

  const suspiciousCountry = response.receivedCountries.find((c) =>
    HIGH_RISK_RELAY_COUNTRIES.includes(c)
  );
  if (suspiciousCountry) {
    reasons.push({
      id: "email-suspicious-relay",
      label: t("emailHeader.reason.suspiciousRelay.label"),
      detail: t("emailHeader.reason.suspiciousRelay.detail", { country: suspiciousCountry }),
      severity: "caution",
    });
  }

  if (response.xMailer) {
    const mailerLower = response.xMailer.toLowerCase();
    const isBulk = BULK_MAILER_PATTERNS.some((pattern) => mailerLower.includes(pattern));
    if (isBulk) {
      reasons.push({
        id: "email-bulk-mailer",
        label: t("emailHeader.reason.bulkMailer.label"),
        detail: t("emailHeader.reason.bulkMailer.detail", { xMailer: response.xMailer }),
        severity: "caution",
      });
    }
  }

  if (noAuth) {
    reasons.push({
      id: "email-no-auth",
      label: t("emailHeader.reason.noAuth.label"),
      detail: t("emailHeader.reason.noAuth.detail"),
      severity: "caution",
    });
  }

  return reasons;
}

export function buildEmailHeaderResult(
  response: EmailHeaderAnalysis,
  ipReputation?: IpReputationResponse | null,
): ScanResult {
  if (!response || response.error !== null ||
      !["pass", "fail", "softfail", "neutral", "none", null].includes(response.spf) ||
      !["pass", "fail", "none", null].includes(response.dkim) ||
      !["pass", "fail", "none", null].includes(response.dmarc) ||
      !Array.isArray(response.receivedCountries) ||
      !response.receivedCountries.every((country) => typeof country === "string") ||
      ![response.fromDomain, response.replyToDomain, response.returnPathDomain, response.xMailer]
        .every((value) => value === null || typeof value === "string") ||
      (response.fromDisplayName !== undefined && response.fromDisplayName !== null && typeof response.fromDisplayName !== "string") ||
      ([response.spf, response.dkim, response.dmarc].every((value) => value === null) &&
        !response.fromDomain &&
        !response.replyToDomain &&
        !response.returnPathDomain &&
        !response.xMailer)) {
    throw new Error(t("emailHeader.error.unavailable"));
  }
  const hasIpRep = Boolean(ipReputation && !ipReputation.error);
  const effectiveCountries =
    hasIpRep && ipReputation?.countryCode && !response.receivedCountries.includes(ipReputation.countryCode)
      ? [...response.receivedCountries, ipReputation.countryCode]
      : response.receivedCountries;
  const effectiveResponse: EmailHeaderAnalysis =
    effectiveCountries !== response.receivedCountries
      ? { ...response, receivedCountries: effectiveCountries }
      : response;

  const reasons = [
    ...buildEmailHeaderReasons(effectiveResponse),
    ...(hasIpRep && ipReputation ? buildIpReputationReasons(ipReputation, "email") : []),
  ];
  const ipEvidence = hasIpRep && ipReputation ? buildIpReputationEvidence(ipReputation) : null;
  const risk = deriveRiskFromReasons(reasons, "low");
  return {
    kind: "email-header",
    risk,
    reasons,
    evidence: [
      ...buildEmailHeaderEvidence(effectiveResponse),
      ...(ipEvidence ? [ipEvidence] : []),
    ],
    recommendedActions: buildRecommendedActions(risk, "email-header"),
    headline: t(`emailHeader.headline.${risk}`),
    summary: risk === "low" ? t("emailHeader.summary.low") : t("emailHeader.summary.nonLow"),
    createdAt: new Date().toISOString(),
  };
}

export function analyzeCombinedEml(
  body: string,
  headerResponse: EmailHeaderAnalysis | null,
  config: AppConfig = defaultConfig,
  enrichedLinks?: ScanResult[],
  ipReputation?: IpReputationResponse | null,
): ScanResult {
  const preparedBody = prepareMessageInput(body, "email");
  const bodyResult = !preparedBody.validationError
    ? analyzeMessage(preparedBody, config, enrichedLinks)
    : null;

  const hasValidHeader = Boolean(headerResponse && !headerResponse.error);
  const hasIpRep = Boolean(ipReputation && !ipReputation.error);
  const effectiveHeader =
    hasValidHeader && headerResponse && hasIpRep && ipReputation?.countryCode &&
    !headerResponse.receivedCountries.includes(ipReputation.countryCode)
      ? { ...headerResponse, receivedCountries: [...headerResponse.receivedCountries, ipReputation.countryCode] }
      : headerResponse;

  const headerReasons = [
    ...(hasValidHeader && effectiveHeader ? buildEmailHeaderReasons(effectiveHeader) : []),
    ...(hasIpRep && ipReputation ? buildIpReputationReasons(ipReputation, "email") : []),
  ];
  const ipEvidence = hasIpRep && ipReputation ? buildIpReputationEvidence(ipReputation) : null;
  const headerEvidence = [
    ...(hasValidHeader && effectiveHeader ? buildEmailHeaderEvidence(effectiveHeader) : []),
    ...(ipEvidence ? [ipEvidence] : []),
  ];

  const mergedReasons: ScanReason[] = [...headerReasons];
  if (!hasValidHeader && headerResponse?.error && headerResponse.error !== "email_header_disabled") {
    mergedReasons.push({
      id: "email-header-unavailable",
      label: t("emailHeader.reason.noAuth.label"),
      detail: t("components.serviceBanner.unavailable"),
      severity: "low",
    });
  }
  for (const reason of bodyResult?.reasons ?? []) {
    if (reason.id === "neutral_message" && mergedReasons.length > 0) continue;
    if (!mergedReasons.some((existing) => existing.id === reason.id)) {
      mergedReasons.push(reason);
    }
  }
  if (mergedReasons.length === 0) {
    mergedReasons.push({
      id: "email-no-issues",
      label: t("emailHeader.reason.clean.label"),
      detail: t("emailHeader.reason.clean.detail"),
      severity: "low",
    });
  }

  const risk = deriveRiskFromReasons(mergedReasons, "low");
  const evidence: EvidenceItem[] = [
    ...headerEvidence,
    ...(bodyResult?.evidence ?? []).filter((item) => item.label !== t("message.evidence.channel")),
  ];

  return {
    kind: "email-header",
    risk,
    reasons: mergedReasons,
    evidence,
    recommendedActions: buildRecommendedActions(risk, "email-header"),
    headline: t(`emailHeader.headline.${risk}`),
    summary: risk === "low" ? t("emailHeader.summary.low") : t("emailHeader.summary.nonLow"),
    createdAt: new Date().toISOString(),
  };
}

export function buildEmailHeaderEvidence(response: EmailHeaderAnalysis): EvidenceItem[] {
  if (response.error) {
    return [];
  }

  const unknown = t("emailHeader.evidence.unknown");

  const items: EvidenceItem[] = [
    {
      label: t("emailHeader.evidence.spf"),
      value: response.spf ?? unknown,
      highlighted: response.spf !== "pass" && response.spf !== null,
    },
    {
      label: t("emailHeader.evidence.dkim"),
      value: response.dkim ?? unknown,
      highlighted: response.dkim === "fail",
    },
    {
      label: t("emailHeader.evidence.dmarc"),
      value: response.dmarc ?? unknown,
      highlighted: response.dmarc === "fail",
    },
    {
      label: t("emailHeader.evidence.from"),
      value: response.fromDisplayName
        ? `${response.fromDisplayName} <${response.fromDomain ?? unknown}>`
        : response.fromDomain ?? unknown,
    },
    {
      label: t("emailHeader.evidence.replyTo"),
      value: response.replyToDomain ?? "–",
    },
  ];
  return items;
}

export function prepareEmailHeaderInput(raw: string): EmailHeaderScanInput {
  if (!raw.trim() || raw.trim().length < 20) {
    return { raw, validationError: t("emailHeader.validate.empty") };
  }

  if (!raw.includes(":")) {
    return { raw, validationError: t("emailHeader.validate.notHeaders") };
  }

  return { raw, validationError: null };
}

export async function fetchEmailHeaderAnalysis(
  raw: string,
  featureFlags?: AppFeatureFlags
): Promise<EmailHeaderAnalysis> {
  const unavailable: EmailHeaderAnalysis = {
    spf: null, dkim: null, dmarc: null,
    fromDomain: null, fromDisplayName: null, replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], receivedIps: [], xMailer: null,
    error: "email_header_unavailable",
  };

  if (featureFlags?.enableEmailHeader === false) {
    return { ...unavailable, error: "email_header_disabled" };
  }

  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return unavailable;
  }

  try {
    const { getSupabaseClient } = await import("../lib/supabase");
    const { data, error } = await getSupabaseClient().functions.invoke("email-header", {
      body: { headers: raw },
    });

    if (error || !data || typeof data !== "object") {
      return unavailable;
    }

    return data as EmailHeaderAnalysis;
  } catch {
    return unavailable;
  }
}
