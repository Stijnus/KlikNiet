import test from "node:test";
import assert from "node:assert/strict";

import { defaultConfig } from "../domain/config";
import { resolveThemeName, themeColors, minTouchTarget } from "./tokens";

test("default config follows the system theme", () => {
  assert.equal(defaultConfig.theme, "system");
});

test("system theme resolves to the active color scheme", () => {
  assert.equal(resolveThemeName("system", "dark"), "dark");
  assert.equal(resolveThemeName("system", "light"), "light");
  assert.equal(resolveThemeName("system", null), "light");
});

function luminance(hex: string) {
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("light and dark action and risk colors retain readable contrast", () => {
  for (const colors of Object.values(themeColors)) {
    const pairs = [
      [colors.text, colors.background],
      [colors.textSoft, colors.surfaceRaised],
      [colors.onPrimary, colors.primary],
      [colors.primary, colors.primaryContainer],
      [colors.onDanger, colors.danger],
      [colors.success, colors.successSoft],
      [colors.caution, colors.cautionSoft],
      [colors.tertiary, colors.tertiaryFixed],
      [colors.error, colors.errorContainer],
    ];
    for (const [foreground, background] of pairs) {
      assert.ok(contrast(foreground, background) >= 4.5, `${foreground} on ${background}`);
    }
  }
  assert.ok(luminance(themeColors.dark.background) < luminance(themeColors.light.background));
  assert.ok(minTouchTarget >= 48);
});
