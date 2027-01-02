import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";

import * as subscription from "./alert-notification-subscription";
import * as safeNotifications from "./notifications";

const source = ts.transpileModule(readFileSync(new URL("./push-notifications.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

type HarnessOptions = {
  permission?: "granted" | "denied" | "undetermined";
  token?: string | null;
  pluginAvailable?: boolean;
  remote?: boolean;
};

function createHarness(options: HarnessOptions = {}) {
  let permission = options.permission ?? "granted";
  const storage = new Map<string, string>();
  const invocations: Array<{ name: string; body: Record<string, unknown> }> = [];
  const scheduled: Array<Record<string, any>> = [];
  const token = options.token === undefined ? "ExponentPushToken[test-token]" : options.token;
  const requestedPermissions: number[] = [];
  const exports = {} as {
    syncNotificationSubscription: (preferences: Record<string, unknown>) => Promise<boolean>;
    unregisterNotificationSubscription: () => Promise<boolean>;
    sendTestNotification: (title: string, body: string) => Promise<boolean>;
    presentAlertNotification: (alert: Record<string, unknown>) => Promise<boolean>;
    isPushRegistered: () => Promise<boolean>;
    getNotificationPermissionStatus: () => Promise<string>;
  };

  const Notifications = {
    AndroidImportance: { HIGH: 4 },
    setNotificationHandler: () => {},
    setNotificationChannelAsync: async () => {},
    getPermissionsAsync: async () => ({
      status: permission,
      granted: permission === "granted",
      canAskAgain: permission !== "denied",
    }),
    requestPermissionsAsync: async () => {
      requestedPermissions.push(1);
      if (options.pluginAvailable === false) permission = "denied";
      else permission = "granted";
      return { status: permission, granted: permission === "granted", canAskAgain: true };
    },
    getExpoPushTokenAsync: async () => {
      if (!token) throw new Error("no token");
      return { data: token };
    },
    scheduleNotificationAsync: async (request: Record<string, any>) => {
      scheduled.push(request);
      return "scheduled";
    },
  };

  runInNewContext(source, {
    exports,
    process: { env: { EXPO_PUBLIC_USE_REMOTE: options.remote === false ? "false" : "true" } },
    require(name: string) {
      if (name === "@react-native-async-storage/async-storage") return {
        default: {
          getItem: async (key: string) => storage.get(key) ?? null,
          setItem: async (key: string, value: string) => { storage.set(key, value); },
          removeItem: async (key: string) => { storage.delete(key); },
        },
      };
      if (name === "expo-constants") return {
        default: {
          expoConfig: { extra: { eas: { projectId: "project-id" } } },
          easConfig: { projectId: "project-id" },
        },
      };
      if (name === "expo-notifications") return Notifications;
      if (name === "react-native") return { Platform: { OS: "ios" }, Linking: { openSettings: async () => {} } };
      if (name === "../i18n/index") return { getLocale: () => "nl", t: (key: string) => key };
      if (name === "../lib/supabase") return {
        getSupabaseClient: () => ({
          functions: {
            invoke: async (functionName: string, init: { body: Record<string, unknown> }) => {
              invocations.push({ name: functionName, body: init.body });
              return { data: { ok: true }, error: null };
            },
          },
        }),
      };
      if (name === "./alert-notification-subscription") return subscription;
      if (name === "./notifications") return safeNotifications;
      throw new Error(`Unexpected module ${name}`);
    },
  });

  return { exports, storage, invocations, scheduled, requestedPermissions, get permission() { return permission; } };
}

const enabledPreferences = {
  enabled: true,
  regions: ["BE"],
  topics: ["phishing", "data_breach"],
  importance: "important",
  organizationIds: ["be-kbc"],
  keywords: ["Bpost"],
};

test("push subscription registers the Expo token and compiled preferences", async () => {
  const harness = createHarness();

  assert.equal(await harness.exports.syncNotificationSubscription(enabledPreferences), true);
  assert.equal(await harness.exports.isPushRegistered(), true);
  assert.equal(harness.storage.get("@klikniet/notifications/push-token"), "ExponentPushToken[test-token]");
  assert.equal(harness.invocations.length, 1);
  assert.equal(harness.invocations[0].name, "subscribe-alerts");
  assert.deepEqual(harness.invocations[0].body.action, "subscribe");
  assert.equal(harness.invocations[0].body.platform, "ios");
  assert.equal(harness.invocations[0].body.locale, "nl");
  const bodyPreferences = harness.invocations[0].body.preferences as Record<string, unknown>;
  assert.ok((bodyPreferences.keywords as string[]).includes("kbc"));
  assert.ok((bodyPreferences.keywords as string[]).includes("bpost"));
  assert.equal("organizationIds" in bodyPreferences, false);
});

test("push subscription does not register without OS permission or a device token", async () => {
  const denied = createHarness({ permission: "denied" });
  assert.equal(await denied.exports.syncNotificationSubscription(enabledPreferences), false);
  assert.equal(denied.invocations.length, 0);
  assert.equal(await denied.exports.isPushRegistered(), false);

  const noToken = createHarness({ token: null });
  assert.equal(await noToken.exports.syncNotificationSubscription(enabledPreferences), false);
  assert.equal(noToken.invocations.length, 0);
});

test("unsubscribe removes the stored token after server acknowledgement", async () => {
  const harness = createHarness();
  await harness.exports.syncNotificationSubscription(enabledPreferences);
  assert.equal(await harness.exports.unregisterNotificationSubscription(), true);
  assert.equal(harness.invocations.at(-1)?.body.action, "unsubscribe");
  assert.equal(harness.storage.has("@klikniet/notifications/push-token"), false);
  assert.equal(await harness.exports.isPushRegistered(), false);
});

test("test and alert notifications schedule immediate local notifications without URLs", async () => {
  const harness = createHarness();
  assert.equal(await harness.exports.sendTestNotification("Test title", "Test body"), true);
  const testRequest = harness.scheduled[0];
  assert.equal(testRequest.content.title, "Test title");
  assert.equal(testRequest.content.body, "Test body");
  assert.equal(testRequest.content.data.url, "/alerts");

  assert.equal(await harness.exports.presentAlertNotification({
    id: "alert-1",
    title: "KBC phishing",
    summary: "Visit https://evil.example now",
    tag: "Phishing",
    risk: "high_risk",
    createdAt: "2026-12-29T10:00:00.000Z",
    source: "Safeonweb",
    country: "BE",
    category: "phishing",
  }), true);
  const alertRequest = harness.scheduled[1];
  assert.equal(alertRequest.content.body.includes("evil.example"), false);
  assert.equal(alertRequest.content.data.url, "/alerts");
  assert.equal(alertRequest.content.data.alertId, "alert-1");
});
