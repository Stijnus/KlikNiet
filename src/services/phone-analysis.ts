import type { PhoneScanInput, ScanReason, ScanResult } from "../domain/scan";
import type { CountryCode } from "../domain/country";
import { getCountryProfile } from "../domain/country";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";

const KNOWN_CAUTION_COUNTRIES = ["31", "32", "33", "44", "49"];
const HIGH_RISK_COUNTRIES = ["882", "979"];

const TWO_DIGIT_CALLING_CODES = new Set([
  "20", "27", "30", "31", "32", "33", "34", "36", "39",
  "40", "41", "43", "44", "45", "46", "47", "48", "49",
  "51", "52", "53", "54", "55", "56", "57", "58",
  "60", "61", "62", "63", "64", "65", "66",
  "81", "82", "84", "86",
  "90", "91", "92", "93", "94", "95", "98",
]);

function extractCallingCode(digits: string): string {
  if (digits.startsWith("1") || digits.startsWith("7")) {
    return digits.slice(0, 1);
  }
  const twoDigit = digits.slice(0, 2);
  if (TWO_DIGIT_CALLING_CODES.has(twoDigit)) {
    return twoDigit;
  }
  return digits.slice(0, Math.min(3, digits.length - 6));
}

export function preparePhoneInput(raw: string, country: CountryCode = "BE"): PhoneScanInput {
  const profile = getCountryProfile(country);
  const trimmed = raw.trim();

  if (!trimmed) {
    return { raw, normalized: "", digits: "", countryCode: null, nationalNumber: "", isLocalFormat: false, localCountry: country, validationError: t("phone.validate.empty") };
  }

  if (/[^0-9+\s()./-]/.test(trimmed)) {
    return { raw, normalized: "", digits: "", countryCode: null, nationalNumber: "", isLocalFormat: false, localCountry: country, validationError: t("phone.validate.invalidChars") };
  }

  const plusCount = (trimmed.match(/\+/g) || []).length;
  if (plusCount > 1 || (plusCount === 1 && !trimmed.startsWith("+"))) {
    return { raw, normalized: "", digits: "", countryCode: null, nationalNumber: "", isLocalFormat: false, localCountry: country, validationError: t("phone.validate.plusPosition") };
  }

  let normalized = trimmed
    .replace(/^(\+|00)(\d{1,3})[\s.-]*\(0\)/, "$1$2")
    .replace(/[()./\-\s]/g, "");
  if (normalized.startsWith("00")) {
    normalized = `+${normalized.slice(2)}`;
  }

  const digits = normalized.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) {
    return { raw, normalized: "", digits, countryCode: null, nationalNumber: "", isLocalFormat: false, localCountry: country, validationError: t("phone.validate.length") };
  }

  let countryCode: string | null = null;
  let nationalNumber = digits;
  let isLocalFormat = false;
  let e164 = normalized;

  if (normalized.startsWith("+")) {
    if (digits.startsWith(profile.phone.countryCode)) {
      countryCode = profile.phone.countryCode; nationalNumber = digits.slice(profile.phone.countryCode.length); isLocalFormat = true; e164 = `+${digits}`;
    } else {
      countryCode = extractCallingCode(digits);
      nationalNumber = digits.slice(countryCode.length);
      e164 = `+${digits}`;
    }
  } else if (digits.startsWith(profile.phone.countryCode)) {
    countryCode = profile.phone.countryCode; nationalNumber = digits.slice(profile.phone.countryCode.length); isLocalFormat = true; e164 = `+${digits}`;
  } else if (digits.startsWith("0")) {
    countryCode = profile.phone.countryCode; nationalNumber = digits.slice(1); isLocalFormat = true; e164 = `+${profile.phone.countryCode}${digits.slice(1)}`;
  } else if (country === "LU" && /^[2-7]\d{7,8}$/.test(digits)) {
    countryCode = profile.phone.countryCode; nationalNumber = digits; isLocalFormat = true; e164 = `+${profile.phone.countryCode}${digits}`;
  }

  return { raw, normalized: e164, digits, countryCode, nationalNumber, isLocalFormat, localCountry: country, validationError: null };
}

export function analyzePhone(input: PhoneScanInput, country: CountryCode = input.localCountry ?? "BE"): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  const profile = getCountryProfile(country);
  const reasons: ScanReason[] = [];
  const digits = input.normalized.replace(/\D/g, "");
  const evidence = [
    { label: t("phone.evidence.normalized"), value: input.normalized },
    { label: t("phone.evidence.countryCode"), value: input.countryCode ? `+${input.countryCode}` : t("phone.evidence.countryCodeUnknown"), highlighted: !input.countryCode },
    { label: t("phone.evidence.format"), value: input.isLocalFormat ? t("phone.evidence.formatLocal", { country: t(profile.labelKey) }) : t("phone.evidence.formatInternational") },
  ];

  if (HIGH_RISK_COUNTRIES.some((code) => digits.startsWith(code))) {
    reasons.push({ id: "high-risk-country", label: t("phone.reason.highRiskCountry.label"), detail: t("phone.reason.highRiskCountry.detail"), severity: "high_risk" });
  }

  if (input.isLocalFormat && profile.phone.premiumPattern?.test(input.nationalNumber)) {
    reasons.push({ id: "premium-local", label: t("phone.reason.premiumBelgium.label"), detail: t("phone.reason.premiumLocal.detail", { country: t(profile.labelKey) }), severity: "suspicious" });
  }

  if (input.isLocalFormat && profile.phone.mobilePrefixes.some((prefix) => input.nationalNumber.startsWith(prefix))) {
    reasons.push({ id: "local-mobile", label: t("phone.reason.localMobile.label"), detail: t("phone.reason.localMobile.detail", { country: t(profile.labelKey) }), severity: "low" });
  }

  if (input.isLocalFormat && profile.phone.landlinePattern.test(input.nationalNumber) && !profile.phone.mobilePrefixes.some((prefix) => input.nationalNumber.startsWith(prefix))) {
    reasons.push({ id: "local-landline", label: t("phone.reason.localLandline.label"), detail: t("phone.reason.localLandline.detail", { country: t(profile.labelKey) }), severity: "low" });
  }

  if (!input.isLocalFormat && input.countryCode && KNOWN_CAUTION_COUNTRIES.includes(input.countryCode)) {
    reasons.push({ id: "foreign-number", label: t("phone.reason.foreignNumber.label"), detail: t("phone.reason.foreignNumber.detail"), severity: "caution" });
  }

  if (!input.isLocalFormat && !input.countryCode) {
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
