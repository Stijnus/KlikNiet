import test from "node:test";
import assert from "node:assert/strict";

import { createDefaultNotificationPreferences } from "../domain/notifications";
import { buildAlertSubscriptionPayload } from "./alert-notification-subscription";

test("push subscription payload compiles organization and custom keywords without local-only fields", () => {
  const preferences = {
    ...createDefaultNotificationPreferences("BE"),
    enabled: true,
    regions: ["BE", "NL"] as const,
    topics: ["data_breach", "banking"] as const,
    importance: "critical" as const,
    organizationIds: ["be-kbc", "nl-digid"],
    keywords: ["Bpost"],
  };
  const payload = buildAlertSubscriptionPayload(
    { ...preferences, regions: [...preferences.regions], topics: [...preferences.topics] },
    "ExponentPushToken[test-token]",
    "ios",
    "nl",
  );

  assert.equal(payload.action, "subscribe");
  assert.equal(payload.token, "ExponentPushToken[test-token]");
  assert.equal(payload.platform, "ios");
  assert.equal(payload.locale, "nl");
  assert.equal(payload.preferences.enabled, true);
  assert.deepEqual(payload.preferences.regions, ["BE", "NL"]);
  assert.deepEqual(payload.preferences.topics, ["data_breach", "banking"]);
  assert.equal(payload.preferences.importance, "critical");
  assert.ok(payload.preferences.keywords.includes("kbc"));
  assert.ok(payload.preferences.keywords.includes("digid"));
  assert.ok(payload.preferences.keywords.includes("bpost"));
  assert.equal("organizationIds" in payload.preferences, false);
});
