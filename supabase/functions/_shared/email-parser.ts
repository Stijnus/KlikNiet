export type SpfValue = "pass" | "fail" | "softfail" | "neutral" | "none" | null;
export type DkimValue = "pass" | "fail" | "none" | null;
export type DmarcValue = "pass" | "fail" | "none" | null;

export interface ParsedEmailHeaders {
  spf: SpfValue;
  dkim: DkimValue;
  dmarc: DmarcValue;
  fromDomain: string | null;
  fromDisplayName: string | null;
  replyToDomain: string | null;
  returnPathDomain: string | null;
  subject: string | null;
  receivedCountries: string[];
  xMailer: string | null;
}

const VALID_SPF: SpfValue[] = ["pass", "fail", "softfail", "neutral", "none"];
const VALID_DKIM: DkimValue[] = ["pass", "fail", "none"];
const VALID_DMARC: DmarcValue[] = ["pass", "fail", "none"];

export function splitRawEmail(raw: string): { headers: string; body: string } {
  const normalized = raw.replace(/\r\n/g, "\n");
  const idx = normalized.indexOf("\n\n");
  if (idx === -1) {
    return { headers: normalized.trim(), body: "" };
  }
  return {
    headers: normalized.slice(0, idx).trim(),
    body: normalized.slice(idx + 2).trim(),
  };
}

export function extractHeaderDomain(rawHeaders: string, headerName: string): string | null {
  const lineMatch = rawHeaders.match(new RegExp(`^${headerName}:(.*)$`, "im"));
  if (!lineMatch) return null;
  const emailMatch = lineMatch[1].match(/<([^>]+)>/) || lineMatch[1].match(/\S+@\S+/);
  if (!emailMatch) return null;
  const email = (emailMatch[1] ?? emailMatch[0]).trim();
  const atIdx = email.lastIndexOf("@");
  if (atIdx < 0) return null;
  return email.slice(atIdx + 1).replace(/[>;,\s]+$/, "").trim().toLowerCase() || null;
}

export function extractDisplayName(rawHeaders: string): string | null {
  const lineMatch = rawHeaders.match(/^From:(.*)$/im);
  if (!lineMatch) return null;
  const bracketIdx = lineMatch[1].indexOf("<");
  if (bracketIdx <= 0) return null;
  const rawName = lineMatch[1].slice(0, bracketIdx).trim().replace(/^["']+|["']+$/g, "").trim();
  return rawName.length > 0 ? rawName : null;
}

export function extractHeaderValue(rawHeaders: string, headerName: string): string | null {
  const match = rawHeaders.match(new RegExp(`^${headerName}:(.*)$`, "im"));
  return match ? match[1].trim() || null : null;
}

export function parseEmailHeaders(rawHeaders: string): ParsedEmailHeaders {
  // Parse top-most Authentication-Results, falling back to ARC-Authentication-Results
  const authResultsMatch =
    rawHeaders.match(/^Authentication-Results:[^\n]*(?:\n[ \t][^\n]*)*/im) ??
    rawHeaders.match(/^ARC-Authentication-Results:[^\n]*(?:\n[ \t][^\n]*)*/im);
  const authBlock = authResultsMatch ? authResultsMatch[0] : "";

  function extractAuth(field: string): string | null {
    const m = authBlock.match(new RegExp(`${field}=(\\S+)`, "i"));
    return m ? m[1].toLowerCase().replace(/;$/, "") : null;
  }

  const spfRaw = extractAuth("spf");
  const dkimRaw = extractAuth("dkim");
  const dmarcRaw = extractAuth("dmarc");

  return {
    spf: VALID_SPF.includes(spfRaw as SpfValue) ? (spfRaw as SpfValue) : null,
    dkim: VALID_DKIM.includes(dkimRaw as DkimValue) ? (dkimRaw as DkimValue) : null,
    dmarc: VALID_DMARC.includes(dmarcRaw as DmarcValue) ? (dmarcRaw as DmarcValue) : null,
    fromDomain: extractHeaderDomain(rawHeaders, "From"),
    fromDisplayName: extractDisplayName(rawHeaders),
    replyToDomain: extractHeaderDomain(rawHeaders, "Reply-To"),
    returnPathDomain: extractHeaderDomain(rawHeaders, "Return-Path"),
    subject: extractHeaderValue(rawHeaders, "Subject"),
    receivedCountries: [],
    xMailer: extractHeaderValue(rawHeaders, "X-Mailer"),
  };
}

export function extractInboxTokenFromAddress(address: string | null | undefined): string | null {
  if (!address) return null;
  const match = address.match(/(?:^|[<\s,])(?:scan|check)\+([a-zA-Z0-9_-]{16,64})@/i);
  return match ? match[1] : null;
}

export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyHmacSha256Hex(
  secret: string,
  payload: string,
  signatureHeader: string,
): Promise<boolean> {
  const provided = signatureHeader.trim().replace(/^sha256=/i, "").toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(provided)) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const expected = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (expected.length !== provided.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  return diff === 0;
}
