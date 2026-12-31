import test from "node:test";
import assert from "node:assert/strict";
import { setLocale } from "../i18n/index";
import { defaultConfig } from "../domain/config";
import { analyzeMessage, prepareMessageInput } from "./message-analysis";
import { analyzeCombinedEml } from "./email-header-analysis";

void setLocale("nl");

test("prepareMessageInput extracts embedded phone numbers and flags high-risk numbers", () => {
  const input = prepareMessageInput(
    "Bel onmiddellijk +882 1300 900123 om de blokkering op te heffen.",
    "sms",
  );
  assert.ok((input.extractedPhones ?? []).length >= 1);
  const result = analyzeMessage(input, defaultConfig);
  assert.equal(result.risk, "high_risk");
  assert.ok(result.evidence.some((item) => item.label === "Nummers gevonden"));
});

test("analyzeCombinedEml combines header spoofing and body phishing signals", () => {
  const result = analyzeCombinedEml(
    "Dringend: uw Belfius rekening is geblokkeerd. Geef uw pincode door.",
    {
      spf: "fail",
      dkim: "fail",
      dmarc: "fail",
      fromDomain: "fake-bank.xyz",
      fromDisplayName: "Belfius",
      replyToDomain: "collector@evil.top",
      returnPathDomain: "evil.top",
      receivedCountries: [],
      xMailer: null,
      error: null,
    },
    defaultConfig,
  );
  assert.equal(result.kind, "email-header");
  assert.equal(result.risk, "high_risk");
  assert.ok(result.reasons.some((r) => r.id === "email-dmarc-fail"));
  assert.ok(result.reasons.some((r) => r.id === "credential_request"));
});

test("analyzeCombinedEml works cleanly even when remote header analysis is unavailable", () => {
  const result = analyzeCombinedEml(
    "Hoi mam, ik heb een nieuw nummer en kan mijn factuur niet betalen.",
    {
      spf: null,
      dkim: null,
      dmarc: null,
      fromDomain: null,
      fromDisplayName: null,
      replyToDomain: null,
      returnPathDomain: null,
      receivedCountries: [],
      xMailer: null,
      error: "email_header_unavailable",
    },
    defaultConfig,
  );
  assert.ok(result.risk === "suspicious" || result.risk === "high_risk");
});
