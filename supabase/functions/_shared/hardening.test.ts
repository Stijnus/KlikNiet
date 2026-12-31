import test from "node:test";
import assert from "node:assert/strict";
import { jsonResponse, errorResponse, validateStringField, getClientIp, checkClientRateLimit } from "./hardening";

test("browser clients can read success and error responses", async () => {
  for (const response of [jsonResponse({ ok: true }), errorResponse("invalid_input", 400)]) {
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
    assert.ok(await response.json());
  }
});

test("backend validation rejects empty and oversized fields", () => {
  assert.equal(validateStringField({ url: " " }, "url", 10).ok, false);
  assert.equal(validateStringField({ url: "a".repeat(11) }, "url", 10).ok, false);
  assert.deepEqual(validateStringField({ url: " ok " }, "url", 10), { ok: true, value: "ok" });
});

test("getClientIp prefers cf-connecting-ip, then first x-forwarded-for, then x-real-ip", () => {
  assert.equal(
    getClientIp(new Request("https://example.invalid", { headers: { "cf-connecting-ip": "1.2.3.4", "x-forwarded-for": "5.6.7.8, 9.10.11.12" } })),
    "1.2.3.4",
  );
  assert.equal(
    getClientIp(new Request("https://example.invalid", { headers: { "x-forwarded-for": "5.6.7.8, 9.10.11.12" } })),
    "5.6.7.8",
  );
  assert.equal(
    getClientIp(new Request("https://example.invalid", { headers: { "x-real-ip": "13.14.15.16" } })),
    "13.14.15.16",
  );
  assert.equal(getClientIp(new Request("https://example.invalid")), "unknown");
});

test("checkClientRateLimit isolates IPs while enforcing global cap", () => {
  const fn = `test-rate-${Date.now()}`;
  const reqA = new Request("https://example.invalid", { headers: { "cf-connecting-ip": "10.0.0.1" } });
  const reqB = new Request("https://example.invalid", { headers: { "cf-connecting-ip": "10.0.0.2" } });
  const reqC = new Request("https://example.invalid", { headers: { "cf-connecting-ip": "10.0.0.3" } });

  assert.equal(checkClientRateLimit(reqA, fn, 2, 3, 60_000).allowed, true);
  assert.equal(checkClientRateLimit(reqA, fn, 2, 3, 60_000).allowed, true);
  // IP A hits per-IP limit (2)
  assert.equal(checkClientRateLimit(reqA, fn, 2, 3, 60_000).allowed, false);
  // IP B is NOT blocked by IP A
  assert.equal(checkClientRateLimit(reqB, fn, 2, 3, 60_000).allowed, true);
  // IP C hits the global cap (3 total allowed requests across IPs)
  assert.equal(checkClientRateLimit(reqC, fn, 2, 3, 60_000).allowed, false);
});
