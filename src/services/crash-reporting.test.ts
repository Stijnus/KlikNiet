import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";

// Exercise the real service with native SDK/storage substitutes; no telemetry leaves the test.
const source = ts.transpileModule(readFileSync(new URL("./crash-reporting.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;

type InitOptions = {
  enabled?: boolean;
  profilesSampleRate: number;
  onReady: () => void;
  beforeSend: (value: unknown) => unknown;
  beforeSendTransaction: (value: unknown) => unknown;
  beforeSendLog: (value: unknown) => unknown;
  beforeBreadcrumb: (value: unknown) => unknown;
};

function createHarness(saved: string | null = null, dsn = "https://public@example.invalid/1") {
  const state = {
    saved, reads: 0, loads: 0, captures: 0, breadcrumbs: 0, flushes: 0, closes: 0,
    initOptions: [] as InitOptions[], navigation: [] as unknown[], appLoaded: 0,
    readFails: false, writeFails: false, initFails: false, manualReady: false,
    read: null as (() => Promise<string | null>) | null,
  };
  const sdk = {
    init(options: InitOptions) {
      state.initOptions.push(options);
      if (state.initFails) throw new Error("Initialization failed");
      if (!state.manualReady) options.onReady();
    },
    getClient: () => ({ getOptions: () => state.initOptions.at(-1)! }),
    close: async () => {
      assert.equal(state.initOptions.at(-1)?.enabled, false);
      state.closes++;
    },
    captureException: () => { state.captures++; return "event-id"; },
    addBreadcrumb: () => { state.breadcrumbs++; },
    flush: async () => { state.flushes++; return true; },
    appLoaded: () => { state.appLoaded++; },
    mobileReplayIntegration: () => ({}),
    reactNavigationIntegration: () => ({
      registerNavigationContainer: (ref: { addListener: (event: string, listener: () => void) => () => void }) => {
        state.navigation.push(ref);
        ref.addListener("__unsafe_action__", () => {});
        ref.addListener("state", () => {});
      },
    }),
  };
  const storage = {
    getItem: async (key: string) => {
      assert.equal(key, "@klikniet/crash-reporting-consent");
      state.reads++;
      if (state.readFails) throw new Error("Read failed");
      return state.read ? state.read() : state.saved;
    },
    setItem: async (key: string, value: string) => {
      assert.equal(key, "@klikniet/crash-reporting-consent");
      if (state.writeFails) throw new Error("Write failed");
      state.saved = value;
    },
  };
  const exports = {} as typeof import("./crash-reporting");
  runInNewContext(source, {
    exports, __DEV__: false,
    process: { env: { EXPO_PUBLIC_SENTRY_DSN: dsn } },
    require(name: string) {
      if (name === "expo") return { isRunningInExpoGo: () => false };
      if (name === "@react-native-async-storage/async-storage") return storage;
      if (name === "@sentry/react-native") { state.loads++; return sdk; }
      throw new Error(`Unexpected module ${name}`);
    },
  });
  return { api: exports, state };
}

for (const saved of [null, "false", "invalid", "1"]) {
  test(`diagnostics stay off without explicit consent (${saved})`, async () => {
    const { api, state } = createHarness(saved);
    await api.initializeCrashReporting();
    await api.initializeCrashReporting();
    assert.equal(state.reads, 1);
    assert.equal(state.loads, 0);
    assert.equal(api.getCrashReportingDiagnostics().optedIn, false);
    assert.equal(api.captureException(new Error("Test")), null);
    api.addCrashBreadcrumb("Test");
    assert.equal(await api.flushCrashReporting(), false);
    assert.equal(state.captures + state.breadcrumbs + state.flushes, 0);
  });
}

test("unreadable preference fails closed but can be enabled later", async () => {
  const { api, state } = createHarness("true");
  state.readFails = true;
  await api.initializeCrashReporting();
  assert.equal(state.loads, 0);
  await api.setCrashReportingEnabled(true);
  assert.equal(api.getCrashReportingDiagnostics().initialized, true);
});

test("saved opt-in is restored with deferred navigation and app-loaded registration", async () => {
  const { api, state } = createHarness("true");
  const navigation = { getCurrentRoute: () => "settings", addListener: () => () => {} };
  api.registerCrashReportingNavigationContainer(navigation);
  api.markCrashReportingAppLoaded();
  await api.initializeCrashReporting();
  assert.equal(state.initOptions.length, 1);
  assert.equal((state.navigation[0] as typeof navigation).getCurrentRoute(), "settings");
  assert.equal(state.appLoaded, 1);
  assert.equal(api.captureException(new Error("Test")), "event-id");
});

test("navigation subscriptions are removed on opt-out and replaced when the container changes", async () => {
  const { api } = createHarness();
  const listeners = new Set<() => void>();
  const container = {
    getCurrentRoute: () => ({ key: "settings", name: "settings" }),
    addListener: (_event: string, listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
  api.registerCrashReportingNavigationContainer({ current: container });
  for (let cycle = 0; cycle < 5; cycle++) {
    await api.setCrashReportingEnabled(true);
    assert.equal(listeners.size, 2);
    api.registerCrashReportingNavigationContainer({ ...container });
    assert.equal(listeners.size, 2);
    await api.setCrashReportingEnabled(false);
    assert.equal(listeners.size, 0);
  }
});

test("saved opt-in registers through the navigation ref before its container mounts", async () => {
  const { api, state } = createHarness("true");
  const listeners = new Set<() => void>();
  const navigation = {
    current: null as { getCurrentRoute: () => string } | null,
    getCurrentRoute: () => navigation.current!.getCurrentRoute(),
    addListener: (_event: string, listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
  api.registerCrashReportingNavigationContainer(navigation);
  await api.initializeCrashReporting();
  assert.equal(listeners.size, 2);
  const registered = state.navigation[0] as typeof navigation;
  assert.equal(registered.getCurrentRoute(), undefined);
  navigation.current = { getCurrentRoute: () => "home" };
  assert.equal(registered.getCurrentRoute(), "home");
  await api.setCrashReportingEnabled(false);
  assert.equal(listeners.size, 0);
});

test("enabling, disabling and re-enabling work without restarting", async () => {
  const { api, state } = createHarness();
  await api.initializeCrashReporting();
  await api.setCrashReportingEnabled(true);
  assert.equal(state.saved, "true");
  assert.equal(api.getCrashReportingDiagnostics().initialized, true);
  const hooks = state.initOptions[0];
  assert.equal(hooks.profilesSampleRate, 0);
  assert.match(JSON.stringify(hooks.beforeSend({ message: "https://private.example test@example.com" })), /\[url\].*\[email\]/);
  api.addCrashBreadcrumb("Test");
  assert.equal(state.breadcrumbs, 1);
  const disabling = api.setCrashReportingEnabled(false);
  assert.equal(api.captureException(new Error("During shutdown")), null);
  for (const hook of [hooks.beforeSend, hooks.beforeSendTransaction, hooks.beforeSendLog, hooks.beforeBreadcrumb]) {
    assert.equal(hook({ message: "Discard" }), null);
  }
  await disabling;
  assert.equal(state.saved, "false");
  assert.equal(state.closes, 1);
  assert.equal(await api.flushCrashReporting(), false);
  assert.equal(api.getCrashReportingDiagnostics().initialized, false);
  await api.setCrashReportingEnabled(true);
  assert.equal(state.initOptions.length, 2);
  assert.equal(api.captureException(new Error("Re-enabled")), "event-id");
});

test("a missing DSN never initializes the SDK even after opting in", async () => {
  const { api, state } = createHarness(null, "");
  await api.setCrashReportingEnabled(true);
  assert.equal(state.saved, "true");
  assert.equal(state.loads, 0);
  assert.equal(api.captureException(new Error("Test")), null);
});

test("failed consent persistence never enables collection", async () => {
  const { api, state } = createHarness();
  await api.initializeCrashReporting();
  state.writeFails = true;
  await assert.rejects(api.setCrashReportingEnabled(true));
  assert.equal(state.loads, 0);
  assert.equal(api.getCrashReportingDiagnostics().optedIn, false);
});

test("failed opt-out persistence still stops this session", async () => {
  const { api, state } = createHarness("true");
  await api.initializeCrashReporting();
  state.writeFails = true;
  await assert.rejects(api.setCrashReportingEnabled(false));
  assert.equal(state.closes, 1);
  assert.equal(api.getCrashReportingDiagnostics().optedIn, false);
  assert.equal(api.captureException(new Error("Test")), null);
});

test("initialization failure rolls back consent and closes the SDK", async () => {
  const { api, state } = createHarness();
  state.initFails = true;
  await assert.rejects(api.setCrashReportingEnabled(true));
  assert.equal(state.saved, "false");
  assert.equal(state.closes, 1);
  assert.equal(api.getCrashReportingDiagnostics().optedIn, false);
});

test("opting out during preference restoration cannot initialize stale consent", async () => {
  const { api, state } = createHarness("true");
  let resolveRead!: (value: string) => void;
  state.read = () => new Promise((resolve) => { resolveRead = resolve; });
  const restoring = api.initializeCrashReporting();
  await Promise.resolve();
  const disabling = api.setCrashReportingEnabled(false);
  resolveRead("true");
  await restoring;
  await disabling;
  assert.equal(state.loads, 0);
  assert.equal(state.saved, "false");
});

test("shutdown waits for native initialization before closing", async () => {
  const { api, state } = createHarness();
  await api.initializeCrashReporting();
  state.manualReady = true;
  const enabling = api.setCrashReportingEnabled(true);
  for (let attempt = 0; attempt < 10 && !state.initOptions.length; attempt++) await Promise.resolve();
  assert.equal(state.initOptions.length, 1);
  const disabling = api.setCrashReportingEnabled(false);
  assert.equal(api.captureException(new Error("Test")), null);
  assert.equal(state.closes, 0);
  state.initOptions[0].onReady();
  await enabling;
  await disabling;
  assert.equal(state.closes, 1);
  assert.equal(state.saved, "false");
});

test("rapid changes finish with the latest saved preference", async () => {
  const { api, state } = createHarness();
  await Promise.all([
    api.setCrashReportingEnabled(true),
    api.setCrashReportingEnabled(false),
    api.setCrashReportingEnabled(true),
  ]);
  assert.equal(state.saved, "true");
  assert.equal(api.getCrashReportingDiagnostics().initialized, true);
  assert.equal(state.initOptions.length, 1);
});
