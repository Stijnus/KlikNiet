import test from "node:test";
import assert from "node:assert/strict";
import { buildOfflineRulePack, evaluateProactiveSnippet } from "./proactive-rules";

test("buildOfflineRulePack produces country-aware Benelux rule packs", () => {
  const be = buildOfflineRulePack("BE");
  const nl = buildOfflineRulePack("NL");
  assert.ok(be.trustedDomains.includes("belfius.be"));
  assert.ok(nl.trustedDomains.includes("digid.nl"));
  assert.ok(be.suspiciousTlds.includes(".xyz"));
});

test("evaluateProactiveSnippet flags high-risk SMS/WhatsApp phishing locally", () => {
  const scam = evaluateProactiveSnippet(
    "Hoi mam, nieuw nummer! Kan je dringend 1200 euro overschrijven?",
    "BE",
  );
  assert.equal(scam.isHighRisk, true);
  assert.ok(scam.score >= 3);
  assert.ok(scam.matchedRules.includes("impersonation"));

  const smsLink = evaluateProactiveSnippet(
    "Dringend: uw rekening is geblokkeerd. Bevestig via https://belfius-check.xyz/login",
    "BE",
  );
  assert.equal(smsLink.isHighRisk, true);
  assert.ok(smsLink.matchedRules.includes("suspicious_tld"));
});

test("evaluateProactiveSnippet keeps benign everyday messages quiet", () => {
  const benign = evaluateProactiveSnippet("Hey, kom je vanavond eten om 19u?", "BE");
  assert.equal(benign.isHighRisk, false);
  assert.equal(benign.score, 0);
});

test("evaluateProactiveSnippet detects uppercase HTTPS URLs and trailing punctuation", () => {
  const upper = evaluateProactiveSnippet("Dringend check HTTPS://evil.xyz/login!", "BE");
  assert.equal(upper.isHighRisk, true);
  assert.ok(upper.matchedRules.includes("suspicious_tld"));

  const trailingDot = evaluateProactiveSnippet("Dringend check https://evil.xyz.", "BE");
  assert.equal(trailingDot.isHighRisk, true);
  assert.ok(trailingDot.matchedRules.includes("suspicious_tld"));
});
