import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import type { ScanKind, ScanResult } from "../domain/scan";
import { initialState, reducer, type AppAction } from "../state/app-state-reducer";

const source = ts.transpileModule(readFileSync(new URL("../../app/result.tsx", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function renderMissingResult(activeKind: ScanKind): string[] {
  const routes: string[] = [];
  const effects: Array<() => void> = [];
  const exports = {} as { default: () => { props: { children: { type: () => null } } } };
  runInNewContext(source, {
    exports,
    require(name: string) {
      if (name === "react") return {
        useEffect: (effect: () => void) => effects.push(effect),
        useRef: () => ({ current: null }),
        useState: (value: unknown) => [value, () => {}],
      };
      if (name === "react/jsx-runtime") return { jsx: (type: unknown, props: unknown) => ({ type, props }) };
      if (name === "react-native") return { StyleSheet: { create: (value: unknown) => value } };
      if (name === "expo-router") return { router: { replace: (route: string) => routes.push(route) } };
      if (name === "../src/state/app-state") return { useAppState: () => ({ activeKind, currentResult: null }) };
      if (name === "../src/state/ConfigContext") return { useConfig: () => ({ haptics: false }) };
      if (name === "../src/theme/ThemeContext") return { useThemeColors: () => ({}) };
      if (name === "../src/i18n/index") return { useT: () => (key: string) => key };
      return {};
    },
  });
  assert.equal(exports.default().props.children.type(), null);
  effects.forEach((effect) => effect());
  return routes;
}

for (const [kind, route] of Object.entries({
  link: "/link-check", phone: "/number-check", message: "/message-check",
  screenshot: "/screenshot-check", qr: "/qr-check", "email-header": "/email-header-check",
})) {
  test(`missing ${kind} result returns to its input instead of Home`, () => {
    assert.deepEqual(renderMissingResult(kind as ScanKind), [route]);
  });
}

const shares: Array<{ kind: "link" | "message" | "screenshot"; action: AppAction; route: string }> = [
  { kind: "link", route: "/link-check", action: { type: "SET_LINK_RAW", input: { ...initialState.link.input, raw: "https://example.com/new-share" } } },
  { kind: "message", route: "/message-check", action: { type: "SET_MESSAGE_RAW", input: { ...initialState.message.input, raw: "A new shared message" } } },
  { kind: "screenshot", route: "/screenshot-check", action: { type: "SET_SCREENSHOT_ASSET", asset: { uri: "content://media/images/1", fileName: "test.png", width: 10, height: 10, selectedAt: "2026-10-21T00:00:00Z" } } },
];

for (const { kind, action, route } of shares) {
  test(`same-kind ${kind} share cannot redirect an invalidated result to Home`, () => {
    const result: ScanResult = { kind, risk: "low", headline: "Previous result", summary: "Test", reasons: [], evidence: [], recommendedActions: [], createdAt: "2026-10-21T00:00:00Z" };
    const completed = reducer(initialState, { type: "LOAD_HISTORY_RESULT", result });
    const drafted = reducer(completed, action);
    assert.equal(drafted.lastCompletedKind, kind);
    assert.equal(drafted[kind].result, null);
    assert.deepEqual(renderMissingResult(drafted.activeKind), [route]);
  });
}
