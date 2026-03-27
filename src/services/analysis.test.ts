import test from "node:test";
import assert from "node:assert/strict";

import { analyzeLink, prepareLinkInput } from "./link-analysis";
import { analyzePhone, preparePhoneInput } from "./phone-analysis";
import {
  analyzeScreenshotChecklist,
  createInitialScreenshotSignalSelection,
  validateScreenshotInput,
} from "./screenshot-analysis";

test("link analysis marks official Belgian HTTPS domains as low risk", () => {
  const result = analyzeLink(prepareLinkInput("https://www.kbc.be/login"));
  assert.equal(result.risk, "low");
});

test("link analysis escalates suspicious shorteners and brand impersonation", () => {
  const shortenerResult = analyzeLink(prepareLinkInput("https://bit.ly/reset-bank"));
  const impersonationResult = analyzeLink(prepareLinkInput("http://secure-login-belfius-verify.com"));

  assert.equal(shortenerResult.risk, "suspicious");
  assert.equal(impersonationResult.risk, "high_risk");
});

test("link preparation rejects malformed URLs", () => {
  const input = prepareLinkInput("https://bad url");
  assert.ok(input.validationError);
});

test("phone analysis keeps regular Belgian mobile numbers low risk", () => {
  const result = analyzePhone(preparePhoneInput("+32 470 12 34 56"));
  assert.equal(result.risk, "low");
});

test("phone analysis flags unusual international or premium-like numbers", () => {
  const international = analyzePhone(preparePhoneInput("+255 700 123456"));
  const highRisk = analyzePhone(preparePhoneInput("+882 1300 900123"));

  assert.equal(international.risk, "caution");
  assert.equal(highRisk.risk, "high_risk");
});

test("phone preparation rejects malformed numbers", () => {
  const input = preparePhoneInput("12-abc");
  assert.ok(input.validationError);
});

test("screenshot validation requires an asset", () => {
  const validationError = validateScreenshotInput({
    asset: null,
    signalSelections: createInitialScreenshotSignalSelection(),
    validationError: null,
  });

  assert.ok(validationError);
});

test("screenshot analysis stays low without selected phishing signals", () => {
  const result = analyzeScreenshotChecklist({
    asset: {
      uri: "file:///tmp/screenshot.png",
      fileName: "screenshot.png",
      width: 1080,
      height: 1920,
      selectedAt: new Date().toISOString(),
    },
    signalSelections: createInitialScreenshotSignalSelection(),
    validationError: null,
  });

  assert.equal(result.risk, "low");
});

test("link preparation accepts clipboard-pasted URLs with implicit protocol", () => {
  const input = prepareLinkInput("belfius.be/login");
  assert.equal(input.validationError, null);
  assert.equal(input.hadImplicitProtocol, true);
  assert.ok(input.normalized.startsWith("https://"));
});

test("screenshot analysis becomes high risk when critical signals stack up", () => {
  const signalSelections = createInitialScreenshotSignalSelection();
  signalSelections.credential_request = true;
  signalSelections.payment_request = true;

  const result = analyzeScreenshotChecklist({
    asset: {
      uri: "file:///tmp/screenshot.png",
      fileName: "screenshot.png",
      width: 1080,
      height: 1920,
      selectedAt: new Date().toISOString(),
    },
    signalSelections,
    validationError: null,
  });

  assert.equal(result.risk, "high_risk");
});
