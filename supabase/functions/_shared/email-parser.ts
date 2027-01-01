import { isValidPublicIp } from "./ip-reputation.ts";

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
  receivedIps: string[];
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

function unfoldHeaders(rawHeaders: string): string {
  return rawHeaders.replace(/\r\n/g, "\n").replace(/\n[ \t]+/g, " ");
}

export function extractHeaderDomain(rawHeaders: string, headerName: string): string | null {
  const unfolded = unfoldHeaders(rawHeaders);
  const lineMatch = unfolded.match(new RegExp(`^${headerName}:(.*)$`, "im"));
  if (!lineMatch) return null;
  const angleMatches = [...lineMatch[1].matchAll(/<([^>]+)>/g)];
  const emailMatch =
    angleMatches.length > 0
      ? angleMatches[angleMatches.length - 1]
      : lineMatch[1].match(/\S+@\S+/);
  if (!emailMatch) return null;
  const email = (emailMatch[1] ?? emailMatch[0]).trim();
  const atIdx = email.lastIndexOf("@");
  if (atIdx < 0) return null;
  return email.slice(atIdx + 1).replace(/[>;,\s]+$/, "").trim().toLowerCase() || null;
}

export function extractDisplayName(rawHeaders: string): string | null {
  const unfolded = unfoldHeaders(rawHeaders);
  const lineMatch = unfolded.match(/^From:(.*)$/im);
  if (!lineMatch) return null;
  const bracketIdx = lineMatch[1].lastIndexOf("<");
  if (bracketIdx <= 0) return null;
  const rawName = lineMatch[1].slice(0, bracketIdx).trim().replace(/^["']+|["']+$/g, "").trim();
  return rawName.length > 0 ? rawName : null;
}

export function extractHeaderValue(rawHeaders: string, headerName: string): string | null {
  const unfolded = unfoldHeaders(rawHeaders);
  const match = unfolded.match(new RegExp(`^${headerName}:(.*)$`, "im"));
  return match ? match[1].trim() || null : null;
}

export function extractPublicRelayIps(rawHeaders: string): string[] {
  const unfolded = unfoldHeaders(rawHeaders);
  const receivedLines: string[] = [];
  const receivedRegex = /^Received:(.*)$/gim;
  let lineMatch: RegExpExecArray | null;
  while ((lineMatch = receivedRegex.exec(unfolded)) !== null) {
    receivedLines.push(lineMatch[1]);
  }

  // Earliest/originating relay hop is at the bottom of the Received chain.
  receivedLines.reverse();

  const seen = new Set<string>();
  const ips: string[] = [];
  const ipv4Regex = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
  const ipv6Regex = /(?:IPv6:|\[)([0-9a-fA-F:]{3,45})\]?/gi;

  for (const line of receivedLines) {
    // Prefer the `from ...` clause before ` by ` so receiving server IPs / MTA versions are ignored
    const fromClauseMatch = line.match(/^\s*from\b([\s\S]*?)(?:\s+by\b|$)/i);
    const segment = fromClauseMatch ? fromClauseMatch[1] : line;
    const candidates: string[] = [];
    const v4Matches = segment.match(ipv4Regex);
    if (v4Matches) candidates.push(...v4Matches);
    let v6Match: RegExpExecArray | null;
    ipv6Regex.lastIndex = 0;
    while ((v6Match = ipv6Regex.exec(segment)) !== null) {
      candidates.push(v6Match[1]);
    }
    for (const rawCandidate of candidates) {
      const candidate = rawCandidate.trim().toLowerCase();
      if (seen.has(candidate)) continue;
      if (!isValidPublicIp(candidate)) continue;
      seen.add(candidate);
      ips.push(candidate);
      if (ips.length >= 3) return ips;
    }
  }

  return ips;
}

export function parseEmailHeaders(rawHeaders: string): ParsedEmailHeaders {
  const unfolded = unfoldHeaders(rawHeaders);
  // Parse top-most Authentication-Results, falling back to ARC-Authentication-Results
  const authResultsMatch =
    unfolded.match(/^Authentication-Results:(.*)$/im) ??
    unfolded.match(/^ARC-Authentication-Results:(.*)$/im);
  const authBlock = authResultsMatch ? authResultsMatch[1] : "";

  function extractAuth(field: string): string | null {
    const m = authBlock.match(new RegExp(`(?:^|[\\s;])${field}=([a-z]+)`, "i"));
    return m ? m[1].toLowerCase() : null;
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
    receivedIps: extractPublicRelayIps(rawHeaders),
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
