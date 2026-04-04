import type { PhoneScanInput, ScanReason, ScanResult } from "../domain/scan";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";

const KNOWN_CAUTION_COUNTRIES = ["31", "33", "44", "49"];
const HIGH_RISK_COUNTRIES = ["882", "979"];

export function preparePhoneInput(raw: string): PhoneScanInput {
  const trimmed = raw.trim();

  if (!trimmed) {
    return { raw, normalized: "", digits: "", countryCode: null, nationalNumber: "", isBelgianFormat: false, validationError: t("phone.validate.empty") };
  }

  if (/[^0-9+\s()./-]/.test(trimmed)) {
    return { raw, normalized: "", digits: "", countryCode: null, nationalNumber: "", isBelgianFormat: false, validationError: t("phone.validate.invalidChars") };
  }

  const plusCount = (trimmed.match(/\+/g) || []).length;
  if (plusCount > 1 || (plusCount === 1 && !trimmed.startsWith("+"))) {
    return { raw, normalized: "", digits: "", countryCode: null, nationalNumber: "", isBelgianFormat: false, validationError: t("phone.validate.plusPosition") };
  }

  let normalized = trimmed.replace(/[()./\-\s]/g, "");
  if (normalized.startsWith("00")) {
    normalized = `+${normalized.slice(2)}`;
  }

  const digits = normalized.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) {
    return { raw, normalized: "", digits, countryCode: null, nationalNumber: "", isBelgianFormat: false, validationError: t("phone.validate.length") };
  }

  let countryCode: string | null = null;
  let nationalNumber = digits;
  let isBelgianFormat = false;
  let e164 = normalized;

  if (normalized.startsWith("+")) {
    if (digits.startsWith("32")) {
      countryCode = "32"; nationalNumber = digits.slice(2); isBelgianFormat = true; e164 = `+${digits}`;
    } else {
      countryCode = digits.slice(0, Math.min(3, digits.length - 6));
      nationalNumber = digits.slice(countryCode.length);
      e164 = `+${digits}`;
    }
  } else if (digits.startsWith("32")) {
    countryCode = "32"; nationalNumber = digits.slice(2); isBelgianFormat = true; e164 = `+${digits}`;
  } else if (digits.startsWith("0")) {
    countryCode = "32"; nationalNumber = digits.slice(1); isBelgianFormat = true; e164 = `+32${digits.slice(1)}`;
  }

  return { raw, normalized: e164, digits, countryCode, nationalNumber, isBelgianFormat, validationError: null };
}

export function analyzePhone(input: PhoneScanInput): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  const reasons: ScanReason[] = [];
  const digits = input.normalized.replace(/\D/g, "");
  const evidence = [
    { label: t("phone.evidence.normalized"), value: input.normalized },
    { label: t("phone.evidence.countryCode"), value: input.countryCode ? `+${input.countryCode}` : t("phone.evidence.countryCodeUnknown"), highlighted: !input.countryCode },
    { label: t("phone.evidence.format"), value: input.isBelgianFormat ? t("phone.evidence.formatBelgian") : t("phone.evidence.formatInternational") },
  ];

  if (HIGH_RISK_COUNTRIES.some((code) => digits.startsWith(code))) {
    reasons.push({ id: "high-risk-country", label: t("phone.reason.highRiskCountry.label"), detail: t("phone.reason.highRiskCountry.detail"), severity: "high_risk" });
  }

  if (input.isBelgianFormat && /^0(70|90)/.test(input.raw.replace(/\s+/g, ""))) {
    reasons.push({ id: "premium-belgium", label: t("phone.reason.premiumBelgium.label"), detail: t("phone.reason.premiumBelgium.detail"), severity: "suspicious" });
  }

  if (input.isBelgianFormat && /^4\d{8}$/.test(input.nationalNumber)) {
    reasons.push({ id: "belgian-mobile", label: t("phone.reason.belgianMobile.label"), detail: t("phone.reason.belgianMobile.detail"), severity: "low" });
  }

  if (input.isBelgianFormat && /^[1-9]\d{7,8}$/.test(input.nationalNumber) && !/^4\d{8}$/.test(input.nationalNumber)) {
    reasons.push({ id: "belgian-landline", label: t("phone.reason.belgianLandline.label"), detail: t("phone.reason.belgianLandline.detail"), severity: "low" });
  }

  if (!input.isBelgianFormat && input.countryCode && KNOWN_CAUTION_COUNTRIES.includes(input.countryCode)) {
    reasons.push({ id: "foreign-number", label: t("phone.reason.foreignNumber.label"), detail: t("phone.reason.foreignNumber.detail"), severity: "caution" });
  }

  if (!input.isBelgianFormat && !input.countryCode) {
    reasons.push({ id: "missing-country", label: t("phone.reason.missingCountry.label"), detail: t("phone.reason.missingCountry.detail"), severity: "suspicious" });
  }

  if (/(\d)\1{5,}/.test(digits)) {
    reasons.push({ id: "repeated-digits", label: t("phone.reason.repeatedDigits.label"), detail: t("phone.reason.repeatedDigits.detail"), severity: "caution" });
  }

  if (reasons.length === 0) {
    reasons.push({ id: "neutral-phone", label: t("phone.reason.neutralPhone.label"), detail: t("phone.reason.neutralPhone.detail"), severity: "caution" });
  }

  const risk = deriveRiskFromReasons(reasons, "caution");

  return {
    kind: "phone",
    risk,
    headline:
      risk === "high_risk" ? t("phone.headline.high_risk")
      : risk === "suspicious" ? t("phone.headline.suspicious")
      : risk === "caution" ? t("phone.headline.caution")
      : t("phone.headline.low"),
    summary:
      risk === "low" ? t("phone.summary.low") : t("phone.summary.nonLow"),
    reasons,
    recommendedActions: buildRecommendedActions(risk, "phone"),
    evidence,
    createdAt: new Date().toISOString(),
  };
}
