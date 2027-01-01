import type { EvidenceItem, QrScanInput, ScanResult } from "../domain/scan";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { prepareLinkInput, analyzeLink } from "./link-analysis";
import { analyzePhone, preparePhoneInput } from "./phone-analysis";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";

export function prepareQrInput(raw: string): QrScanInput {
  const trimmed = raw.trim();

  if (!trimmed) {
    return { raw, decodedUrl: null, contentType: "other", validationError: t("error.qr.empty") };
  }

  if (/^BCD\r?\n00[12]\r?\n/i.test(trimmed)) {
    return { raw, decodedUrl: null, contentType: "epc", validationError: null };
  }

  if (/^tel:/i.test(trimmed)) {
    return { raw, decodedUrl: null, contentType: "phone", validationError: null };
  }

  if (/^(smsto|sms):/i.test(trimmed)) {
    return { raw, decodedUrl: null, contentType: "sms", validationError: null };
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
  epc: "qr.contentType.epc",
  phone: "qr.contentType.phone",
  sms: "qr.contentType.sms",
};

function parseEpcPayload(raw: string): EvidenceItem[] {
  const lines = raw.trim().split(/\r?\n/);
  const payee = lines[5]?.trim() || "–";
  const iban = lines[6]?.trim() || "–";
  const amount = lines[7]?.trim() || "–";
  const reference = (lines[9] || lines[10] || "").trim() || "–";
  return [
    { label: t("qr.evidence.type"), value: t("qr.contentType.epc") },
    { label: t("qr.evidence.payee"), value: payee, highlighted: true },
    { label: t("qr.evidence.iban"), value: iban, highlighted: true },
    { label: t("qr.evidence.amount"), value: amount, highlighted: amount !== "–" },
    { label: t("qr.evidence.reference"), value: reference },
  ];
}

function parseWifiPayload(raw: string): EvidenceItem[] {
  const ssid = raw.match(/(?:^|[;:])S:([^;]*)/i)?.[1] || "–";
  const encryption = raw.match(/(?:^|[;:])T:([^;]*)/i)?.[1] || "nopass";
  return [
    { label: t("qr.evidence.type"), value: t("qr.contentType.wifi") },
    { label: t("qr.evidence.wifiSsid"), value: ssid },
    { label: t("qr.evidence.wifiSecurity"), value: encryption, highlighted: encryption.toLowerCase() === "nopass" || encryption.toLowerCase() === "wep" },
  ];
}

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
        headlineKey: "qr.headline.unreadable",
        summary: t("qr.summary.unreadable"),
        summaryKey: "qr.summary.unreadable",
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

  if (input.contentType === "epc") {
    const reasons = [
      {
        id: "epc_payment_qr",
        label: t("qr.reason.epcPayment.label"),
        detail: t("qr.reason.epcPayment.detail"),
        severity: "caution" as const,
      },
    ];
    return {
      kind: "qr",
      risk: "caution",
      headline: t("qr.headline.epc"),
      headlineKey: "qr.headline.epc",
      summary: t("qr.summary.epc"),
      summaryKey: "qr.summary.epc",
      reasons,
      recommendedActions: buildRecommendedActions("caution", "qr"),
      evidence: parseEpcPayload(input.raw),
      createdAt: new Date().toISOString(),
    };
  }

  if (input.contentType === "wifi") {
    const reasons = [
      {
        id: "wifi_qr",
        label: t("qr.reason.wifi.label"),
        detail: t("qr.reason.wifi.detail"),
        severity: "caution" as const,
      },
    ];
    return {
      kind: "qr",
      risk: "caution",
      headline: t("qr.headline.wifi"),
      headlineKey: "qr.headline.wifi",
      summary: t("qr.summary.wifi"),
      summaryKey: "qr.summary.wifi",
      reasons,
      recommendedActions: buildRecommendedActions("caution", "qr"),
      evidence: parseWifiPayload(input.raw),
      createdAt: new Date().toISOString(),
    };
  }

  if (input.contentType === "phone" || input.contentType === "sms") {
    const rawTrimmed = input.raw.trim();
    const isSmsUri = /^sms:/i.test(rawTrimmed);
    const stripped = rawTrimmed.replace(/^(smsto|sms|tel):/i, "");
    let numberPart: string;
    let messageBody = "";
    if (isSmsUri) {
      const qIdx = stripped.indexOf("?");
      numberPart = qIdx === -1 ? stripped : stripped.slice(0, qIdx);
      if (qIdx !== -1) {
        const params = new URLSearchParams(stripped.slice(qIdx + 1));
        messageBody = (params.get("body") ?? "").trim();
      }
    } else {
      const [num, ...bodyParts] = stripped.split(":");
      numberPart = num;
      messageBody = bodyParts.join(":").trim();
    }
    const preparedPhone = preparePhoneInput(numberPart, config.country);
    const phoneReasons = preparedPhone.validationError
      ? [{ id: "qr_target_unreadable", label: t("qr.reason.phoneSms.label"), detail: t("qr.reason.phoneSms.detail"), severity: "caution" as const }]
      : analyzePhone(preparedPhone, config.country).reasons;

    if (input.contentType === "sms" && !phoneReasons.some((r) => r.severity !== "low")) {
      phoneReasons.push({
        id: "qr_sms_trigger",
        label: t("qr.reason.phoneSms.label"),
        detail: t("qr.reason.phoneSms.detail"),
        severity: "caution",
      });
    }

    const risk = deriveRiskFromReasons(phoneReasons, input.contentType === "sms" ? "caution" : "low");
    const evidence: EvidenceItem[] = [
      { label: t("qr.evidence.type"), value: t(CONTENT_TYPE_KEY[input.contentType]) },
      { label: t("phone.evidence.normalized"), value: preparedPhone.normalized || numberPart },
    ];
    if (messageBody) {
      evidence.push({ label: t("qr.evidence.smsBody"), value: messageBody.slice(0, 80) });
    }

    return {
      kind: "qr",
      risk,
      headline: risk === "low" ? t("qr.headline.noLink") : t("qr.headline.phoneSms"),
      headlineKey: risk === "low" ? "qr.headline.noLink" : "qr.headline.phoneSms",
      summary: risk === "low" ? t("qr.summary.noLink", { contentType: t(CONTENT_TYPE_KEY[input.contentType]) }) : t("qr.summary.phoneSms"),
      ...(risk === "low" ? {} : { summaryKey: "qr.summary.phoneSms" as const }),
      reasons: phoneReasons,
      recommendedActions: buildRecommendedActions(risk, "qr"),
      evidence,
      createdAt: new Date().toISOString(),
    };
  }

  const contentLabel = t(CONTENT_TYPE_KEY[input.contentType]);

  return {
    kind: "qr",
    risk: "low",
    headline: t("qr.headline.noLink"),
    headlineKey: "qr.headline.noLink",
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
