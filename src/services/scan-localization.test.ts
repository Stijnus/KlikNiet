import test from "node:test";
import assert from "node:assert/strict";
import { setLocale, t } from "../i18n/index";
import type { ScanResult } from "../domain/scan";
import { getLocalizedScanHeadline, getLocalizedScanSummary } from "./scan-localization";

function makeResult(overrides: Partial<ScanResult>): ScanResult {
  return {
    kind: "link",
    risk: "high_risk",
    headline: "Old saved English headline",
    summary: "Old saved English summary",
    reasons: [],
    recommendedActions: [],
    evidence: [],
    createdAt: "2027-01-01T12:00:00.000Z",
    ...overrides,
  };
}

test("legacy saved scans re-localize headlines and summaries across nl, fr, and de", async () => {
  const cases: Array<{ result: ScanResult; headlineKey: string; summaryKey: string | null }> = [
    { result: makeResult({ kind: "link", risk: "high_risk" }), headlineKey: "link.headline.high_risk", summaryKey: "link.summary.nonLow" },
    { result: makeResult({ kind: "link", risk: "low" }), headlineKey: "link.headline.low", summaryKey: "link.summary.low" },
    { result: makeResult({ kind: "message", risk: "high_risk" }), headlineKey: "message.headline.high_risk", summaryKey: "message.summary.nonLow" },
    { result: makeResult({ kind: "phone", risk: "low" }), headlineKey: "phone.headline.low", summaryKey: "phone.summary.low" },
    { result: makeResult({ kind: "email-header", risk: "high_risk" }), headlineKey: "emailHeader.headline.high_risk", summaryKey: "emailHeader.summary.nonLow" },
    { result: makeResult({ kind: "screenshot", risk: "suspicious" }), headlineKey: "screenshot.headline.suspicious", summaryKey: "screenshot.summary.nonLow" },
    { result: makeResult({ kind: "qr", risk: "high_risk", reasons: [{ id: "brand_impersonation", label: "", detail: "", severity: "high_risk" }] }), headlineKey: "link.headline.high_risk", summaryKey: "link.summary.nonLow" },
    { result: makeResult({ kind: "qr", risk: "caution", reasons: [{ id: "epc_payment_qr", label: "", detail: "", severity: "caution" }] }), headlineKey: "qr.headline.epc", summaryKey: "qr.summary.epc" },
    { result: makeResult({ kind: "qr", risk: "caution", reasons: [{ id: "wifi_qr", label: "", detail: "", severity: "caution" }] }), headlineKey: "qr.headline.wifi", summaryKey: "qr.summary.wifi" },
    { result: makeResult({ kind: "qr", risk: "suspicious", reasons: [{ id: "unreadable_url", label: "", detail: "", severity: "suspicious" }] }), headlineKey: "qr.headline.unreadable", summaryKey: "qr.summary.unreadable" },
    { result: makeResult({ kind: "qr", risk: "caution", reasons: [{ id: "qr_sms_trigger", label: "", detail: "", severity: "caution" }] }), headlineKey: "qr.headline.phoneSms", summaryKey: "qr.summary.phoneSms" },
    { result: makeResult({ kind: "qr", risk: "low", summary: "Saved interpolated summary", reasons: [{ id: "non_url_qr", label: "", detail: "", severity: "low" }] }), headlineKey: "qr.headline.noLink", summaryKey: null },
  ];

  for (const locale of ["nl", "fr", "de"] as const) {
    await setLocale(locale);
    for (const c of cases) {
      assert.equal(getLocalizedScanHeadline(c.result, t), t(c.headlineKey as Parameters<typeof t>[0]));
      if (c.summaryKey) {
        assert.equal(getLocalizedScanSummary(c.result, t), t(c.summaryKey as Parameters<typeof t>[0]));
      } else {
        assert.equal(getLocalizedScanSummary(c.result, t), c.result.summary);
      }
    }
  }
  await setLocale("nl");
});

test("explicit headlineKey and summaryKey take precedence over inferred keys", async () => {
  await setLocale("fr");
  const result = makeResult({
    kind: "qr",
    risk: "low",
    headlineKey: "qr.headline.epc",
    summaryKey: "qr.summary.epc",
  });
  assert.equal(getLocalizedScanHeadline(result, t), t("qr.headline.epc"));
  assert.equal(getLocalizedScanSummary(result, t), t("qr.summary.epc"));
  await setLocale("nl");
});
