import test from "node:test";
import assert from "node:assert/strict";
import {
  getReleaseChannelInfo,
  switchToReleaseChannel,
  type UpdatesAdapter,
} from "./beta-channel";

function createFakeUpdates(overrides: Partial<UpdatesAdapter> = {}) {
  const calls: Array<{ method: string; arg?: unknown }> = [];
  const adapter: UpdatesAdapter = {
    isEnabled: true,
    channel: "production",
    runtimeVersion: "1.0.0",
    updateId: "abcdef12-3456-7890-abcd-ef1234567890",
    setUpdateRequestHeadersOverride: (headers) => {
      calls.push({ method: "override", arg: headers });
    },
    checkForUpdateAsync: async () => {
      calls.push({ method: "check" });
      return { isAvailable: true };
    },
    fetchUpdateAsync: async () => {
      calls.push({ method: "fetch" });
      return { isNew: true };
    },
    reloadAsync: async () => {
      calls.push({ method: "reload" });
    },
    ...overrides,
  };
  return { adapter, calls };
}

test("getReleaseChannelInfo prefers native beta channel and reports OTA support", () => {
  const { adapter } = createFakeUpdates({ channel: "beta" });
  const info = getReleaseChannelInfo("stable", {
    updates: adapter,
    platformOs: "ios",
    isDev: false,
    appEnv: "production",
  });
  assert.equal(info.channel, "beta");
  assert.equal(info.isOtaSupported, true);
  assert.equal(info.runtimeVersion, "1.0.0");
  assert.equal(info.nativeChannel, "beta");
});

test("getReleaseChannelInfo falls back to configChannel in dev or web", () => {
  const { adapter } = createFakeUpdates({ channel: "production" });
  const info = getReleaseChannelInfo("beta", {
    updates: adapter,
    platformOs: "web",
    isDev: false,
    appEnv: "production",
  });
  assert.equal(info.channel, "beta");
  assert.equal(info.isOtaSupported, false);
});

test("switchToReleaseChannel switches to beta via OTA and reloads", async () => {
  const { adapter, calls } = createFakeUpdates();
  const result = await switchToReleaseChannel("beta", {
    updates: adapter,
    platformOs: "android",
    isDev: false,
  });
  assert.deepEqual(result, { ok: true, mode: "ota_reloaded", channel: "beta" });
  assert.deepEqual(calls, [
    { method: "override", arg: { "expo-channel-name": "beta" } },
    { method: "check" },
    { method: "fetch" },
    { method: "reload" },
  ]);
});

test("switchToReleaseChannel switches back to stable from native beta build via production header", async () => {
  const { adapter, calls } = createFakeUpdates({ channel: "beta" });
  const result = await switchToReleaseChannel("stable", {
    updates: adapter,
    platformOs: "ios",
    isDev: false,
  });
  assert.deepEqual(result, { ok: true, mode: "ota_reloaded", channel: "stable" });
  assert.deepEqual(calls, [
    { method: "override", arg: { "expo-channel-name": "production" } },
    { method: "check" },
    { method: "fetch" },
    { method: "reload" },
  ]);
});

test("switchToReleaseChannel clears header override when returning to stable on production build", async () => {
  const { adapter, calls } = createFakeUpdates({ channel: "production" });
  const result = await switchToReleaseChannel("stable", {
    updates: adapter,
    platformOs: "ios",
    isDev: false,
  });
  assert.deepEqual(result, { ok: true, mode: "ota_reloaded", channel: "stable" });
  assert.deepEqual(calls, [
    { method: "override", arg: null },
    { method: "check" },
    { method: "fetch" },
    { method: "reload" },
  ]);
});

test("switchToReleaseChannel reverts beta override when no OTA update exists", async () => {
  const { adapter, calls } = createFakeUpdates({
    checkForUpdateAsync: async () => {
      calls.push({ method: "check" });
      return { isAvailable: false };
    },
  });
  const result = await switchToReleaseChannel("beta", {
    updates: adapter,
    platformOs: "ios",
    isDev: false,
  });
  assert.deepEqual(result, { ok: true, mode: "ota_no_update", channel: "beta" });
  assert.deepEqual(calls, [
    { method: "override", arg: { "expo-channel-name": "beta" } },
    { method: "check" },
    { method: "override", arg: null },
  ]);
});

