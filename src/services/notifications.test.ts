import test from "node:test";
import assert from "node:assert/strict";
import { buildSafeAlertNotification } from "./notifications";
import type { AlertItem } from "../domain/scan";

const baseAlert: AlertItem = {
  id: "alert-1",
  title: "Phishing via https://evil-bank.top/login",
  summary: "Bezoek www.fake-site.be of meld je aan op phishing.nl/reset. Blijf alert en deel nooit codes of wachtwoorden.",
  tag: "Phishing",
  risk: "high_risk",
  createdAt: "2026-12-31T10:00:00.000Z",
  source: "FSMA",
  country: "BE",
  sourceUrl: "https://www.fsma.be/nl/warnings/example",
  category: "banking",
};

test("buildSafeAlertNotification: strips http(s), www, and bare-domain URLs", () => {
  const payload = buildSafeAlertNotification(baseAlert);
  assert.doesNotMatch(payload.title, /https?:|www\.|evil-bank\.top/i);
  assert.doesNotMatch(payload.body, /https?:|www\.|fake-site\.be|phishing\.nl/i);
  assert.equal("url" in payload, false);
  assert.equal("sourceUrl" in payload, false);
  assert.equal("attachment" in payload, false);
  assert.equal(payload.category, "banking");
  assert.equal(payload.country, "BE");
  assert.equal(payload.alertId, "alert-1");
});

test("buildSafeAlertNotification: truncates long body cleanly to 160 chars", () => {
  const longSummary = "Oplichters sturen valse berichten over geblokkeerde rekeningen ".repeat(8);
  const payload = buildSafeAlertNotification({
    ...baseAlert,
    summary: longSummary,
    category: undefined,
  });
  assert.ok(payload.body.length <= 160, `body length was ${payload.body.length}`);
  assert.ok(payload.body.endsWith("…"));
  assert.equal(payload.category, "other");
});

test("buildSafeAlertNotification: strips shortener/new TLDs without corrupting emails or longer TLDs", () => {
  const payload = buildSafeAlertNotification({
    ...baseAlert,
    title: "Pas op voor bit.ly/phish en evil.cfd",
    summary: "Mail naar verdacht@safeonweb.be of bekijk example.community voor meer info.",
  });
  assert.doesNotMatch(payload.title, /bit\.ly|evil\.cfd/i);
  assert.match(payload.body, /verdacht@safeonweb\.be/);
  assert.match(payload.body, /example\.community/);
});
