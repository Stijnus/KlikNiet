export interface EdgeFunctionContext {
  functionName: string;
  requestId: string;
}

export function createRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function log(level: "info" | "warn" | "error", message: string, data?: Record<string, unknown>) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...data,
  };
  if (level === "error") console.error(JSON.stringify(entry));
  else console.log(JSON.stringify(entry));
}

export type ValidatedBody<T> =
  | { ok: true; value: T }
  | { ok: false; status: number; error: string };

export function validateStringField(
  body: Record<string, unknown>,
  field: string,
  maxLength: number,
): ValidatedBody<string> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, error: "invalid_input" };
  }
  const value = body[field];
  if (typeof value !== "string" || value.trim().length === 0) {
    return { ok: false, status: 400, error: "invalid_input" };
  }
  if (value.length > maxLength) {
    return { ok: false, status: 400, error: "payload_too_large" };
  }
  return { ok: true, value: value.trim() };
}

export const CORS_ALLOW_HEADERS = "Content-Type, Authorization, apikey, x-client-info";

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}

export function errorResponse(error: string, status: number, detail?: string): Response {
  return jsonResponse({ error, detail: detail ?? null }, status);
}

// Simple in-memory rate limiter (resets on cold start — good enough for beta)
const requestCounts = new Map<string, { count: number; resetAt: number }>();

function pruneExpiredRateLimits(now: number) {
  if (requestCounts.size <= 1000) return;
  for (const [key, entry] of requestCounts) {
    if (now > entry.resetAt) {
      requestCounts.delete(key);
    }
  }
}

export function getClientIp(req: Request): string {
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  pruneExpiredRateLimits(now);
  const entry = requestCounts.get(key);

  if (!entry || now > entry.resetAt) {
    requestCounts.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  entry.count++;
  if (entry.count > maxRequests) {
    const retryAfterSec = Math.ceil((entry.resetAt - now) / 1000);
    return { allowed: false, retryAfterSec };
  }

  return { allowed: true, retryAfterSec: 0 };
}

export function checkClientRateLimit(
  req: Request,
  fnName: string,
  perIpMax: number,
  globalMax: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const ip = getClientIp(req);
  const ipResult = checkRateLimit(`${fnName}:ip:${ip}`, perIpMax, windowMs);
  if (!ipResult.allowed) {
    return ipResult;
  }
  return checkRateLimit(`${fnName}:global`, globalMax, windowMs);
}

export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  const maxLen = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

export function isAuthorizedSyncRequest(
  req: Request,
  serviceRoleKey: string | undefined,
  cronSecret: string | undefined,
): boolean {
  const authHeader = req.headers.get("Authorization") ?? "";
  if (serviceRoleKey && constantTimeEqual(authHeader, `Bearer ${serviceRoleKey}`)) {
    return true;
  }
  const secretHeader = req.headers.get("x-cron-secret") ?? "";
  if (cronSecret && cronSecret.length >= 16 && secretHeader && constantTimeEqual(secretHeader, cronSecret)) {
    return true;
  }
  return false;
}
