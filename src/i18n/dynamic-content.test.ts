import test from "node:test";
import assert from "node:assert/strict";
import { setLocale, t } from "./index";
import type { SupportedLocale, TranslationKey } from "./types";
import { getScreenshotSignalDefinitions } from "../services/screenshot-analysis";
import { LocalAlertRepository, localizeOfflineAlert } from "../repositories/local/alerts";
import { formatTimeAgo } from "../utils/time";

test("checklists, offline examples and relative times follow language changes", async () => {
  const repository = new LocalAlertRepository();
  const original = (await repository.getAlerts("BE"))[0];
  const firstLabels = new Set<string>();
  try {
    for (const locale of ["nl", "de", "fr", "en", "nl"] as SupportedLocale[]) {
      await setLocale(locale);
      const definitions = getScreenshotSignalDefinitions();
      assert.equal(definitions.length, 7);
      assert.equal(definitions[0].label, t("screenshot.reason.securityUrgency.label"));
      firstLabels.add(definitions[0].label);
      for (const country of ["BE", "NL", "LU"] as const) {
        for (const alert of await repository.getAlerts(country)) {
          const translated = localizeOfflineAlert(alert);
          for (const field of ["title", "summary", "tag"] as const) {
            const key = `alerts.examples.${alert.id}.${field}` as TranslationKey;
            assert.equal(translated[field], t(key));
            assert.notEqual(translated[field], key);
          }
          assert.equal(translated.source, t("alerts.examples.source"));
          assert.equal(translated.id, alert.id);
          assert.equal(translated.risk, alert.risk);
        }
      }
      const now = Date.UTC(2026, 9, 21, 12);
      for (const [seconds, key, count] of [
        [0, "now", 0], [60, "minute", 1], [120, "minutes", 2],
        [3600, "hour", 1], [7200, "hours", 2], [86400, "day", 1],
        [172800, "days", 2], [604800, "week", 1], [1209600, "weeks", 2],
      ] as const) {
        assert.equal(formatTimeAgo(new Date(now - seconds * 1000).toISOString(), now), t(`timeAgo.${key}`, { count }));
      }
    }
    assert.equal(firstLabels.size, 4);
    assert.equal(original.source, "KlikNiet redactie", "display translation must not mutate repository classification");
  } finally {
    await setLocale("nl");
  }
});

test("external news and unknown offline content are never translated", async () => {
  const example = (await new LocalAlertRepository().getAlerts("BE"))[0];
  await setLocale("de");
  try {
    const news = { ...example, evergreen: false, source: "Safeonweb", title: "Originele titel" };
    assert.equal(localizeOfflineAlert(news), news);
    const unknown = { ...example, id: "external-article", source: "GOVCERT.LU" };
    assert.equal(localizeOfflineAlert(unknown), unknown);
  } finally {
    await setLocale("nl");
  }
});
