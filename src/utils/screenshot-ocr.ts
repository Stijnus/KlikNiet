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

const SAFETY_WARNING_PATTERN =
  /\b(?:deel|geef|stuur)\b.*\b(?:nooit|niet)\b|\b(?:nooit|niet)\b.*\b(?:delen|doorgeven|doorsturen|geven)\b|\b(?:never|do\s+not|don't)\b.*\b(?:share|give|send|tell)\b|\b(?:share|give|send)\b.*\b(?:never|nobody|no\s+one)\b|\bne\b.*\b(?:partagez|communiquez|donnez|envoyez)\b.*\b(?:jamais|pas)\b|\bjamais\b.*\b(?:partager|communiquer|donner)\b|\b(?:teilen|geben|senden)\b.*\b(?:niemals|nie|nicht)\b|\b(?:niemals|nie|nicht)\b.*\b(?:teilen|weitergeben|senden)\b/i;
const SAFETY_WARNING_SEGMENT_SPLIT_REGEX =
  /[.!?\n;,]+|\b(?:maar|but|mais|aber|echter|however|toutefois|jedoch|and|en|et|und)\b/iu;
const NEGATED_LIST_CONTINUATION_REGEX = /^(?:or|of|ou|oder|nor|noch)\b/iu;

function isSafetyWarningClause(clause: string): boolean {
  return SAFETY_WARNING_PATTERN.test(clause);
}

function stripSafetyWarningClauses(text: string): string {
  const actionable: string[] = [];
  for (const clause of text.split(/[.!?\n;]+/)) {
    if (!clause.trim()) continue;
    if (!isSafetyWarningClause(clause)) {
      actionable.push(clause);
      continue;
    }
    for (const segment of clause.split(SAFETY_WARNING_SEGMENT_SPLIT_REGEX)) {
      const trimmed = segment.trim();
      if (!trimmed || NEGATED_LIST_CONTINUATION_REGEX.test(trimmed)) continue;
      if (!isSafetyWarningClause(trimmed)) {
        actionable.push(trimmed);
      }
    }
  }
  return actionable.join(" ");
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
  const clauses = text.split(/[.!?\n;]+/);
  const isSafetyWarning = clauses.some((clause) => SAFETY_WARNING_PATTERN.test(clause));
  const nonWarningLower = stripSafetyWarningClauses(text).toLowerCase();
  const hasActiveRequest = /\b(geef|stuur|voer|vul|koop|maak over|send|share|enter|provide|buy|envoyez|partagez|saisissez|senden|teilen|eingeben)\b/i.test(nonWarningLower);

  if (/\b(paswoord|wachtwoord|pincode|pin code|itsme-code|itsme code|beveiligingscode|verificatiecode|sms-code|koppelcode|password|verification code|mot de passe|passwort)\b/i.test(lower)) {
    if (!isSafetyWarning || hasActiveRequest) {
      inferred.credential_request = true;
    }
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
