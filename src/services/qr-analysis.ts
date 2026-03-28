import type { QrScanInput, ScanResult } from "../domain/scan";
import { prepareLinkInput, analyzeLink } from "./link-analysis";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";

export function prepareQrInput(raw: string): QrScanInput {
  const trimmed = raw.trim();

  if (!trimmed) {
    return { raw, decodedUrl: null, contentType: "other", validationError: "Geen QR-inhoud ontvangen." };
  }

  if (/^WIFI:/i.test(trimmed)) {
    return { raw, decodedUrl: null, contentType: "wifi", validationError: null };
  }

  if (/^BEGIN:VCARD/i.test(trimmed)) {
    return { raw, decodedUrl: null, contentType: "vcard", validationError: null };
  }

  if (/^https?:\/\//i.test(trimmed) || /^www\./i.test(trimmed)) {
    const link = prepareLinkInput(trimmed);
    // Top-level validationError is null even if the URL itself is malformed —
    // the link's own validationError is surfaced via decodedUrl.validationError.
    return { raw, decodedUrl: link, contentType: "url", validationError: null };
  }

  // Try parsing as implicit URL (e.g. "example.com/path")
  if (trimmed.includes(".") && !trimmed.includes(" ")) {
    const link = prepareLinkInput(trimmed);
    if (!link.validationError) {
      return { raw, decodedUrl: link, contentType: "url", validationError: null };
    }
  }

  return { raw, decodedUrl: null, contentType: "text", validationError: null };
}

export function analyzeQr(input: QrScanInput): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  if (input.contentType === "url" && input.decodedUrl) {
    if (input.decodedUrl.validationError) {
      const reasons = [
        {
          id: "unreadable_url",
          label: "QR-link kon niet worden gelezen",
          detail: "De URL in de QR-code kon niet worden geanalyseerd. Wees voorzichtig met onleesbare links.",
          severity: "suspicious" as const,
        },
      ];
      return {
        kind: "qr",
        risk: "suspicious",
        headline: "Deze QR-code bevat een onleesbare link.",
        summary: "De URL kon niet volledig worden geparsed. Scan de QR-code niet opnieuw zonder verificatie.",
        reasons,
        recommendedActions: buildRecommendedActions("suspicious", "QR-link"),
        evidence: [{ label: "Inhoud (begin)", value: input.raw.slice(0, 80) }],
        createdAt: new Date().toISOString(),
      };
    }

    const linkResult = analyzeLink(input.decodedUrl);
    return {
      ...linkResult,
      kind: "qr",
      evidence: [{ label: "QR-type", value: "URL" }, ...linkResult.evidence],
    };
  }

  const contentLabels: Record<QrScanInput["contentType"], string> = {
    wifi: "WiFi-netwerk",
    vcard: "Contactkaart (vCard)",
    text: "Platte tekst",
    other: "Onbekend formaat",
    url: "URL",
  };

  return {
    kind: "qr",
    risk: "low",
    headline: "Deze QR-code bevat geen link.",
    summary: `De QR-code bevat ${contentLabels[input.contentType].toLowerCase()} — geen URL om te analyseren.`,
    reasons: [
      {
        id: "non_url_qr",
        label: `QR bevat ${contentLabels[input.contentType].toLowerCase()}`,
        detail: "De QR-code bevat geen URL, dus er is geen linkanalyse uitgevoerd. Controleer de inhoud zelf.",
        severity: "low",
      },
    ],
    recommendedActions: buildRecommendedActions("low", "QR-inhoud"),
    evidence: [
      { label: "QR-type", value: contentLabels[input.contentType] },
      { label: "Inhoud (begin)", value: input.raw.slice(0, 80) + (input.raw.length > 80 ? "…" : "") },
    ],
    createdAt: new Date().toISOString(),
  };
}
