import test from "node:test";
import assert from "node:assert/strict";

import {
  createDefaultNotificationPreferences,
  normalizeNotificationPreferences,
} from "../domain/notifications";
import { NotificationPreferencesRepository } from "./notification-preferences";

class MemoryStorage {
  values = new Map<string, string>();
  async getItem(key: string) { return this.values.get(key) ?? null; }
  async setItem(key: string, value: string) { this.values.set(key, value); }
}

test("notification preference normalization keeps valid values and safe defaults", () => {
  const normalized = normalizeNotificationPreferences({
    enabled: true,
    regions: ["NL", "XX", "NL"],
    topics: ["data_breach", "unknown", "data_breach"],
    importance: "critical",
    organizationIds: ["be-kbc", "", 4, "be-kbc"],
    keywords: ["  Bpost ", "bpost", "", 7, "x".repeat(80)],
  }, "BE");

  assert.equal(normalized.enabled, true);
  assert.deepEqual(normalized.regions, ["NL"]);
  assert.deepEqual(normalized.topics, ["data_breach"]);
  assert.equal(normalized.importance, "critical");
  assert.deepEqual(normalized.organizationIds, ["be-kbc"]);
  assert.deepEqual(normalized.keywords, ["Bpost", "x".repeat(48)]);

  const broken = normalizeNotificationPreferences({ regions: [], topics: [], importance: "bogus" }, "LU");
  assert.deepEqual(broken, createDefaultNotificationPreferences("LU"));
  assert.equal(broken.enabled, false);
  assert.equal(broken.importance, "important");
});

test("notification preferences persist locally and recover from invalid storage", async () => {
  const storage = new MemoryStorage();
  const repo = new NotificationPreferencesRepository(storage);
  const defaults = await repo.load("BE");
  assert.deepEqual(defaults.regions, ["BE"]);

  await repo.save({ ...defaults, enabled: true, regions: ["BE", "LU"], keywords: ["Bpost"] });
  const loaded = await repo.load("NL");
  assert.equal(loaded.enabled, true);
  assert.deepEqual(loaded.regions, ["BE", "LU"]);
  assert.deepEqual(loaded.keywords, ["Bpost"]);

  await storage.setItem("@klikniet/notification-preferences", "not-json");
  const recovered = await repo.load("NL");
  assert.equal(recovered.enabled, false);
  assert.deepEqual(recovered.regions, ["NL"]);
});
