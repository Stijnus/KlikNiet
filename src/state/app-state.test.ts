import test from "node:test";
import assert from "node:assert/strict";
import { setLocale } from "../i18n/index";

void setLocale("nl");

import { reducer, initialState } from "./app-state-reducer";
import type { ScanResult, ScreenshotAsset } from "../domain/scan";
import { prepareLinkInput } from "../services/link-analysis";
import { preparePhoneInput } from "../services/phone-analysis";
import { createInitialScreenshotSignalSelection } from "../services/screenshot-analysis";
import { prepareMessageInput } from "../services/message-analysis";
import { prepareQrInput } from "../services/qr-analysis";
import { prepareEmailHeaderInput } from "../services/email-header-analysis";

function makeResult(overrides: Partial<ScanResult> = {}): ScanResult {
  return {
    kind: "link",
    risk: "low",
    headline: "Geen duidelijke waarschuwingssignalen",
    summary: "Op basis van onze controles lijkt deze link betrouwbaar.",
    reasons: [],
    recommendedActions: [],
    evidence: [],
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeScreenshotAsset(overrides: Partial<ScreenshotAsset> = {}): ScreenshotAsset {
  return {
    uri: "file:///tmp/test.png",
    fileName: "test.png",
    width: 1080,
    height: 1920,
    selectedAt: new Date().toISOString(),
    ...overrides,
  };
}

// --- Initial state ---

test("initial state has all 6 flows idle", () => {
  assert.equal(initialState.link.status, "idle");
  assert.equal(initialState.phone.status, "idle");
  assert.equal(initialState.screenshot.status, "idle");
  assert.equal(initialState.message.status, "idle");
  assert.equal(initialState.qr.status, "idle");
  assert.equal(initialState.emailHeader.status, "idle");
  assert.equal(initialState.activeKind, "link");
  assert.equal(initialState.lastCompletedKind, null);
});

// --- SET_ACTIVE_KIND ---

test("SET_ACTIVE_KIND changes activeKind", () => {
  const state = reducer(initialState, { type: "SET_ACTIVE_KIND", kind: "phone" });
  assert.equal(state.activeKind, "phone");
  assert.equal(state.link.status, "idle");
});

// --- Link flow state machine ---

test("link flow: idle → input → ready → validating → result", () => {
  let state = initialState;

  state = reducer(state, { type: "SET_LINK_RAW", input: prepareLinkInput("https://kbc.be/login") });
  assert.equal(state.link.status, "ready");
  assert.equal(state.activeKind, "link");
  assert.equal(state.link.input.normalized, "https://kbc.be/login");

  state = reducer(state, { type: "SET_LINK_VALIDATING" });
  assert.equal(state.link.status, "validating");
  assert.equal(state.link.error, null);

  const result = makeResult({ kind: "link" });
  state = reducer(state, { type: "SET_LINK_RESULT", result });
  assert.equal(state.link.status, "result");
  assert.equal(state.lastCompletedKind, "link");
  assert.deepEqual(state.link.result, result);
});

test("link flow: empty input stays idle", () => {
  const state = reducer(initialState, { type: "SET_LINK_RAW", input: prepareLinkInput("") });
  assert.equal(state.link.status, "idle");
});

test("link flow: SET_LINK_ERROR transitions to error", () => {
  let state = reducer(initialState, { type: "SET_LINK_RAW", input: prepareLinkInput("kbc.be") });
  state = reducer(state, { type: "SET_LINK_ERROR", error: "Netwerkfout" });
  assert.equal(state.link.status, "error");
  assert.equal(state.link.error, "Netwerkfout");
  assert.equal(state.link.input.validationError, "Netwerkfout");
});

test("link flow: clearing error preserves status but clears error text", () => {
  let state = reducer(initialState, { type: "SET_LINK_RAW", input: prepareLinkInput("kbc.be") });
  state = reducer(state, { type: "SET_LINK_ERROR", error: "Ongeldige link" });
  assert.equal(state.link.status, "error");
  assert.equal(state.link.error, "Ongeldige link");

  state = reducer(state, { type: "SET_LINK_ERROR", error: null });
  assert.equal(state.link.error, null);
  assert.equal(state.link.input.validationError, null);
});

test("link flow: new input clears previous result", () => {
  let state = reducer(initialState, { type: "SET_LINK_RAW", input: prepareLinkInput("kbc.be") });
  state = reducer(state, { type: "SET_LINK_VALIDATING" });
  state = reducer(state, { type: "SET_LINK_RESULT", result: makeResult() });
  assert.equal(state.link.status, "result");

  state = reducer(state, { type: "SET_LINK_RAW", input: prepareLinkInput("https://evil.com") });
  assert.equal(state.link.status, "ready");
  assert.equal(state.link.result, null);
});

// --- Phone flow state machine ---

test("phone flow: idle → ready → validating → result", () => {
  let state = initialState;

  state = reducer(state, { type: "SET_PHONE_RAW", input: preparePhoneInput("+32470123456") });
  assert.equal(state.phone.status, "ready");
  assert.equal(state.activeKind, "phone");

  state = reducer(state, { type: "SET_PHONE_VALIDATING" });
  assert.equal(state.phone.status, "validating");

  const result = makeResult({ kind: "phone" });
  state = reducer(state, { type: "SET_PHONE_RESULT", result });
  assert.equal(state.phone.status, "result");
  assert.equal(state.lastCompletedKind, "phone");
});

test("phone flow: SET_PHONE_ERROR transitions to error", () => {
  let state = reducer(initialState, { type: "SET_PHONE_RAW", input: preparePhoneInput("+32") });
  state = reducer(state, { type: "SET_PHONE_ERROR", error: "Ongeldig nummer" });
  assert.equal(state.phone.status, "error");
  assert.equal(state.phone.error, "Ongeldig nummer");
});

// --- Screenshot flow state machine ---

test("screenshot flow: idle → ready → validating → result", () => {
  let state = initialState;

  const asset = makeScreenshotAsset();
  state = reducer(state, { type: "SET_SCREENSHOT_ASSET", asset, signalSelections: createInitialScreenshotSignalSelection() });
  assert.equal(state.screenshot.status, "ready");
  assert.equal(state.activeKind, "screenshot");
  assert.deepEqual(state.screenshot.input.asset, asset);

  state = reducer(state, { type: "SET_SCREENSHOT_VALIDATING" });
  assert.equal(state.screenshot.status, "validating");

  const result = makeResult({ kind: "screenshot" });
  state = reducer(state, { type: "SET_SCREENSHOT_RESULT", result });
  assert.equal(state.screenshot.status, "result");
  assert.equal(state.lastCompletedKind, "screenshot");
});

test("screenshot flow: CLEAR_SCREENSHOT resets to idle", () => {
  let state = reducer(initialState, { type: "SET_SCREENSHOT_ASSET", asset: makeScreenshotAsset(), signalSelections: createInitialScreenshotSignalSelection() });
  assert.equal(state.screenshot.status, "ready");

  state = reducer(state, { type: "CLEAR_SCREENSHOT" });
  assert.equal(state.screenshot.status, "idle");
  assert.equal(state.screenshot.input.asset, null);
  assert.equal(state.screenshot.result, null);
  assert.equal(state.screenshot.permissionDeniedPermanently, false);
});

test("screenshot flow: TOGGLE_SCREENSHOT_SIGNAL flips a signal", () => {
  let state = reducer(initialState, { type: "SET_SCREENSHOT_ASSET", asset: makeScreenshotAsset(), signalSelections: createInitialScreenshotSignalSelection() });

  assert.equal(state.screenshot.input.signalSelections.credential_request, false);
  state = reducer(state, { type: "TOGGLE_SCREENSHOT_SIGNAL", signal: "credential_request" });
  assert.equal(state.screenshot.input.signalSelections.credential_request, true);

  state = reducer(state, { type: "TOGGLE_SCREENSHOT_SIGNAL", signal: "credential_request" });
  assert.equal(state.screenshot.input.signalSelections.credential_request, false);
});

test("screenshot flow: SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY sets flag", () => {
  const state = reducer(initialState, { type: "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY" });
  assert.equal(state.screenshot.permissionDeniedPermanently, true);
});

test("screenshot flow: SET_SCREENSHOT_ERROR clears result", () => {
  let state = reducer(initialState, { type: "SET_SCREENSHOT_ASSET", asset: makeScreenshotAsset(), signalSelections: createInitialScreenshotSignalSelection() });
  state = reducer(state, { type: "SET_SCREENSHOT_VALIDATING" });
  state = reducer(state, { type: "SET_SCREENSHOT_RESULT", result: makeResult({ kind: "screenshot" }) });
  assert.equal(state.screenshot.status, "result");

  state = reducer(state, { type: "SET_SCREENSHOT_ERROR", error: "Validatiefout" });
  assert.equal(state.screenshot.status, "error");
  assert.equal(state.screenshot.result, null);
});

// --- Message flow state machine ---

test("message flow: idle → ready → validating → result", () => {
  let state = initialState;

  state = reducer(state, { type: "SET_MESSAGE_RAW", input: prepareMessageInput("Hallo, hoe gaat het?", "sms") });
  assert.equal(state.message.status, "ready");
  assert.equal(state.activeKind, "message");

  state = reducer(state, { type: "SET_MESSAGE_VALIDATING" });
  assert.equal(state.message.status, "validating");

  const result = makeResult({ kind: "message" });
  state = reducer(state, { type: "SET_MESSAGE_RESULT", result });
  assert.equal(state.message.status, "result");
  assert.equal(state.lastCompletedKind, "message");
});

test("message flow: SET_MESSAGE_SOURCE changes source", () => {
  let state = reducer(initialState, { type: "SET_MESSAGE_RAW", input: prepareMessageInput("Hallo", "sms") });
  assert.equal(state.message.input.source, "sms");

  state = reducer(state, { type: "SET_MESSAGE_SOURCE", source: "whatsapp" });
  assert.equal(state.message.input.source, "whatsapp");
});

test("message flow: SET_MESSAGE_ERROR transitions to error", () => {
  let state = reducer(initialState, { type: "SET_MESSAGE_RAW", input: prepareMessageInput("Hallo", "sms") });
  state = reducer(state, { type: "SET_MESSAGE_ERROR", error: "Analysefout" });
  assert.equal(state.message.status, "error");
  assert.equal(state.message.error, "Analysefout");
});

// --- QR flow state machine ---

test("qr flow: idle → ready → validating → result", () => {
  let state = initialState;

  state = reducer(state, { type: "SET_QR_RAW", input: prepareQrInput("https://example.be/qr") });
  assert.equal(state.qr.status, "ready");
  assert.equal(state.activeKind, "qr");

  state = reducer(state, { type: "SET_QR_VALIDATING" });
  assert.equal(state.qr.status, "validating");

  const result = makeResult({ kind: "qr" });
  state = reducer(state, { type: "SET_QR_RESULT", result });
  assert.equal(state.qr.status, "result");
  assert.equal(state.lastCompletedKind, "qr");
});

test("qr flow: CLEAR_QR resets to idle", () => {
  let state = reducer(initialState, { type: "SET_QR_RAW", input: prepareQrInput("WIFI:S:net;T:WPA;P:pwd;;") });
  assert.equal(state.qr.status, "ready");

  state = reducer(state, { type: "CLEAR_QR" });
  assert.equal(state.qr.status, "idle");
  assert.equal(state.qr.input.raw, "");
  assert.equal(state.qr.result, null);
});

test("qr flow: SET_QR_ERROR transitions to error", () => {
  let state = reducer(initialState, { type: "SET_QR_RAW", input: prepareQrInput("test") });
  state = reducer(state, { type: "SET_QR_ERROR", error: "Scanfout" });
  assert.equal(state.qr.status, "error");
  assert.equal(state.qr.error, "Scanfout");
});

// --- Email header flow state machine ---

test("email header flow: idle → ready → validating → result", () => {
  let state = initialState;

  const raw = "From: test@example.com\nSubject: Test\nAuthentication-Results: pass";
  state = reducer(state, { type: "SET_EMAIL_HEADER_RAW", input: prepareEmailHeaderInput(raw) });
  assert.equal(state.emailHeader.status, "ready");
  assert.equal(state.activeKind, "email-header");

  state = reducer(state, { type: "SET_EMAIL_HEADER_VALIDATING" });
  assert.equal(state.emailHeader.status, "validating");

  const result = makeResult({ kind: "email-header" });
  state = reducer(state, { type: "SET_EMAIL_HEADER_RESULT", result });
  assert.equal(state.emailHeader.status, "result");
  assert.equal(state.lastCompletedKind, "email-header");
});

test("email header flow: empty input stays idle", () => {
  const state = reducer(initialState, { type: "SET_EMAIL_HEADER_RAW", input: prepareEmailHeaderInput("") });
  assert.equal(state.emailHeader.status, "idle");
});

test("email header flow: SET_EMAIL_HEADER_ERROR transitions to error", () => {
  let state = reducer(initialState, { type: "SET_EMAIL_HEADER_RAW", input: prepareEmailHeaderInput("From: test@example.com\nSubject: Test") });
  state = reducer(state, { type: "SET_EMAIL_HEADER_ERROR", error: "Parse fout" });
  assert.equal(state.emailHeader.status, "error");
  assert.equal(state.emailHeader.error, "Parse fout");
});

test("email header flow: clearing error preserves status but clears error text", () => {
  const raw = "From: test@example.com\nSubject: Test";
  let state = reducer(initialState, { type: "SET_EMAIL_HEADER_RAW", input: prepareEmailHeaderInput(raw) });
  state = reducer(state, { type: "SET_EMAIL_HEADER_ERROR", error: "Parse fout" });
  assert.equal(state.emailHeader.error, "Parse fout");

  state = reducer(state, { type: "SET_EMAIL_HEADER_ERROR", error: null });
  assert.equal(state.emailHeader.error, null);
  assert.equal(state.emailHeader.status, "error");
});

test("email header flow: new input clears previous result", () => {
  const raw = "From: test@example.com\nSubject: Test\nAuthentication-Results: pass";
  let state = reducer(initialState, { type: "SET_EMAIL_HEADER_RAW", input: prepareEmailHeaderInput(raw) });
  state = reducer(state, { type: "SET_EMAIL_HEADER_VALIDATING" });
  state = reducer(state, { type: "SET_EMAIL_HEADER_RESULT", result: makeResult({ kind: "email-header" }) });
  assert.equal(state.emailHeader.status, "result");

  state = reducer(state, { type: "SET_EMAIL_HEADER_RAW", input: prepareEmailHeaderInput("From: other@example.com\nSubject: Other") });
  assert.equal(state.emailHeader.status, "ready");
  assert.equal(state.emailHeader.result, null);
});

test("SET_EMAIL_HEADER_VALIDATING clears any previous email header error", () => {
  const raw = "From: test@example.com\nSubject: Test";
  let state = reducer(initialState, { type: "SET_EMAIL_HEADER_RAW", input: prepareEmailHeaderInput(raw) });
  state = reducer(state, { type: "SET_EMAIL_HEADER_ERROR", error: "Parse fout" });
  assert.equal(state.emailHeader.error, "Parse fout");

  state = reducer(state, { type: "SET_EMAIL_HEADER_VALIDATING" });
  assert.equal(state.emailHeader.error, null);
  assert.equal(state.emailHeader.status, "validating");
});

// --- Cross-flow isolation ---

test("flows are independent: setting link input does not affect phone", () => {
  let state = reducer(initialState, { type: "SET_PHONE_RAW", input: preparePhoneInput("+32470123456") });
  state = reducer(state, { type: "SET_LINK_RAW", input: prepareLinkInput("https://example.be") });

  assert.equal(state.link.status, "ready");
  assert.equal(state.phone.status, "ready");
  assert.equal(state.activeKind, "link");
  assert.equal(state.phone.input.raw, "+32470123456");
});

test("lastCompletedKind tracks the most recent completed flow", () => {
  let state = reducer(initialState, { type: "SET_PHONE_RAW", input: preparePhoneInput("+32470123456") });
  state = reducer(state, { type: "SET_PHONE_VALIDATING" });
  state = reducer(state, { type: "SET_PHONE_RESULT", result: makeResult({ kind: "phone" }) });
  assert.equal(state.lastCompletedKind, "phone");

  state = reducer(state, { type: "SET_LINK_RAW", input: prepareLinkInput("https://example.be") });
  state = reducer(state, { type: "SET_LINK_VALIDATING" });
  state = reducer(state, { type: "SET_LINK_RESULT", result: makeResult({ kind: "link" }) });
  assert.equal(state.lastCompletedKind, "link");
});

// --- Validating clears errors ---

test("SET_LINK_VALIDATING clears any previous link error", () => {
  let state = reducer(initialState, { type: "SET_LINK_RAW", input: prepareLinkInput("kbc.be") });
  state = reducer(state, { type: "SET_LINK_ERROR", error: "Netwerkfout" });
  assert.equal(state.link.error, "Netwerkfout");

  state = reducer(state, { type: "SET_LINK_VALIDATING" });
  assert.equal(state.link.error, null);
});

test("SET_PHONE_VALIDATING clears any previous phone error", () => {
  let state = reducer(initialState, { type: "SET_PHONE_RAW", input: preparePhoneInput("+32") });
  state = reducer(state, { type: "SET_PHONE_ERROR", error: "Ongeldig" });
  assert.equal(state.phone.error, "Ongeldig");

  state = reducer(state, { type: "SET_PHONE_VALIDATING" });
  assert.equal(state.phone.error, null);
});

// --- Edge cases ---

test("reducer does not mutate previous state", () => {
  const state1 = reducer(initialState, { type: "SET_LINK_RAW", input: prepareLinkInput("https://example.be") });
  const state2 = reducer(state1, { type: "SET_LINK_VALIDATING" });

  assert.notStrictEqual(state1, state2);
  assert.equal(state1.link.status, "ready");
  assert.equal(state2.link.status, "validating");
});

test("screenshot asset resets permissionDeniedPermanently", () => {
  let state = reducer(initialState, { type: "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY" });
  assert.equal(state.screenshot.permissionDeniedPermanently, true);

  state = reducer(state, { type: "SET_SCREENSHOT_ASSET", asset: makeScreenshotAsset(), signalSelections: createInitialScreenshotSignalSelection() });
  assert.equal(state.screenshot.permissionDeniedPermanently, false);
});

test("email header failure clears a previous low-risk result", () => {
  let state = reducer(initialState, {
    type: "SET_EMAIL_HEADER_RESULT",
    result: makeResult({ kind: "email-header", risk: "low" }),
  });
  state = reducer(state, { type: "SET_EMAIL_HEADER_VALIDATING" });
  state = reducer(state, { type: "SET_EMAIL_HEADER_ERROR", error: "Service unavailable" });
  assert.equal(state.emailHeader.status, "error");
  assert.equal(state.emailHeader.result, null);
});

test("replacing screenshot resets previous signals and SET_SCREENSHOT_SIGNAL is idempotent", () => {
  let state = reducer(initialState, { type: "SET_SCREENSHOT_ASSET", asset: makeScreenshotAsset() });
  state = reducer(state, { type: "SET_SCREENSHOT_SIGNAL", signal: "credential_request", value: true });
  state = reducer(state, { type: "SET_SCREENSHOT_SIGNAL", signal: "credential_request", value: true });
  assert.equal(state.screenshot.input.signalSelections.credential_request, true);

  state = reducer(state, { type: "SET_SCREENSHOT_ASSET", asset: makeScreenshotAsset({ fileName: "next.png" }) });
  assert.equal(state.screenshot.input.signalSelections.credential_request, false);
});

test("LOAD_HISTORY_RESULT resets prior draft input and error actions clear prior results", () => {
  let state = reducer(initialState, { type: "SET_LINK_RAW", input: prepareLinkInput("https://site-a.example") });
  state = reducer(state, { type: "SET_LINK_RESULT", result: makeResult({ kind: "link", risk: "low" }) });
  state = reducer(state, { type: "LOAD_HISTORY_RESULT", result: makeResult({ kind: "link", risk: "high_risk" }) });
  assert.equal(state.link.input.raw, "");
  assert.equal(state.link.result?.risk, "high_risk");

  state = reducer(state, { type: "SET_LINK_ERROR", error: "Failed" });
  assert.equal(state.link.result, null);
});
