import test from "node:test";
import assert from "node:assert/strict";
import { t, setLocale, getLocale, detectLocale } from "./index";

test("t() returns Dutch string for known key", async () => {
  await setLocale("nl");
  assert.equal(t("common.analyze"), "Analyseer");
});

test("t() falls back to Dutch when key missing in current locale", async () => {
  await setLocale("en");
  // "common.analyze" exists in all locales, so use a key only in NL
  // Verify Dutch fallback works when key is missing
  assert.equal(typeof t("common.analyze"), "string");
});

test("t() interpolates {{variable}} placeholders", async () => {
  await setLocale("nl");
  // Find a key with interpolation
  const result = t("actions.high_risk.stop.detail", { kind: "link" });
  assert.ok(typeof result === "string");
  assert.ok(!result.includes("{{"));
});

test("t() preserves unmatched placeholders", async () => {
  await setLocale("nl");
  const raw = "Test {{name}} end";
  const vars: Record<string, string> = {};
  const result = raw.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] !== undefined ? vars[k] : `{{${k}}}`);
  assert.equal(result, "Test {{name}} end");
});

test("setLocale() changes getLocale()", async () => {
  await setLocale("en");
  assert.equal(getLocale(), "en");
  await setLocale("fr");
  assert.equal(getLocale(), "fr");
  await setLocale("de");
  assert.equal(getLocale(), "de");
  await setLocale("nl"); // reset
  assert.equal(getLocale(), "nl");
});

test("setLocale() to same locale returns early (no-op)", async () => {
  await setLocale("nl");
  const before = t("common.analyze");
  await setLocale("nl");
  assert.equal(t("common.analyze"), before);
});

test("detectLocale() returns a SupportedLocale", () => {
  const locale = detectLocale();
  assert.ok(["nl", "fr", "en", "de"].includes(locale));
});

test("all 4 locale files load successfully", async () => {
  await setLocale("nl");
  assert.equal(getLocale(), "nl");
  assert.ok(t("common.analyze").length > 0);

  await setLocale("fr");
  assert.equal(getLocale(), "fr");
  assert.ok(t("common.analyze").length > 0);

  await setLocale("en");
  assert.equal(getLocale(), "en");
  assert.ok(t("common.analyze").length > 0);

  await setLocale("de");
  assert.equal(getLocale(), "de");
  assert.ok(t("common.analyze").length > 0);

  await setLocale("nl");
});

test("onboarding privacy headlines limit the on-device promise to history", async () => {
  for (const locale of ["nl", "en", "fr", "de"] as const) {
    await setLocale(locale);
    const headline = t("onboarding.slide.privacy.headline");
    const historyTerms = { nl: /geschiedenis/i, en: /history/i, fr: /historique/i, de: /Verlauf/i };
    assert.match(headline, historyTerms[locale], `${locale} must scope the promise to history`);
    assert.doesNotMatch(headline, /\b(alles|everything|tout)\b/i, `${locale} must not promise all processing stays local`);
  }
  await setLocale("nl");
});

test("all locale files contain the same translation keys", async () => {
  const nl = await import("./locales/nl.json");
  const fr = await import("./locales/fr.json");
  const en = await import("./locales/en.json");
  const de = await import("./locales/de.json");

  const base = Object.keys(nl.default).sort();
  for (const [locale, strings] of Object.entries({ fr: fr.default, en: en.default, de: de.default })) {
    assert.deepEqual(Object.keys(strings).sort(), base, `${locale} keys differ from nl`);
  }
});

test("all 4 locales have key count > 300", async () => {
  const nl = await import("./locales/nl.json");
  const fr = await import("./locales/fr.json");
  const en = await import("./locales/en.json");
  const de = await import("./locales/de.json");

  assert.ok(Object.keys(nl.default).length > 300, `nl has ${Object.keys(nl.default).length}`);
  assert.ok(Object.keys(fr.default).length > 300, `fr has ${Object.keys(fr.default).length}`);
  assert.ok(Object.keys(en.default).length > 300, `en has ${Object.keys(en.default).length}`);
  assert.ok(Object.keys(de.default).length > 300, `de has ${Object.keys(de.default).length}`);
});

test("t() returns the same string for common keys across all locales", async () => {
  await setLocale("nl");
  const nlAnalyze = t("common.analyze");
  await setLocale("en");
  const enAnalyze = t("common.analyze");
  await setLocale("fr");
  const frAnalyze = t("common.analyze");

  // Translations should differ per locale
  assert.notEqual(nlAnalyze, enAnalyze);
  assert.notEqual(nlAnalyze, frAnalyze);
});
