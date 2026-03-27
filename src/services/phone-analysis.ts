import type { PhoneScanInput, ScanReason, ScanResult } from "../domain/scan";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";

const KNOWN_CAUTION_COUNTRIES = ["31", "33", "44", "49"];
const HIGH_RISK_COUNTRIES = ["882", "979"];

export function preparePhoneInput(raw: string): PhoneScanInput {
  const trimmed = raw.trim();

  if (!trimmed) {
    return {
      raw,
      normalized: "",
      digits: "",
      countryCode: null,
      nationalNumber: "",
      isBelgianFormat: false,
      validationError: "Vul eerst een telefoonnummer in.",
    };
  }

  if (/[^0-9+\s()./-]/.test(trimmed)) {
    return {
      raw,
      normalized: "",
      digits: "",
      countryCode: null,
      nationalNumber: "",
      isBelgianFormat: false,
      validationError: "Dit nummer bevat tekens die niet in een telefoonnummer thuishoren.",
    };
  }

  const plusCount = (trimmed.match(/\+/g) || []).length;
  if (plusCount > 1 || (plusCount === 1 && !trimmed.startsWith("+"))) {
    return {
      raw,
      normalized: "",
      digits: "",
      countryCode: null,
      nationalNumber: "",
      isBelgianFormat: false,
      validationError: "Een plus-teken mag alleen aan het begin van het nummer staan.",
    };
  }

  let normalized = trimmed.replace(/[()./\-\s]/g, "");
  if (normalized.startsWith("00")) {
    normalized = `+${normalized.slice(2)}`;
  }

  const digits = normalized.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) {
    return {
      raw,
      normalized: "",
      digits,
      countryCode: null,
      nationalNumber: "",
      isBelgianFormat: false,
      validationError: "Dit nummer lijkt te kort of te lang om betrouwbaar te controleren.",
    };
  }

  let countryCode: string | null = null;
  let nationalNumber = digits;
  let isBelgianFormat = false;
  let e164 = normalized;

  if (normalized.startsWith("+")) {
    if (digits.startsWith("32")) {
      countryCode = "32";
      nationalNumber = digits.slice(2);
      isBelgianFormat = true;
      e164 = `+${digits}`;
    } else {
      countryCode = digits.slice(0, Math.min(3, digits.length - 6));
      nationalNumber = digits.slice(countryCode.length);
      e164 = `+${digits}`;
    }
  } else if (digits.startsWith("32")) {
    countryCode = "32";
    nationalNumber = digits.slice(2);
    isBelgianFormat = true;
    e164 = `+${digits}`;
  } else if (digits.startsWith("0")) {
    countryCode = "32";
    nationalNumber = digits.slice(1);
    isBelgianFormat = true;
    e164 = `+32${digits.slice(1)}`;
  }

  return {
    raw,
    normalized: e164,
    digits,
    countryCode,
    nationalNumber,
    isBelgianFormat,
    validationError: null,
  };
}

export function analyzePhone(input: PhoneScanInput): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  const reasons: ScanReason[] = [];
  const digits = input.normalized.replace(/\D/g, "");
  const evidence = [
    { label: "Genormaliseerd", value: input.normalized },
    { label: "Landcode", value: input.countryCode ? `+${input.countryCode}` : "Onbekend", highlighted: !input.countryCode },
    { label: "Formaat", value: input.isBelgianFormat ? "Belgisch" : "Internationaal" },
  ];

  if (HIGH_RISK_COUNTRIES.some((code) => digits.startsWith(code))) {
    reasons.push({
      id: "high-risk-country",
      label: "Ongebruikelijke internationale code",
      detail: "Deze code komt regelmatig terug in frauduleuze of moeilijk verifieerbare oproepen.",
      severity: "high_risk",
    });
  }

  if (input.isBelgianFormat && /^0(70|90)/.test(input.raw.replace(/\s+/g, ""))) {
    reasons.push({
      id: "premium-belgium",
      label: "Betaal- of servicedienstnummer",
      detail: "Dit type Belgisch nummer vraagt extra voorzichtigheid als het onverwacht contact opneemt.",
      severity: "suspicious",
    });
  }

  if (input.isBelgianFormat && /^4\d{8}$/.test(input.nationalNumber)) {
    reasons.push({
      id: "belgian-mobile",
      label: "Herkenbaar Belgisch mobiel formaat",
      detail: "Het nummer volgt een normaal Belgisch mobiel patroon. Dat zegt niets over de intentie van de beller, maar het formaat is niet verdacht.",
      severity: "low",
    });
  }

  if (input.isBelgianFormat && /^[1-9]\d{7,8}$/.test(input.nationalNumber) && !/^4\d{8}$/.test(input.nationalNumber)) {
    reasons.push({
      id: "belgian-landline",
      label: "Herkenbaar Belgisch formaat",
      detail: "Het nummer oogt als een klassiek Belgisch vast of regionaal nummer.",
      severity: "low",
    });
  }

  if (!input.isBelgianFormat && input.countryCode && KNOWN_CAUTION_COUNTRIES.includes(input.countryCode)) {
    reasons.push({
      id: "foreign-number",
      label: "Buitenlands nummer",
      detail: "Een buitenlands nummer is niet per se fout, maar onverwachte dringende oproepen uit het buitenland vragen extra verificatie.",
      severity: "caution",
    });
  }

  if (!input.isBelgianFormat && !input.countryCode) {
    reasons.push({
      id: "missing-country",
      label: "Geen duidelijke landcode",
      detail: "Het nummer is lastig te plaatsen en daardoor moeilijk extern te verifiëren.",
      severity: "suspicious",
    });
  }

  if (/(\d)\1{5,}/.test(digits)) {
    reasons.push({
      id: "repeated-digits",
      label: "Opvallend cijferpatroon",
      detail: "Veel herhaalde cijfers komen relatief vaak voor in wegwerp- of service-achtige nummers.",
      severity: "caution",
    });
  }

  if (reasons.length === 0) {
    reasons.push({
      id: "neutral-phone",
      label: "Beperkte technische signalen",
      detail: "Het nummer zelf oogt niet opvallend, maar onverwachte telefoons blijven risicovol als er druk wordt gezet.",
      severity: "caution",
    });
  }

  const risk = deriveRiskFromReasons(reasons, "caution");

  return {
    kind: "phone",
    risk,
    headline:
      risk === "high_risk"
        ? "Dit nummer vraagt directe voorzichtigheid."
        : risk === "suspicious"
          ? "Dit nummer verdient extra verificatie."
          : risk === "caution"
            ? "Controleer eerst wie je probeert te bereiken."
            : "Het nummerformaat oogt normaal.",
    summary:
      risk === "low"
        ? "Het formaat oogt Belgisch of vertrouwd, maar geef nooit codes of betaalgegevens via telefoon."
        : "De combinatie van formaat en context kan worden misbruikt voor phishing, bankfraude of spoofing.",
    reasons,
    recommendedActions: buildRecommendedActions(risk, "oproep of chat"),
    evidence,
    createdAt: new Date().toISOString(),
  };
}
