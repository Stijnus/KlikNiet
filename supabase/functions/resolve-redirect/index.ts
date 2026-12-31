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

export function isBlockedIp(ip: string): boolean {
  const normalized = ip.toLowerCase().replace(/^\[|\]$/g, "");
  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
  if (normalized.startsWith("::ffff:")) {
    return isBlockedIp(normalized.slice(7));
  }

  const ipv4 = normalized.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    const c = Number(ipv4[3]);
    const d = Number(ipv4[4]);
    if (a > 255 || b > 255 || c > 255 || d > 255) return true;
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

  if (normalized.includes(":")) {
    return (
      normalized === "::" ||
      normalized === "::1" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe8") ||
      normalized.startsWith("fe9") ||
      normalized.startsWith("fea") ||
      normalized.startsWith("feb") ||
      normalized.startsWith("ff")
    );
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
    return false;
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
