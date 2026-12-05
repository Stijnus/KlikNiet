import test from "node:test";
import assert from "node:assert/strict";

import type { AlertItem } from "../domain/scan";
import { LocalAlertRepository } from "./local/alerts";
import {
  AfmAlertRepository,
  BeeSecureAlertRepository,
  CountryAlertRepository,
  EconomieAlertRepository,
  MergedAlertRepository,
  PolitieAlertRepository,
  createLiveAlertRepository,
  parseAlertRss,
} from "./safeonweb-rss";

const rss = (items: string) => `<rss version="2.0"><channel>${items}</channel></rss>`;
const item = (title: string, date = "Wed, 21 Oct 2026 10:00:00 GMT") =>
  `<item><title>${title}</title><description>Warning details</description><link>https://publisher.example/${title}</link><pubDate>${date}</pubDate></item>`;

function alert(id: string, day: number, sourceUrl?: string): AlertItem {
  return {
    id, title: id, summary: id, tag: "Test", risk: "caution", source: "Test", country: "NL",
    createdAt: `2026-10-${String(day).padStart(2, "0")}T00:00:00.000Z`, sourceUrl,
  };
}

test("FOD-style Atom preserves text constructs, article links and publication dates", () => {
  const result = parseAlertRss(`<?xml version="1.0"?>
    <feed xmlns="http://www.w3.org/2005/Atom">
      <entry>
        <title type="html">Let op voor fraude &amp; phishing</title>
        <summary type="html">&lt;p&gt;Deel &lt;strong&gt;nooit&lt;/strong&gt; uw bankcodes.&lt;/p&gt;</summary>
        <link rel="self" href="https://publisher.example/api/1" />
        <link rel="alternate" type="text/html" href="https://publisher.example/waarschuwing" />
        <published>2026-10-20T09:30:00+02:00</published>
        <updated>2026-10-21T10:00:00+02:00</updated>
      </entry>
      <entry>
        <title type="text">Tweede waarschuwing</title><summary type="text">Valse berichten</summary>
        <link href="https://publisher.example/tweede" /><updated>2026-10-19T12:00:00Z</updated>
      </entry>
    </feed>`, "BE", "FOD Economie", "economie");

  assert.equal(result.length, 2);
  assert.equal(result[0].title, "Let op voor fraude & phishing");
  assert.equal(result[0].summary, "Deel nooit uw bankcodes.");
  assert.equal(result[0].sourceUrl, "https://publisher.example/waarschuwing");
  assert.equal(result[0].createdAt, "2026-10-20T07:30:00.000Z");
  assert.equal(result[1].createdAt, "2026-10-19T12:00:00.000Z");
});

test("general publisher feeds filter unrelated items before the twelve-item limit", async () => {
  const unrelated = item("Een sensibiliseringscampagne over economie")
    + Array.from({ length: 14 }, (_, index) => item(`Routine-news-${index}`)).join("");
  const fetcher = async () => new Response(rss(unrelated + item("Nieuwe bankhelpdeskfraude")));

  for (const repository of [new PolitieAlertRepository(fetcher), new EconomieAlertRepository(fetcher)]) {
    const result = await repository.getAlerts();
    assert.equal(result.length, 1);
    assert.equal(result[0].title, "Nieuwe bankhelpdeskfraude");
    assert.equal(result[0].risk, "high_risk");
  }
});

test("maintenance HTML and failed feeds are rejected without inventing dates", async () => {
  const html = "<!doctype html><html><title>Onderhoud</title><body>Unavailable</body></html>";
  assert.deepEqual(parseAlertRss(html), []);
  const undated = parseAlertRss(rss(item("No date", "") + item("Invalid date", "not-a-date")));
  assert.equal(undated.length, 2);
  assert.ok(undated.every((entry) => entry.createdAt === ""));
  await assert.rejects(new AfmAlertRepository(async () => new Response(html)).getAlerts(), /AFM.*no usable alerts/);
  await assert.rejects(new PolitieAlertRepository(async () => new Response(html, { status: 503 })).getAlerts(), /Politie.*503/);
});

test("merging keeps partial successes, deduplicates links and IDs, sorts and bounds results", async () => {
  const first = Array.from({ length: 15 }, (_, index) => alert(`item-${index + 1}`, index + 1));
  first.push(alert("first-copy", 1, "https://publisher.example/shared"));
  const latest = alert("latest-copy", 21, "https://publisher.example/shared");
  const result = await new MergedAlertRepository([
    { getAlerts: async () => first },
    { getAlerts: async () => { throw new Error("Publisher offline"); } },
    { getAlerts: async () => [latest, alert("item-15", 20)] },
  ]).getAlerts("NL");

  assert.equal(result.length, 12);
  assert.equal(result[0].id, "latest-copy");
  assert.equal(result[1].id, "item-15");
  assert.equal(result[1].createdAt, "2026-10-20T00:00:00.000Z");
  assert.equal(result.filter((entry) => entry.sourceUrl === latest.sourceUrl).length, 1);
  assert.equal(new Set(result.map((entry) => entry.id)).size, result.length);
  assert.equal(result.at(-1)?.id, "item-5");
});

test("no usable merged feed permits the existing country-specific offline fallback", async () => {
  const unavailable = new MergedAlertRepository([
    { getAlerts: async () => [] },
    { getAlerts: async () => { throw new Error("Publisher offline"); } },
  ]);
  await assert.rejects(unavailable.getAlerts("NL"), /No live alerts/);
  const result = await new CountryAlertRepository(
    { BE: unavailable, NL: unavailable, LU: unavailable }, new LocalAlertRepository(),
  ).getAlerts("NL");
  assert.ok(result.length > 0);
  assert.ok(result.every((entry) => entry.country === "NL" && entry.evergreen));
});

test("each RSS publisher uses its selected proxy route when Supabase is configured", async () => {
  const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  process.env.EXPO_PUBLIC_SUPABASE_URL = "https://project.example";
  const calls: string[] = [];
  const fetcher = async (input: RequestInfo | URL) => {
    calls.push(String(input));
    return new Response(rss(item("Phishing warning")));
  };
  try {
    const repositories = [
      new EconomieAlertRepository(fetcher), new AfmAlertRepository(fetcher),
      new PolitieAlertRepository(fetcher), new BeeSecureAlertRepository(fetcher),
    ];
    for (const repository of repositories) await repository.getAlerts();
    assert.deepEqual(calls, ["economie", "afm", "politie", "bee-secure"]
      .map((source) => `https://project.example/functions/v1/safeonweb-rss?source=${source}`));
  } finally {
    if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
  }
});

test("default live countries keep serving a healthy feed when a second publisher fails", async () => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  process.env.EXPO_PUBLIC_SUPABASE_URL = "https://project.example";
  const calls: string[] = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("govcert.lu") || url.includes("source=politie")) return new Response("Offline", { status: 503 });
    return new Response(rss(item("Phishing warning")));
  };
  try {
    const repository = createLiveAlertRepository();
    for (const [country, source] of [["BE", "FOD Economie"], ["NL", "AFM"], ["LU", "BEE SECURE"]] as const) {
      const result = await repository.getAlerts(country);
      assert.equal(result[0].source, source);
      assert.ok(result.every((entry) => entry.country === country && !entry.evergreen));
    }
    assert.ok(calls.some((url) => url.includes("source=politie")));
    assert.ok(calls.some((url) => url.includes("govcert.lu")));
  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
  }
});
