import test from "node:test";
import assert from "node:assert/strict";
import { defaultConfig } from "../domain/config";
import { analyzeLinkWithReputation } from "./link-reputation-analysis";
import { prepareLinkInput } from "./link-analysis";
import { analyzeQr, prepareQrInput } from "./qr-analysis";
import { analyzeMessage, prepareMessageInput } from "./message-analysis";
import { submitReport } from "../repositories/remote/reports";

// All HTTP traffic is intercepted; these are deliberately non-production credentials.
process.env.EXPO_PUBLIC_SUPABASE_URL = "https://example.invalid";
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "test-key";
process.env.EXPO_PUBLIC_USE_REMOTE = "true";

test("remote phishing evidence reaches link, QR and message results", async (context) => {
  const calls: string[] = [];
  context.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.endsWith("threat-lookup")) return Response.json({ urlMatch: false, hostMatch: false, source: null, error: null });
    const data = url.endsWith("domain-age")
      ? { registeredDays: 1000, registrationDate: "2020-01-01", error: null }
      : { threats: ["SOCIAL_ENGINEERING"], error: null };
    return Response.json(data);
  });
  const url = "https://example.com";
  const result = await analyzeLinkWithReputation(prepareLinkInput(url), defaultConfig);
  assert.equal(result.risk, "high_risk");
  assert.equal(analyzeQr(prepareQrInput(url), defaultConfig, result).risk, "high_risk");
  assert.equal(analyzeMessage(prepareMessageInput(`Have a look: ${url}`, "sms"), defaultConfig, [result]).risk, "high_risk");
  assert.ok(calls.every((call) => !call.endsWith("virus-total")));
});

test("message results retain provider-unavailable warnings", () => {
  const message = prepareMessageInput("Please see https://example.com", "sms");
  const link = analyzeQr(prepareQrInput("https://example.com"));
  link.reasons.push({ id: "safe-browsing-unavailable", severity: "low", label: "Unavailable", detail: "Retry later" });
  const result = analyzeMessage(message, defaultConfig, [link]);
  assert.ok(result.reasons.some((reason) => reason.id === "safe-browsing-unavailable"));
});

test("reports submit through submit-report edge function and only confirm accepted responses", async (context) => {
  let status = 201;
  let body: unknown = { ok: true };
  let calls = 0;
  let lastUrl = "";
  context.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    calls++;
    lastUrl = String(input);
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });
  const result = analyzeQr(prepareQrInput("https://example.com"));
  assert.equal(await submitReport(result, "https://example.com"), true);
  assert.match(lastUrl, /\/functions\/v1\/submit-report$/);

  status = 201;
  body = { ok: false };
  assert.equal(await submitReport(result, "https://example.com"), false);

  status = 429;
  body = { error: "rate_limited" };
  assert.equal(await submitReport(result, "https://example.com"), false);

  status = 403;
  body = { message: "Rejected" };
  assert.equal(await submitReport(result, "https://example.com"), false);

  process.env.EXPO_PUBLIC_USE_REMOTE = "false";
  try {
    assert.equal(await submitReport(result, "https://example.com"), false);
    assert.equal(calls, 4);
  } finally {
    process.env.EXPO_PUBLIC_USE_REMOTE = "true";
  }
});

test("conditional VirusTotal lookup still enriches a locally suspicious URL", async (context) => {
  const calls: string[] = [];
  context.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.endsWith("domain-age")) return Response.json({ registeredDays: 1000, registrationDate: "2020-01-01", error: null });
    if (url.endsWith("safe-browsing")) return Response.json({ threats: [], error: null });
    return Response.json({ maliciousCount: 5, suspiciousCount: 0, totalVendors: 10, error: null });
  });
  const result = await analyzeLinkWithReputation(prepareLinkInput("http://example.com"), defaultConfig);
  assert.equal(result.risk, "high_risk");
  assert.ok(calls.some((call) => call.endsWith("virus-total")));
});

test("messages retain a link caution result instead of downgrading it to low", () => {
  const url = "http://example.com";
  const link = analyzeQr(prepareQrInput(url));
  assert.equal(link.risk, "caution");
  const result = analyzeMessage(prepareMessageInput(`See this: ${url}`, "sms"), defaultConfig, [link]);
  assert.equal(result.risk, "caution");
});

test("report network failure is not confirmed as success", async (context) => {
  context.mock.method(globalThis, "fetch", async () => { throw new Error("Offline"); });
  const result = analyzeQr(prepareQrInput("https://example.com"));
  assert.equal(await submitReport(result, "https://example.com"), false);
});


test("VirusTotal still checks a neutral URL when Safe Browsing is unavailable", async (context) => {
  const calls: string[] = [];
  context.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const url = String(input); calls.push(url);
    if (url.endsWith("domain-age")) return Response.json({ registeredDays: 1000, registrationDate: "2020-01-01", error: null });
    if (url.endsWith("safe-browsing")) return Response.json({ threats: [], error: "safe_browsing_unavailable" });
    return Response.json({ maliciousCount: 5, suspiciousCount: 0, totalVendors: 10, error: null });
  });
  const result = await analyzeLinkWithReputation(prepareLinkInput("https://example.com"), defaultConfig);
  assert.equal(result.risk, "high_risk");
  assert.ok(result.reasons.some((reason) => reason.id === "safe-browsing-unavailable"));
  assert.ok(calls.some((url) => url.endsWith("virus-total")));
});
