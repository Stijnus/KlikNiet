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
  const value = body[field];
  if (typeof value !== "string" || value.trim().length === 0) {
    return { ok: false, status: 400, error: "invalid_input" };
  }
  if (value.length > maxLength) {
    return { ok: false, status: 400, error: "payload_too_large" };
  }
  return { ok: true, value: value.trim() };
}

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

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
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
