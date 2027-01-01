import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import type { AlertItem } from "../domain/scan";
import type { CountryCode } from "../domain/country";

const source = ts.transpileModule(readFileSync(new URL("../../app/(tabs)/alerts.tsx", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

type Element = { type: string; props: Record<string, any> };
const article = (country: CountryCode): AlertItem => ({ id: country, country, title: `${country} news`, summary: "Test", tag: "Test", risk: "low", source: "Official feed", createdAt: "2026-10-21T00:00:00Z" });
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

function createHarness() {
  let config = { country: "BE" as CountryCode };
  const slots: unknown[] = [];
  const countryRef = { current: config.country };
  let slot = 0;
  let focus = () => () => {};
  const requests: Array<{ country: CountryCode; resolve: (items: AlertItem[]) => void; reject: () => void }> = [];
  const exports = {} as { default: () => Element };
  runInNewContext(source, {
    exports,
    setInterval: () => 1,
    clearInterval: () => {},
    require(name: string) {
      if (name === "react") return {
        useCallback: (callback: unknown) => callback,
        useRef: () => countryRef,
        useState(initial: unknown) {
          const index = slot++;
          if (!(index in slots)) slots[index] = initial;
          return [slots[index], (value: unknown) => { slots[index] = value; }];
        },
      };
      if (name === "react/jsx-runtime") return { jsx: (type: string, props: unknown) => ({ type, props }), jsxs: (type: string, props: unknown) => ({ type, props }) };
      if (name === "expo-router") return { useFocusEffect: (effect: typeof focus) => { focus = effect; } };
      if (name === "react-native") return { ScrollView: "ScrollView", RefreshControl: "RefreshControl", AppState: { addEventListener: () => ({ remove() {} }) } };
      if (name === "../../src/repositories/alerts") return { subscribeToAlerts: () => () => {}, alertRepo: { getAlerts: (country: CountryCode) => new Promise<AlertItem[]>((resolve, reject) => { requests.push({ country, resolve, reject: () => reject(new Error("Unavailable")) }); }) } };
      if (name === "../../src/repositories/alert-read-state") return { markAlertsSeen: async () => {} };
      if (name === "../../src/state/ConfigContext") return { useConfig: () => config };
      if (name === "../../src/theme/ThemeContext") return { useThemeColors: () => ({}) };
      if (name === "../../src/i18n/index") return { useLocale: () => "nl", useT: () => (key: string) => key };
      if (name === "../../src/domain/country") return { getCountryProfile: (country: string) => ({ labelKey: country }) };
      return new Proxy({}, { get: (_target, key) => key });
    },
  });
  return {
    requests,
    render() { slot = 0; return exports.default().props.children as Element; },
    focus: () => focus(),
    country(country: CountryCode) { config = { country }; },
  };
}

test("country changes hide previous-country cards immediately while the next feed loads", async () => {
  const app = createHarness();
  app.render();
  const blur = app.focus();
  app.requests[0].resolve([article("BE")]);
  await settle();
  assert.match(JSON.stringify(app.render()), /BE news/);
  app.country("NL");
  const loading = app.render();
  assert.equal(loading.props.children.props.title, "alerts.loading.title");
  assert.doesNotMatch(JSON.stringify(loading), /BE news/);
  blur();
  app.focus();
  app.requests[1].resolve([article("NL")]);
  await settle();
  assert.match(JSON.stringify(app.render()), /NL news/);
});

test("same-country focus refresh keeps usable cards until its response arrives", async () => {
  const app = createHarness();
  app.render();
  const blur = app.focus();
  app.requests[0].resolve([article("BE")]);
  await settle();
  app.render();
  blur();
  app.focus();
  assert.match(JSON.stringify(app.render()), /BE news/);
  app.requests[1].resolve([article("BE")]);
  await settle();
});

test("late manual refresh for the previous country cannot replace the new feed", async () => {
  const app = createHarness();
  app.render();
  const blur = app.focus();
  app.requests[0].resolve([article("BE")]);
  await settle();
  const refresh = app.render().props.refreshControl.props.onRefresh();
  app.country("NL");
  app.render();
  blur();
  app.focus();
  app.requests[2].resolve([article("NL")]);
  await settle();
  app.requests[1].resolve([article("BE")]);
  await refresh;
  assert.match(JSON.stringify(app.render()), /NL news/);
  assert.doesNotMatch(JSON.stringify(app.render()), /BE news/);
});

test("an empty previous feed still loads the new country and displays its failure", async () => {
  const app = createHarness();
  app.render();
  const blur = app.focus();
  app.requests[0].resolve([]);
  await settle();
  assert.equal(app.render().props.children.props.title, "alerts.empty.title");
  app.country("NL");
  assert.equal(app.render().props.children.props.title, "alerts.loading.title");
  blur();
  app.focus();
  app.requests[1].reject();
  await settle();
  assert.equal(app.render().props.children.props.title, "alerts.error.title");
});
