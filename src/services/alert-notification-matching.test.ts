import test from "node:test";
import assert from "node:assert/strict";

import type { AlertItem } from "../domain/scan";
import { createDefaultNotificationPreferences, type NotificationPreferences } from "../domain/notifications";
import {
  getNotificationKeywords,
  matchesNotificationPreferences,
  selectAlertsToNotify,
} from "./alert-notification-matching";

function alert(overrides: Partial<AlertItem> = {}): AlertItem {
  return {
    id: "alert-1",
    title: "Phishing warning for KBC customers",
    summary: "Do not click the link in this fake message.",
    tag: "Phishing",
    risk: "high_risk",
    createdAt: "2026-12-29T10:00:00.000Z",
    source: "Safeonweb",
    country: "BE",
    category: "phishing",
    sourceUrl: "https://safeonweb.be/nl/actueel/test",
    ...overrides,
  };
}

function prefs(overrides: Partial<NotificationPreferences> = {}): NotificationPreferences {
  return { ...createDefaultNotificationPreferences("BE"), enabled: true, ...overrides };
}

test("matching applies enabled, region, topic, risk and audience rules", () => {
  assert.equal(matchesNotificationPreferences(alert(), prefs()), true);
  assert.equal(matchesNotificationPreferences(alert(), prefs({ enabled: false })), false);
  assert.equal(matchesNotificationPreferences(alert({ country: "NL" }), prefs()), false);
  assert.equal(matchesNotificationPreferences(alert({ category: "banking" }), prefs({ topics: ["data_breach"] })), false);
  assert.equal(matchesNotificationPreferences(alert({ risk: "suspicious" }), prefs({ importance: "critical" })), false);
  assert.equal(matchesNotificationPreferences(alert({ risk: "suspicious" }), prefs({ importance: "important" })), true);
  assert.equal(matchesNotificationPreferences(alert({ risk: "caution" }), prefs({ importance: "important" })), false);
  assert.equal(matchesNotificationPreferences(alert({ risk: "caution" }), prefs({ importance: "all" })), true);
  assert.equal(matchesNotificationPreferences(alert({ evergreen: true }), prefs({ importance: "all" })), false);
});

test("matching compiles selected organizations and custom keywords across alert fields", () => {
  const kbc = prefs({ organizationIds: ["be-kbc"] });
  assert.equal(matchesNotificationPreferences(alert(), kbc), true);
  assert.equal(matchesNotificationPreferences(alert({ title: "Phishing warning for bpost customers", summary: "Fake parcel message." }), kbc), false);

  const sourcePublisher = prefs({ organizationIds: ["be-safeonweb"] });
  assert.equal(matchesNotificationPreferences(alert({ title: "Datalek bij leverancier", summary: "", tag: "Datalek", source: "CCB" }), sourcePublisher), true);

  const custom = prefs({ keywords: ["Bpost"] });
  assert.equal(matchesNotificationPreferences(alert({ title: "Pakketbericht", summary: "Valse bpost e-mail", tag: "Delivery" }), custom), true);
});

test("keyword matching folds accents and respects word boundaries", () => {
  const custom = prefs({ keywords: ["securite"] });
  assert.equal(matchesNotificationPreferences(alert({ title: "Alerte sécurité", summary: "" }), custom), true);
  assert.equal(matchesNotificationPreferences(alert({ title: "Phishing using a tool", summary: "" }), prefs({ keywords: ["ing"] })), false);
  assert.equal(matchesNotificationPreferences(alert({ title: "ING bank phishing", summary: "" }), prefs({ keywords: ["ing"] })), true);
  assert.ok(getNotificationKeywords(prefs({ organizationIds: ["be-kbc"] })).includes("kbc"));
});

test("new alert selection is bounded, sorted and only includes recent matching alerts", () => {
  const items = [
    alert({ id: "old", createdAt: "2026-12-28T10:00:00.000Z" }),
    alert({ id: "new-1", createdAt: "2026-12-29T10:00:00.000Z" }),
    alert({ id: "new-2", createdAt: "2026-12-30T10:00:00.000Z" }),
    alert({ id: "new-3", createdAt: "2026-12-31T10:00:00.000Z" }),
    alert({ id: "new-4", createdAt: "2027-01-01T10:00:00.000Z" }),
    alert({ id: "other-region", country: "NL", createdAt: "2027-01-01T11:00:00.000Z" }),
  ];
  const selected = selectAlertsToNotify(items, prefs(), "2026-12-28T12:00:00.000Z", 3);
  assert.deepEqual(selected.map((entry) => entry.id), ["new-4", "new-3", "new-2"]);
  assert.deepEqual(selectAlertsToNotify(items, prefs(), null, 3), []);
  assert.deepEqual(selectAlertsToNotify(items, prefs({ enabled: false }), "2026-12-28T12:00:00.000Z"), []);
});
