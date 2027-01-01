import type { MessageSource } from "../domain/scan";

export interface WhatsAppParsedMessage {
  timestamp: string;
  sender: string;
  body: string;
}

export type ClassifiedInput =
  | { kind: "link"; value: string }
  | { kind: "phone"; value: string }
  | { kind: "email-header"; value: string }
  | { kind: "eml"; headers: string; body: string; subject: string | null; from: string | null }
  | { kind: "whatsapp-export"; raw: string; messages: WhatsAppParsedMessage[]; combinedBody: string }
  | { kind: "message"; value: string; suggestedSource: MessageSource };

const URL_ONLY_REGEX = /^(?:https?:\/\/[^\s]+|www\.[^\s]+|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:be|nl|lu|com|org|net|eu|de|fr|io|dev|app|info|xyz|top|click|cfd|sbs|shop|online|site|icu|vip|buzz|cc)(?:[/?#][^\s]*)?)$/i;

const PHONE_ONLY_REGEX = /^[+(\d][\d\s().\/-]{5,24}\d$/;

const HEADER_LINE_REGEX = /^(?:Authentication-Results|ARC-Authentication-Results|ARC-Seal|ARC-Message-Signature|Delivered-To|X-Received|X-Original-To|Received|Return-Path|DKIM-Signature|From|To|Reply-To|Subject|Date|Message-ID|X-Mailer|MIME-Version|Content-Type|Received-SPF):/i;

const WHATSAPP_LINE_REGEX = /^\[?(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}[, ]+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\]?(?:\s*-\s*|\s+)([^:\n]{1,60}):\s*(.+)$/;

const WHATSAPP_SYSTEM_LINE_REGEX = /^\[?\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}[, ]+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?\]?(?:\s*-\s*|\s+)/;

const PHONE_IN_TEXT_REGEX = /(?<![A-Za-z0-9])(?:\+|00)\d{1,3}[\s.-]?(?:\(0\))?[\d\s().-]{6,15}\d|\b0\d(?:[\s./-]?\d){7,9}\b/g;

function countDigits(value: string): number {
  return (value.match(/\d/g) ?? []).length;
}

function isSingleLink(text: string): boolean {
  if (/\s/.test(text)) return false;
  return URL_ONLY_REGEX.test(text);
}

function isSinglePhone(text: string): boolean {
  if (/\n/.test(text) || /[a-zA-Z]/.test(text)) return false;
  if (!PHONE_ONLY_REGEX.test(text)) return false;
  const digits = countDigits(text);
  return digits >= 7 && digits <= 15;
}

function parseWhatsAppExport(text: string): WhatsAppParsedMessage[] | null {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/[\u200E\u200F\u202A-\u202E\uFEFF]/g, "").trim())
    .filter(Boolean);
  if (lines.length < 2) return null;
  const messages: WhatsAppParsedMessage[] = [];
  for (const line of lines) {
    const match = line.match(WHATSAPP_LINE_REGEX);
    if (match) {
      messages.push({
        timestamp: match[1].trim(),
        sender: match[2].trim(),
        body: match[3].trim(),
      });
    } else if (messages.length > 0) {
      messages[messages.length - 1].body += `\n${line}`;
    } else if (WHATSAPP_SYSTEM_LINE_REGEX.test(line)) {
      // Skip leading WhatsApp system/encryption notice lines.
      continue;
    } else {
      return null;
    }
  }
  return messages.length >= 2 ? messages : null;
}

function countHeaderLines(block: string): number {
  const lines = block.split(/\r?\n/);
  let count = 0;
  let sawAnyHeader = false;
  for (const line of lines) {
    if (!line.trim()) break;
    if (HEADER_LINE_REGEX.test(line)) {
      count += 1;
      sawAnyHeader = true;
    } else if (/^[ \t]+\S/.test(line) && sawAnyHeader) {
      // RFC 5322 folded header continuation
      continue;
    } else if (/^[A-Za-z][A-Za-z0-9-]*:\s*/.test(line)) {
      // Allow other valid RFC 5322 headers (e.g., X-*, List-Unsubscribe, etc.)
      sawAnyHeader = true;
      continue;
    } else {
      break;
    }
  }
  return count;
}

function extractHeaderField(headers: string, name: string): string | null {
  const match = headers.match(new RegExp(`^${name}:\\s*(.+)$`, "im"));
  return match ? match[1].trim() : null;
}

export function splitRawEml(raw: string): { headers: string; body: string; subject: string | null; from: string | null } | null {
  const trimmed = raw.trim();
  const sepMatch = trimmed.match(/\r?\n\r?\n/);
  if (!sepMatch || sepMatch.index === undefined) return null;
  const headers = trimmed.slice(0, sepMatch.index).trim();
  const body = trimmed.slice(sepMatch.index + sepMatch[0].length).trim();
  if (!body || countHeaderLines(headers) < 2) return null;
  return {
    headers,
    body,
    subject: extractHeaderField(headers, "Subject"),
    from: extractHeaderField(headers, "From"),
  };
}

export function inferMessageSource(text: string): MessageSource {
  const lower = text.toLowerCase();
  if (
    WHATSAPP_LINE_REGEX.test(text) ||
    /\b(whatsapp|wa\.me|hoi mam|hoi pap|hallo mama|nieuw nummer|koppelcode|8-cijferige code|ghost pairing|nouveau numéro|neue nummer)\b/i.test(lower)
  ) {
    return "whatsapp";
  }
  if (
    /^(?:subject|onderwerp|objet|betreff|from|van|de|von):/im.test(text) ||
    (/\b(geachte|beste|bonjour|cher|hallo|dear)\b/i.test(lower) && /\b(met vriendelijke groeten|groeten|cordialement|kind regards|mit freundlichen grüßen)\b/i.test(lower))
  ) {
    return "email";
  }
  if (/\bmessenger\b/i.test(lower)) {
    return "messenger";
  }
  return "sms";
}

export function extractPhoneNumbers(text: string): string[] {
  const matches = text.match(PHONE_IN_TEXT_REGEX) ?? [];
  const unique = new Set<string>();
  for (const raw of matches) {
    const cleaned = raw.trim().replace(/[.,;:!?)]+$/, "");
    const digits = countDigits(cleaned);
    if (digits < 8 || digits > 15) continue;
    // Skip ISO-like dates (e.g. 2026-12-31)
    if (/^\d{4}[-/.]\d{2}[-/.]\d{2}$/.test(cleaned)) continue;
    // Skip IBAN fragments (digits immediately preceded by letters checked by regex)
    unique.add(cleaned);
  }
  return [...unique];
}

export function classifyScanInput(raw: string): ClassifiedInput {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { kind: "message", value: "", suggestedSource: "sms" };
  }

  const eml = splitRawEml(trimmed);
  if (eml) {
    return { kind: "eml", ...eml };
  }

  if (countHeaderLines(trimmed) >= 2) {
    return { kind: "email-header", value: trimmed };
  }

  const waMessages = parseWhatsAppExport(trimmed);
  if (waMessages) {
    return {
      kind: "whatsapp-export",
      raw: trimmed,
      messages: waMessages,
      combinedBody: waMessages.map((m) => m.body).join("\n"),
    };
  }

  if (isSingleLink(trimmed)) {
    return { kind: "link", value: trimmed };
  }

  if (isSinglePhone(trimmed)) {
    return { kind: "phone", value: trimmed };
  }

  return {
    kind: "message",
    value: trimmed,
    suggestedSource: inferMessageSource(trimmed),
  };
}
