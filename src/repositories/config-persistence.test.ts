import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { RemoteConfigRepository } from "./remote/config";
import { defaultConfig, type AppConfig } from "../domain/config";
import * as country from "../domain/country";
import type { IConfigRepository } from "./interfaces/IConfigRepository";

const providerSource = ts.transpileModule(readFileSync(new URL("../state/ConfigContext.tsx", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

function configProvider(repo: IConfigRepository) {
  const slots: any[] = [];
  const effects: Array<() => void> = [];
  const locales: string[] = [];
  let slot = 0;
  const exports = {} as { ConfigProvider: (props: { children: string }) => { props: { children: string | null; value: { config: AppConfig; updateConfig: (updates: Partial<AppConfig>) => Promise<void> } } } };
  runInNewContext(providerSource, {
    exports,
    require(name: string) {
      if (name === "react") return {
        createContext: () => ({ Provider: "Provider" }),
        useCallback: (callback: unknown) => callback,
        useRef(value: unknown) { const index = slot++; return slots[index] ??= { current: value }; },
        useState(initial: unknown) {
          const index = slot++;
          if (!(index in slots)) slots[index] = initial;
          return [slots[index], (value: any) => { slots[index] = typeof value === "function" ? value(slots[index]) : value; }];
        },
        useEffect(effect: () => void, dependencies: unknown[]) {
          const previous = slots[slot];
          slots[slot++] = dependencies;
          if (!previous || dependencies.some((value, index) => value !== previous[index])) effects.push(effect);
        },
      };
      if (name === "react/jsx-runtime") return { jsx: (type: unknown, props: unknown) => ({ type, props }) };
      if (name === "../domain/config") return { defaultConfig };
      if (name === "../domain/country") return country;
      if (name === "../repositories/config") return { configRepo: repo };
      if (name === "../i18n/index") return { detectLocale: () => "nl", setLocale: async (locale: string) => { locales.push(locale); } };
      return {};
    },
  });
  return {
    locales,
    render() {
      slot = 0;
      const view = exports.ConfigProvider({ children: "local scans" });
      effects.splice(0).forEach((effect) => effect());
      return view.props;
    },
  };
}

test("remote configuration preserves theme and haptics across restart and offline loading", async () => {
  const values = new Map<string, string>();
  const storage = { getItem: async (key: string) => values.get(key) ?? null, setItem: async (key: string, value: string) => { values.set(key, value); } };
  let offline = false;
  const client = { from: () => ({ select: async () => ({ data: offline ? null : [], error: offline ? new Error("offline") : null }) }) };
  const repo = new RemoteConfigRepository(storage, client as any);
  await repo.saveConfig({ ...defaultConfig, theme: "dark", haptics: false, country: "NL", language: "fr" });
  for (const unavailable of [false, true]) {
    offline = unavailable;
    const config = await new RemoteConfigRepository(storage, client as any).getConfig();
    assert.equal(config.theme, "dark");
    assert.equal(config.haptics, false);
    assert.equal(config.country, "NL");
    assert.equal(config.language, "fr");
  }
});

for (const haptics of [false, true]) {
  test(`startup hydrates saved Haptics ${haptics ? "On" : "Off"} before scans without waiting for remote`, async () => {
    const values = new Map<string, string>();
    let releaseDisk!: (value: string | null) => void;
    const disk = new Promise<string | null>((resolve) => { releaseDisk = resolve; });
    const storage = { getItem: async (key: string) => key === "@klikniet/cache/config" ? disk : values.get(key) ?? null, setItem: async (key: string, value: string) => { values.set(key, value); } };
    let remoteCalls = 0;
    const client = { from: () => ({ select: () => { remoteCalls++; return new Promise(() => {}); } }) };
    const repo = new RemoteConfigRepository(storage, client as any);
    await repo.saveConfig({ ...defaultConfig, theme: "dark", haptics, language: "fr", country: "NL" });
    const app = configProvider(repo);
    assert.equal(app.render().children, null);
    await settle();
    assert.equal(app.render().children, null, "scans must wait for saved device preferences");
    releaseDisk(JSON.stringify({ ...defaultConfig, country: "BE" }));
    await settle();
    const ready = app.render();
    assert.equal(remoteCalls, 1);
    assert.equal(ready.children, "local scans", "a stalled remote request must not block local scans");
    assert.equal(ready.value.config.haptics, haptics);
    assert.equal(ready.value.config.theme, "dark");
    assert.equal(ready.value.config.language, "fr");
    assert.equal(ready.value.config.country, "NL");
    assert.deepEqual(ready.value.config.emergencyContacts, country.getDefaultEmergencyContacts("NL"));
    assert.deepEqual(ready.value.config.trustedDomains, country.getDefaultTrustedDomains("NL"));
    assert.equal(app.locales.at(-1), "fr");
  });
}

test("remote flags and theme still refresh after local hydration without a saved theme", async () => {
  let finishRemote!: (value: unknown) => void;
  const remote = new Promise((resolve) => { finishRemote = resolve; });
  const storage = { getItem: async () => null, setItem: async () => {} };
  const client = { from: () => ({ select: () => remote }) };
  const app = configProvider(new RemoteConfigRepository(storage, client as any));
  app.render();
  await settle();
  assert.equal(app.render().children, "local scans");
  finishRemote({ data: [{ key: "theme", value: "dark" }, { key: "feature_flags", value: { enableLiveAlerts: false } }], error: null });
  await settle();
  const refreshed = app.render().value.config;
  assert.equal(refreshed.theme, "dark");
  assert.equal(refreshed.featureFlags.enableLiveAlerts, false);
});

test("late startup refresh cannot revert user preferences or country contacts", async () => {
  const values = new Map<string, string>();
  const storage = { getItem: async (key: string) => values.get(key) ?? null, setItem: async (key: string, value: string) => { values.set(key, value); } };
  let finishRemote!: (value: unknown) => void;
  const remote = new Promise((resolve) => { finishRemote = resolve; });
  const client = { from: () => ({ select: () => remote }) };
  const repo = new RemoteConfigRepository(storage, client as any);
  await repo.saveConfig({ ...defaultConfig, haptics: true, country: "BE", language: "fr" });
  const app = configProvider(repo);
  app.render();
  await settle();
  await app.render().value.updateConfig({ haptics: false, country: "LU", language: "de", theme: "dark" });
  finishRemote({ data: [{ key: "feature_flags", value: { enableLiveAlerts: false } }], error: null });
  await settle();
  const refreshed = app.render().value.config;
  assert.equal(refreshed.haptics, false);
  assert.equal(refreshed.theme, "dark");
  assert.equal(refreshed.language, "de");
  assert.equal(refreshed.country, "LU");
  assert.equal(refreshed.featureFlags.enableLiveAlerts, false);
  assert.deepEqual(refreshed.emergencyContacts, country.getDefaultEmergencyContacts("LU"));
  assert.deepEqual(refreshed.trustedDomains, country.getDefaultTrustedDomains("LU"));
  assert.equal(app.locales.at(-1), "de");
});

test("a preference save completing after remote refresh retains refreshed flags", async () => {
  let releaseSave!: () => void;
  let finishRemote!: (value: unknown) => void;
  const saving = new Promise<void>((resolve) => { releaseSave = resolve; });
  const remote = new Promise((resolve) => { finishRemote = resolve; });
  const storage = { getItem: async () => null, setItem: async (key: string) => { if (key === "@klikniet/preferences") await saving; } };
  const client = { from: () => ({ select: () => remote }) };
  const app = configProvider(new RemoteConfigRepository(storage, client as any));
  app.render();
  await settle();
  const updating = app.render().value.updateConfig({ haptics: false });
  finishRemote({ data: [{ key: "feature_flags", value: { enableLiveAlerts: false } }], error: null });
  await settle();
  assert.equal(app.render().value.config.featureFlags.enableLiveAlerts, false);
  releaseSave();
  await updating;
  await settle();
  const refreshed = app.render().value.config;
  assert.equal(refreshed.haptics, false);
  assert.equal(refreshed.featureFlags.enableLiveAlerts, false);
});

test("onboarding waits for the gated root navigator to become ready", () => {
  const source = ts.transpileModule(readFileSync(new URL("../../app/_layout.tsx", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const effects: Array<() => (() => void) | void> = [];
  const routes: string[] = [];
  let ready = false;
  let onReady: (() => void) | undefined;
  const navigationRef = { isReady: () => ready, addListener: (event: string, callback: () => void) => {
    assert.equal(event, "ready");
    onReady = callback;
    return () => { onReady = undefined; };
  } };
  const exports = {} as { default: () => unknown };
  runInNewContext(source, {
    exports,
    require(name: string) {
      if (name === "react") return { useState: () => [true, () => {}], useEffect: (effect: typeof effects[number]) => effects.push(effect) };
      if (name === "react/jsx-runtime") return { jsx: () => ({}), jsxs: () => ({}) };
      if (name === "expo-router") return { useNavigationContainerRef: () => navigationRef, useRouter: () => ({ replace: (route: string) => routes.push(route) }), useSegments: () => [] };
      if (name === "expo-font") return { useFonts: () => [true, null] };
      if (name === "../src/services/crash-reporting") return { initializeCrashReporting: async () => {}, markCrashReportingAppLoaded: () => {} };
      return {};
    },
  });
  exports.default();
  const cleanup = effects[2]();
  assert.deepEqual(routes, [], "local hydration must not navigate before the stack mounts");
  ready = true;
  onReady?.();
  assert.deepEqual(routes, ["/onboarding"]);
  cleanup?.();
  assert.equal(onReady, undefined);
});

test("remote config flat arrays do not overwrite NL/LU defaults while country-keyed configs do", async () => {
  const values = new Map<string, string>();
  const storage = { getItem: async (key: string) => values.get(key) ?? null, setItem: async (key: string, value: string) => { values.set(key, value); } };
  const beOnlyDomains = ["custom-be.be"];
  const beOnlyContacts = [{ id: "be-custom", label: "BE Custom", description: "BE", kind: "web", href: "https://example.be", variant: "primary" }];
  const client = {
    from: () => ({
      select: async () => ({
        data: [
          { key: "trusted_domains", value: beOnlyDomains },
          { key: "emergency_contacts", value: beOnlyContacts },
        ],
        error: null,
      }),
    }),
  };
  const nlRepo = new RemoteConfigRepository(storage, client as any);
  await nlRepo.saveConfig({ ...defaultConfig, country: "NL" });
  const nlConfig = await nlRepo.getConfig();
  assert.deepEqual(nlConfig.trustedDomains, country.getDefaultTrustedDomains("NL"));
  assert.deepEqual(nlConfig.emergencyContacts, country.getDefaultEmergencyContacts("NL"));

  const beRepo = new RemoteConfigRepository(storage, client as any);
  await beRepo.saveConfig({ ...defaultConfig, country: "BE" });
  const beConfig = await beRepo.getConfig();
  assert.deepEqual(beConfig.trustedDomains, beOnlyDomains);
  assert.deepEqual(beConfig.emergencyContacts, beOnlyContacts);

  const keyedClient = {
    from: () => ({
      select: async () => ({
        data: [
          { key: "trusted_domains", value: { LU: ["custom-lu.lu"] } },
          { key: "emergency_contacts_lu", value: [{ id: "lu-custom", label: "LU", description: "LU", kind: "web", href: "https://example.lu", variant: "primary" }] },
        ],
        error: null,
      }),
    }),
  };
  const luRepo = new RemoteConfigRepository(storage, keyedClient as any);
  await luRepo.saveConfig({ ...defaultConfig, country: "LU" });
  const luConfig = await luRepo.getConfig();
  assert.deepEqual(luConfig.trustedDomains, ["custom-lu.lu"]);
  assert.equal(luConfig.emergencyContacts[0].id, "lu-custom");
});

test("remote configuration persists releaseChannel and parses betaNativeBuildUrls safely", async () => {
  const values = new Map<string, string>();
  const storage = { getItem: async (key: string) => values.get(key) ?? null, setItem: async (key: string, value: string) => { values.set(key, value); } };
  const client = {
    from: () => ({
      select: async () => ({
        data: [
          { key: "beta_native_build_urls", value: { ios: "https://testflight.apple.com/join/abc", android: "http://insecure.invalid/app.apk" } },
        ],
        error: null,
      }),
    }),
  };
  const repo = new RemoteConfigRepository(storage, client as any);
  await repo.saveConfig({ ...defaultConfig, releaseChannel: "beta" });
  const loaded = await repo.getConfig();
  assert.equal(loaded.releaseChannel, "beta");
  assert.equal(loaded.betaNativeBuildUrls.ios, "https://testflight.apple.com/join/abc");
  assert.equal(loaded.betaNativeBuildUrls.android, null);
});
