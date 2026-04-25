import test from "node:test";
import assert from "node:assert/strict";

import { defaultConfig } from "../domain/config";
import { resolveThemeName, themeColors } from "./tokens";

test("default config follows the system theme", () => {
  assert.equal(defaultConfig.theme, "system");
});

test("system theme resolves to the active color scheme", () => {
  assert.equal(resolveThemeName("system", "dark"), "dark");
  assert.equal(resolveThemeName("system", "light"), "light");
  assert.equal(resolveThemeName("system", null), "light");
});

test("dark theme uses dark surfaces with light text", () => {
  assert.equal(themeColors.dark.background, "#101418");
  assert.equal(themeColors.dark.text, "#F7F9FB");
  assert.notEqual(themeColors.dark.background, themeColors.light.background);
});
