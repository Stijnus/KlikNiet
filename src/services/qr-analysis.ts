import type { QrScanInput, ScanResult } from "../domain/scan";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { prepareLinkInput, analyzeLink } from "./link-analysis";
import { buildRecommendedActions } from "./analysis-helpers";
import { t } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";

export function prepareQrInput(raw: string): QrScanInput {
  const trimmed = raw.trim();

  if (!trimmed) {
    return { raw, decodedUrl: null, contentType: "other", validationError: t("error.qr.empty") };
  }

  if (/^WIFI:/i.test(trimmed)) {
    return { raw, decodedUrl: null, contentType: "wifi", validationError: null };
  }

  if (/^BEGIN:VCARD/i.test(trimmed)) {
    return { raw, decodedUrl: null, contentType: "vcard", validationError: null };
  }

  if (/^https?:\/\//i.test(trimmed) || /^www\./i.test(trimmed)) {
    const link = prepareLinkInput(trimmed);
    return { raw, decodedUrl: link, contentType: "url", validationError: null };
  }

  if (trimmed.includes(".") && !trimmed.includes(" ")) {
    const link = prepareLinkInput(trimmed);
    if (!link.validationError) {
      return { raw, decodedUrl: link, contentType: "url", validationError: null };
    }
  }

  return { raw, decodedUrl: null, contentType: "text", validationError: null };
}

const CONTENT_TYPE_KEY: Record<QrScanInput["contentType"], TranslationKey> = {
  wifi: "qr.contentType.wifi",
  vcard: "qr.contentType.vcard",
  text: "qr.contentType.text",
  other: "qr.contentType.other",
  url: "qr.contentType.url",
};

export function analyzeQr(input: QrScanInput, config: AppConfig = defaultConfig, enrichedLink?: ScanResult): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  if (input.contentType === "url" && input.decodedUrl) {
    if (input.decodedUrl.validationError) {
      const reasons = [
        {
          id: "unreadable_url",
          label: t("qr.reason.unreadableUrl.label"),
          detail: t("qr.reason.unreadableUrl.detail"),
          severity: "suspicious" as const,
        },
      ];
      return {
        kind: "qr",
        risk: "suspicious",
        headline: t("qr.headline.unreadable"),
        summary: t("qr.summary.unreadable"),
        reasons,
        recommendedActions: buildRecommendedActions("suspicious", "qr"),
        evidence: [{ label: t("qr.evidence.preview"), value: input.raw.slice(0, 80) }],
        createdAt: new Date().toISOString(),
      };
    }

    const linkResult = enrichedLink ?? analyzeLink(input.decodedUrl, config);
    return {
      ...linkResult,
      kind: "qr",
      evidence: [{ label: t("qr.evidence.type"), value: t("qr.contentType.url") }, ...linkResult.evidence],
    };
  }

  const contentLabel = t(CONTENT_TYPE_KEY[input.contentType]);

  return {
    kind: "qr",
    risk: "low",
    headline: t("qr.headline.noLink"),
    summary: t("qr.summary.noLink", { contentType: contentLabel }),
    reasons: [
      {
        id: "non_url_qr",
        label: t("qr.reason.nonUrlQr.label", { contentType: contentLabel }),
        detail: t("qr.reason.nonUrlQr.detail"),
        severity: "low",
      },
    ],
    recommendedActions: buildRecommendedActions("low", "qr"),
    evidence: [
      { label: t("qr.evidence.type"), value: contentLabel },
      { label: t("qr.evidence.preview"), value: input.raw.slice(0, 80) + (input.raw.length > 80 ? "…" : "") },
    ],
    createdAt: new Date().toISOString(),
  };
}
