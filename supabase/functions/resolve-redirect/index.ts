import {
  createRequestId,
  log,
  validateStringField,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
} from "../_shared/hardening.ts";

const MAX_HOPS = 5;
const TOTAL_TIMEOUT_MS = 4000;

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const nums: number[] = [];
  for (const part of [m[1], m[2], m[3], m[4]]) {
    if (part.length > 1 && part.startsWith("0")) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

function isBlockedIpv4(a: number, b: number, c: number): boolean {
  return (
    a === 0 ||
    a === 10 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT RFC 6598
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function parseIpv6Groups(normalized: string): number[] | null {
  if (!normalized || normalized.length > 45 || !normalized.includes(":")) return null;
  if (normalized.includes(":::")) return null;
  if ((normalized.startsWith(":") && !normalized.startsWith("::")) ||
      (normalized.endsWith(":") && !normalized.endsWith("::"))) {
    return null;
  }
  const dblParts = normalized.split("::");
  if (dblParts.length > 2) return null;
  const parseSide = (side: string, allowIpv4Tail: boolean): number[] | null => {
    if (!side) return [];
    const tokens = side.split(":");
    const out: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (!token) return null;
      if (allowIpv4Tail && i === tokens.length - 1 && token.includes(".")) {
        const octets = parseIpv4Octets(token);
        if (!octets) return null;
        out.push((octets[0] << 8) | octets[1]);
        out.push((octets[2] << 8) | octets[3]);
        continue;
      }
      if (!/^[0-9a-f]{1,4}$/.test(token)) return null;
      out.push(Number.parseInt(token, 16));
    }
    return out;
  };
  if (dblParts.length === 1) {
    const groups = parseSide(dblParts[0], true);
    return groups && groups.length === 8 ? groups : null;
  }
  const left = parseSide(dblParts[0], false);
  const right = parseSide(dblParts[1], true);
  if (!left || !right) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

export function isBlockedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase().replace(/^\[|\]$/g, "");
  const v4 = parseIpv4Octets(normalized);
  if (v4) {
    return isBlockedIpv4(v4[0], v4[1], v4[2]);
  }

  if (normalized.includes(":")) {
    const g = parseIpv6Groups(normalized);
    if (!g) return true;
    const isZeroPrefix = g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0;
    if (isZeroPrefix && g[5] === 0 && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true;
    if (isZeroPrefix && g[5] === 0xffff) {
      return isBlockedIpv4((g[6] >> 8) & 0xff, g[6] & 0xff, (g[7] >> 8) & 0xff);
    }
    if (isZeroPrefix && g[5] === 0) return true;
    if (g[0] === 0x0064 && g[1] === 0xff9b && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0) return true;
    if ((g[0] & 0xfe00) === 0xfc00) return true;
    if ((g[0] & 0xffc0) === 0xfe80) return true;
    if ((g[0] & 0xffc0) === 0xfec0) return true;
    if ((g[0] & 0xff00) === 0xff00) return true;
    if (g[0] === 0x2001 && g[1] === 0x0db8) return true;
    if (g[0] === 0x2002) return true;
    return false;
  }

  return false;
}

export function isBlockedTarget(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return true;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return true;
  }
  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || !host.includes(".")) return true;
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return true;
  // Block IPv6 literals
  if (host.startsWith("[") || host.includes(":")) return true;

  // Block private, loopback, CGNAT, link-local, metadata, and unspecified IPv4 addresses
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return isBlockedIp(host);
  }
  return false;
}

async function resolvesToBlockedIp(rawUrl: string): Promise<boolean> {
  if (typeof Deno?.resolveDns !== "function") {
    return false;
  }
  let host: string;
  try {
    host = new URL(rawUrl).hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return true;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return isBlockedIp(host);
  }

  const [v4, v6] = await Promise.allSettled([
    Deno.resolveDns(host, "A"),
    Deno.resolveDns(host, "AAAA"),
  ]);

  const records = [
    ...(v4.status === "fulfilled" ? v4.value : []),
    ...(v6.status === "fulfilled" ? v6.value : []),
  ];

  if (records.length === 0) {
    return true;
  }

  return records.some((ip) => isBlockedIp(ip));
}

Deno.serve(async (req) => {
  const requestId = createRequestId();

  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
      },
    });
  }

  if (req.method !== "POST") {
    return errorResponse("method_not_allowed", 405);
  }

  const rate = checkClientRateLimit(req, "resolve-redirect", 30, 120, 60_000);
  if (!rate.allowed) {
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  try {
    const body = await req.json();
    const validated = validateStringField(body, "url", 2048);
    if (!validated.ok) {
      return errorResponse(validated.error, validated.status);
    }

    if (isBlockedTarget(validated.value) || await resolvesToBlockedIp(validated.value)) {
      return errorResponse("blocked_target", 400);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TOTAL_TIMEOUT_MS);

    let current = validated.value;
    let hops = 0;

    try {
      while (hops < MAX_HOPS) {
        if (isBlockedTarget(current) || await resolvesToBlockedIp(current)) {
          return jsonResponse({ finalUrl: null, hops, error: "blocked_redirect_target" }, 200);
        }

        let res = await fetch(current, {
          method: "HEAD",
          redirect: "manual",
          signal: controller.signal,
          headers: { "User-Agent": "KlikNiet/1.0 link inspector" },
        });
        await res.body?.cancel().catch(() => {});

        if (res.status === 405 || res.status === 403) {
          res = await fetch(current, {
            method: "GET",
            redirect: "manual",
            signal: controller.signal,
            headers: { "User-Agent": "KlikNiet/1.0 link inspector" },
          });
          await res.body?.cancel().catch(() => {});
        }

        const location = res.headers.get("location");
        if (res.status >= 300 && res.status < 400 && location) {
          const next = new URL(location, current).toString();
          if (isBlockedTarget(next) || await resolvesToBlockedIp(next)) {
            return jsonResponse({ finalUrl: null, hops: hops + 1, error: "blocked_redirect_target" }, 200);
          }
          current = next;
          hops++;
          continue;
        }
        break;
      }
    } finally {
      clearTimeout(timeout);
    }

    log("info", "resolve-redirect complete", { requestId, hops });
    return jsonResponse({ finalUrl: current, hops, error: null }, 200);
  } catch (e) {
    log("warn", "resolve-redirect failed", { requestId, error: String(e) });
    return jsonResponse({ finalUrl: null, hops: 0, error: "redirect_unavailable" }, 200);
  }
});
