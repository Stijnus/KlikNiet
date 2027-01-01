import test from "node:test";
import assert from "node:assert/strict";
import { analyzeMessage, prepareMessageInput } from "./message-analysis";
import { buildThreatFeedReasons, buildThreatFeedEvidence, isSharedHostOrShortener } from "./url-reputation";
import { isAuthorizedSyncRequest } from "../../supabase/functions/_shared/hardening";

test("message analysis does not flag '20 cm breed' as brand impersonation", () => {
  const input = prepareMessageInput("De kast is 20 cm breed en staat klaar om op te halen.", "sms");
  const result = analyzeMessage(input);
  assert.equal(result.risk, "low");
  assert.equal(result.reasons.some((r) => r.id === "brand_impersonation"), false);
});

test("message analysis still flags Christelijke Mutualiteit / cm.be", () => {
  const input = prepareMessageInput("Dringend bericht van Christelijke Mutualiteit over uw terugbetaling.", "sms");
  const result = analyzeMessage(input);
  assert.ok(result.reasons.some((r) => r.id === "brand_impersonation"));
});

test("threat feed suppresses hostMatch false positives on shared hosting and shorteners", () => {
  assert.equal(isSharedHostOrShortener("sites.google.com"), true);
  assert.equal(isSharedHostOrShortener("my-app.pages.dev"), true);
  assert.equal(isSharedHostOrShortener("evil-bank.top"), false);

  const sharedHostResult = {
    urlMatch: false,
    hostMatch: true,
    source: "openphish",
    error: null,
    hostname: "sites.google.com",
  };
  assert.deepEqual(buildThreatFeedReasons(sharedHostResult), []);
  assert.equal(buildThreatFeedEvidence(sharedHostResult), null);

  const exactSharedResult = { ...sharedHostResult, urlMatch: true };
  assert.equal(buildThreatFeedReasons(exactSharedResult)[0]?.severity, "high_risk");
  assert.ok(buildThreatFeedEvidence(exactSharedResult));
});

test("isAuthorizedSyncRequest allows service_role or valid x-cron-secret and rejects anon/missing", () => {
  const serviceKey = "service-role-secret-value";
  const cronSecret = "very-long-random-cron-secret-123";

  assert.equal(
    isAuthorizedSyncRequest(new Request("https://x", { headers: { Authorization: "Bearer anon-jwt" } }), serviceKey, cronSecret),
    false,
  );
  assert.equal(
    isAuthorizedSyncRequest(new Request("https://x"), serviceKey, cronSecret),
    false,
  );
  assert.equal(
    isAuthorizedSyncRequest(new Request("https://x", { headers: { Authorization: `Bearer ${serviceKey}` } }), serviceKey, cronSecret),
    true,
  );
  assert.equal(
    isAuthorizedSyncRequest(new Request("https://x", { headers: { "x-cron-secret": cronSecret } }), serviceKey, cronSecret),
    true,
  );
  assert.equal(
    isAuthorizedSyncRequest(new Request("https://x", { headers: { "x-cron-secret": "short" } }), serviceKey, "short"),
    false,
  );
});
