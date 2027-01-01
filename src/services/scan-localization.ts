import type { ScanResult } from "../domain/scan";
import { t as defaultT } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";

type TranslateFn = (key: TranslationKey) => string;

const KIND_TO_PREFIX: Record<Exclude<ScanResult["kind"], "qr">, string> = {
  link: "link",
  phone: "phone",
  message: "message",
  screenshot: "screenshot",
  "email-header": "emailHeader",
};

function hasReason(result: ScanResult, id: string): boolean {
  return result.reasons.some((r) => r.id === id);
}

function inferQrHeadlineKey(result: ScanResult): TranslationKey {
  if (hasReason(result, "unreadable_url")) return "qr.headline.unreadable";
  if (hasReason(result, "epc_payment_qr")) return "qr.headline.epc";
  if (hasReason(result, "wifi_qr")) return "qr.headline.wifi";
  if (hasReason(result, "qr_sms_trigger") || hasReason(result, "qr_target_unreadable")) {
    return "qr.headline.phoneSms";
  }
  if (hasReason(result, "non_url_qr")) return "qr.headline.noLink";
  return `link.headline.${result.risk}` as TranslationKey;
}

function inferQrSummaryKey(result: ScanResult): TranslationKey | null {
  if (hasReason(result, "unreadable_url")) return "qr.summary.unreadable";
  if (hasReason(result, "epc_payment_qr")) return "qr.summary.epc";
  if (hasReason(result, "wifi_qr")) return "qr.summary.wifi";
  if (hasReason(result, "qr_sms_trigger") || hasReason(result, "qr_target_unreadable")) {
    return "qr.summary.phoneSms";
  }
  // non_url_qr summary carries a localized contentType interpolation; preserve saved text.
  if (hasReason(result, "non_url_qr")) return null;
  return `link.summary.${result.risk === "low" ? "low" : "nonLow"}` as TranslationKey;
}

export function getLocalizedScanHeadline(
  result: ScanResult,
  translate: TranslateFn = defaultT,
): string {
  if (result.headlineKey) {
    return translate(result.headlineKey);
  }
  if (result.kind === "qr") {
    return translate(inferQrHeadlineKey(result));
  }
  const prefix = KIND_TO_PREFIX[result.kind];
  if (prefix) {
    return translate(`${prefix}.headline.${result.risk}` as TranslationKey);
  }
  return result.headline;
}

export function getLocalizedScanSummary(
  result: ScanResult,
  translate: TranslateFn = defaultT,
): string {
  if (result.summaryKey) {
    return translate(result.summaryKey);
  }
  if (result.kind === "qr") {
    const key = inferQrSummaryKey(result);
    return key ? translate(key) : result.summary;
  }
  const prefix = KIND_TO_PREFIX[result.kind];
  if (prefix) {
    const suffix = result.risk === "low" ? "low" : "nonLow";
    return translate(`${prefix}.summary.${suffix}` as TranslationKey);
  }
  return result.summary;
}
