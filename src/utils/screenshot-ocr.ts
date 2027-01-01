import type { ScreenshotSignalSelection } from "../domain/scan";
import { getAllTrustedDomains } from "../domain/country";
import { isShortenerHost } from "../services/link-analysis";

export interface OcrResult {
  text: string;
  blocks: string[];
}

interface NativeOcrModule {
  recognizeText?: (uri: string) => Promise<OcrResult | null>;
}

/**
 * Privacy-first on-device OCR for WhatsApp, SMS, and email screenshots.
 * - iOS: Apple Vision (`VNRecognizeTextRequest` via `KlikNietOcr` native module).
 * - Android: Google ML Kit Text Recognition (`KlikNietOcr` native module).
 * - Web / older OTA binaries: silently returns `null` so checklist flow remains usable.
 */
export async function extractTextFromImageUri(uri: string): Promise<string | null> {
  if (!uri) return null;

  try {
    const { NativeModules, Platform } = require("react-native") as {
      NativeModules?: { KlikNietOcr?: NativeOcrModule };
      Platform?: { OS?: string };
    };
    if (Platform?.OS === "web") return null;
    const ocrModule = NativeModules?.KlikNietOcr;
    if (!ocrModule || typeof ocrModule.recognizeText !== "function") {
      return null;
    }
    const result = await ocrModule.recognizeText(uri);
    const cleaned = typeof result?.text === "string" ? result.text.trim() : "";
    return cleaned.length > 0 ? cleaned : null;
  } catch {
    return null;
  }
}

/**
 * Maps OCR-extracted text onto screenshot checklist signals to auto-tick
 * matching phishing indicators (users can always adjust before scanning).
 */
export function inferScreenshotSignalsFromText(text: string): Partial<ScreenshotSignalSelection> {
  const lower = text.toLowerCase();
  const inferred: Partial<ScreenshotSignalSelection> = {};

  if (/\b(dringend|onmiddellijk|geblokkeerd|laatste kans|verlopen|deadline|urgent|immediately|blocked|expires|immédiatement|bloqué|sofort|gesperrt)\b/i.test(lower)) {
    inferred.security_urgency = true;
  }
  if (/\b(paswoord|wachtwoord|pincode|pin code|itsme|beveiligingscode|verificatiecode|sms-code|koppelcode|password|verification code|mot de passe|passwort)\b/i.test(lower)) {
    inferred.credential_request = true;
  }
  if (/\b(overschrijven|overboeking|betalen|betaal|betaalverzoek|cadeaukaart|gift card|boete|terugbetaling|douanekosten|payment|transfer|payer|virement|bezahlen|überweisen)\b/i.test(lower)) {
    inferred.payment_request = true;
  }
  if (/\b(belfius|kbc|ing|bnp paribas|argenta|beobank|bancontact|bpost|postnl|dhl|digid|luxtrust|myminfin|politie|doccle|ebox)\b/i.test(lower)) {
    inferred.spoofed_branding = true;
  }
  const urls = text.match(/https?:\/\/[^\s<>[\]"')]+|www\.[^\s<>[\]"')]+/gi) ?? [];
  const trustedDomains = getAllTrustedDomains();
  const hasSuspiciousOrShortLink = urls.some((rawUrl) => {
    const cleaned = rawUrl.replace(/[.,;:!?<>[\]"')]+$/, "");
    const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    try {
      const host = new URL(normalized).hostname.toLowerCase().replace(/^www\./, "");
      if (isShortenerHost(host)) return true;
      return !trustedDomains.some((td) => host === td || host.endsWith(`.${td}`));
    } catch {
      return false;
    }
  });
  if (hasSuspiciousOrShortLink) {
    inferred.short_link_or_qr = true;
  }
  if (/\b(nieuw nummer|telefoon stuk|hoi mam|hoi pap|onbekend|unknown sender|nouveau numéro|neue nummer)\b/i.test(lower)) {
    inferred.unknown_sender = true;
  }

  return inferred;
}
