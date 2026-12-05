import type { ScanReason, EvidenceItem, EmailHeaderScanInput, ScanResult } from "../domain/scan";
import type { AppFeatureFlags } from "../domain/config";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";

export interface EmailHeaderAnalysis {
  spf: "pass" | "fail" | "softfail" | "neutral" | "none" | null;
  dkim: "pass" | "fail" | "none" | null;
  dmarc: "pass" | "fail" | "none" | null;
  fromDomain: string | null;
  replyToDomain: string | null;
  returnPathDomain: string | null;
  receivedCountries: string[];
  xMailer: string | null;
  error: string | null;
}

const HIGH_RISK_RELAY_COUNTRIES = ["RU", "CN", "NG", "PK", "KP", "BY", "IR"];
const BULK_MAILER_PATTERNS = ["phpmailer", "sendgrid", "mailchimp", "bulkmailer", "massmailer", "smtp2go"];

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

  if (response.replyToDomain && response.fromDomain && response.replyToDomain !== response.fromDomain) {
    reasons.push({
      id: "email-replyto-mismatch",
      label: t("emailHeader.reason.replyToMismatch.label"),
      detail: t("emailHeader.reason.replyToMismatch.detail", {
        fromDomain: response.fromDomain,
        replyToDomain: response.replyToDomain,
      }),
      severity: "high_risk",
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

  if (response.returnPathDomain && response.fromDomain && response.returnPathDomain !== response.fromDomain) {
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

  return reasons;
}

export function buildEmailHeaderResult(response: EmailHeaderAnalysis): ScanResult {
  if (!response || response.error !== null ||
      !["pass", "fail", "softfail", "neutral", "none", null].includes(response.spf) ||
      !["pass", "fail", "none", null].includes(response.dkim) ||
      !["pass", "fail", "none", null].includes(response.dmarc) ||
      !Array.isArray(response.receivedCountries) ||
      !response.receivedCountries.every((country) => typeof country === "string") ||
      ![response.fromDomain, response.replyToDomain, response.returnPathDomain, response.xMailer]
        .every((value) => value === null || typeof value === "string") ||
      [response.spf, response.dkim, response.dmarc].every((value) => value === null || value === "none")) {
    throw new Error(t("emailHeader.error.unavailable"));
  }
  const reasons = buildEmailHeaderReasons(response);
  const risk = deriveRiskFromReasons(reasons, "low");
  return {
    kind: "email-header",
    risk,
    reasons,
    evidence: buildEmailHeaderEvidence(response),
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

  return [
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
      value: response.fromDomain ?? unknown,
    },
    {
      label: t("emailHeader.evidence.replyTo"),
      value: response.replyToDomain ?? "–",
    },
  ];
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
    fromDomain: null, replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null,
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

    if (error) {
      return unavailable;
    }

    return data as EmailHeaderAnalysis;
  } catch {
    return unavailable;
  }
}