test("switchToReleaseChannel rolls back beta override on fetch failure", async () => {
  const { adapter, calls } = createFakeUpdates({
    fetchUpdateAsync: async () => {
      calls.push({ method: "fetch" });
      throw new Error("Network down");
    },
  });
  const result = await switchToReleaseChannel("beta", {
    updates: adapter,
    platformOs: "android",
    isDev: false,
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /Network down/);
  assert.deepEqual(calls.at(-1), { method: "override", arg: null });
});

test("switchToReleaseChannel uses local_preference mode in dev/web/disabled updates", async () => {
  const resultWeb = await switchToReleaseChannel("beta", {
    updates: null,
    platformOs: "web",
    isDev: false,
  });
  assert.deepEqual(resultWeb, { ok: true, mode: "local_preference", channel: "beta" });

  const { adapter } = createFakeUpdates({ isEnabled: false });
  const resultDisabled = await switchToReleaseChannel("beta", {
    updates: adapter,
    platformOs: "ios",
    isDev: true,
  });
  assert.deepEqual(resultDisabled, { ok: true, mode: "local_preference", channel: "beta" });
});

test("switchToReleaseChannel persists local stable switch on production binary when no OTA is available", async () => {
  const { adapter, calls } = createFakeUpdates({
    channel: "production",
    checkForUpdateAsync: async () => {
      calls.push({ method: "check" });
      return { isAvailable: false };
    },
  });
  const result = await switchToReleaseChannel("stable", {
    updates: adapter,
    platformOs: "ios",
    isDev: false,
  });
  assert.deepEqual(result, { ok: true, mode: "local_preference", channel: "stable" });
  assert.deepEqual(calls, [
    { method: "override", arg: null },
    { method: "check" },
  ]);
});

test("switchToReleaseChannel invokes onBeforeReload before reloading OTA update", async () => {
  const { adapter, calls } = createFakeUpdates({ channel: "beta" });
  const result = await switchToReleaseChannel("stable", {
    updates: adapter,
    platformOs: "ios",
    isDev: false,
    onBeforeReload: async () => {
      calls.push({ method: "beforeReload" });
    },
  });
  assert.deepEqual(result, { ok: true, mode: "ota_reloaded", channel: "stable" });
  assert.deepEqual(calls, [
    { method: "override", arg: { "expo-channel-name": "production" } },
    { method: "check" },
    { method: "fetch" },
    { method: "beforeReload" },
    { method: "reload" },
  ]);
});

test("switchToReleaseChannel falls back to local_preference if anti-bricking blocks header override", async () => {
  const { adapter } = createFakeUpdates({
    setUpdateRequestHeadersOverride: () => {
      throw new Error("Must set disableAntiBrickingMeasures configuration to use updates overriding");
    },
  });
  const result = await switchToReleaseChannel("stable", {
    updates: adapter,
    platformOs: "ios",
    isDev: false,
  });
  assert.deepEqual(result, { ok: true, mode: "local_preference", channel: "stable" });
});

test("switchToReleaseChannel falls back to local_preference when EAS channel does not exist (404)", async () => {
  const { adapter, calls } = createFakeUpdates({
    channel: "production",
    checkForUpdateAsync: async () => {
      calls.push({ method: "check" });
      throw new Error("There is no channel named production for the app");
    },
  });
  const stableRes = await switchToReleaseChannel("stable", {
    updates: adapter,
    platformOs: "ios",
    isDev: false,
  });
  assert.deepEqual(stableRes, { ok: true, mode: "local_preference", channel: "stable" });

  const betaCalls: Array<{ method: string; arg?: unknown }> = [];
  const { adapter: betaAdapter } = createFakeUpdates({
    channel: "production",
    setUpdateRequestHeadersOverride: (h) => {
      betaCalls.push({ method: "override", arg: h });
    },
    checkForUpdateAsync: async () => {
      betaCalls.push({ method: "check" });
      throw new Error("HTTP 404: There is no channel named beta");
    },
  });
  const betaRes = await switchToReleaseChannel("beta", {
    updates: betaAdapter,
    platformOs: "ios",
    isDev: false,
  });
  assert.deepEqual(betaRes, { ok: true, mode: "local_preference", channel: "beta" });
  assert.deepEqual(betaCalls.at(-1), { method: "override", arg: null });
});
