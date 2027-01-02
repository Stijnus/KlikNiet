import test from "node:test";
import assert from "node:assert/strict";

import type { CountryCode } from "../domain/country";
import type { AlertItem } from "../domain/scan";
import { LocalAlertRepository } from "./local/alerts";
import { RemoteAlertRepository } from "./remote/alerts";
import { CountryAlertRepository, GovcertLuAlertRepository } from "./safeonweb-rss";
import type { IAlertRepository } from "./interfaces/IAlertRepository";
import { t } from "../i18n/index";

class RecordingRepository implements IAlertRepository {
  calls: CountryCode[] = [];

  constructor(private readonly id: string) {}

  async getAlerts(country: CountryCode): Promise<AlertItem[]> {
    this.calls.push(country);
    return [
      {
        id: this.id,
        title: this.id,
        summary: this.id,
        tag: "Test",
        risk: "caution",
        createdAt: new Date(0).toISOString(),
        source: "Test",
        country,
      },
    ];
  }
}

class EmptyRepository implements IAlertRepository {
  async getAlerts(): Promise<AlertItem[]> {
    return [];
  }
}

class ThrowingRepository implements IAlertRepository {
  async getAlerts(): Promise<AlertItem[]> {
    throw new Error("offline");
  }
}

class EmptySupabaseBuilder {
  called = false;

  select() {
    this.called = true;
    return this;
  }

  eq() {
    return this;
  }

  order() { return this; }

  async limit() {
    return { data: [], error: null };
  }
}

class FakeSupabaseClient {
  builder = new EmptySupabaseBuilder();

  from() {
    return this.builder;
  }
}

class ErrorSupabaseBuilder {
  select() {
    return this;
  }

  eq() {
    return this;
  }

  order() { return this; }

  async limit() {
    return { data: null, error: { message: "schema cache missing country column" } };
  }
}

class ErrorSupabaseClient {
  from() {
    return new ErrorSupabaseBuilder();
  }
}

class MemoryStorage {
  values = new Map<string, string>();

  async getItem(key: string): Promise<string | null> {
    return this.values.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    this.values.set(key, value);
  }
}

test("local fallback returns country-specific alerts", async () => {
  const repo = new LocalAlertRepository();

  const be = await repo.getAlerts("BE");
  const nl = await repo.getAlerts("NL");
  const lu = await repo.getAlerts("LU");

  assert.ok(be.length > 0);
  assert.ok(nl.length > 0);
  assert.ok(lu.length > 0);
  assert.ok(be.every((alert) => alert.country === "BE"));
  assert.ok(nl.every((alert) => alert.country === "NL"));
  assert.ok(lu.every((alert) => alert.country === "LU"));
  assert.notEqual(be[0].id, nl[0].id);
});

test("country alert repository routes BE/NL/LU to the matching source", async () => {
  const be = new RecordingRepository("be");
  const nl = new RecordingRepository("nl");
  const lu = new RecordingRepository("lu");
  const fallback = new LocalAlertRepository();
  const repo = new CountryAlertRepository({ BE: be, NL: nl, LU: lu }, fallback);

  assert.equal((await repo.getAlerts("BE"))[0].id, "be");
  assert.equal((await repo.getAlerts("NL"))[0].id, "nl");
  assert.equal((await repo.getAlerts("LU"))[0].id, "lu");
  assert.deepEqual(be.calls, ["BE"]);
  assert.deepEqual(nl.calls, ["NL"]);
  assert.deepEqual(lu.calls, ["LU"]);
});

test("country alert repository falls back when a live country source returns no alerts", async () => {
  const fallback = new LocalAlertRepository();
  const repo = new CountryAlertRepository(
    { BE: new EmptyRepository(), NL: new EmptyRepository(), LU: new EmptyRepository() },
    fallback,
  );

  const nl = await repo.getAlerts("NL");
  const lu = await repo.getAlerts("LU");

  assert.ok(nl.length > 0);
  assert.ok(lu.length > 0);
  assert.ok(nl.every((alert) => alert.country === "NL"));
  assert.ok(lu.every((alert) => alert.country === "LU"));
});

test("GOVCERT Luxembourg repository maps official announcements to LU alerts", async () => {
  const fetcher = async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/announcements/")) {
      return new Response(`
        <a class="teaser teaser--phishing-threat" href=https://govcert.lu/articles/phishing-threats/20260123-1/ data-category="Phishing threat" data-date="January 2026">
          <span class=teaser__meta-date>2026-01-23</span>
          <h3 class=teaser__headline>CCSS (Phishing)</h3>
        </a>
      `);
    }

    return new Response(`
      <h1 class=module-article__headline>CCSS (Phishing)</h1>
      <div class=module-article__content><div class=content>
        <h2 id=explanation>Explanation</h2>
        <p>The objective of this phishing campaign is to obtain personal information and credit card credentials.</p>
      </div></div>
    `);
  };

  const repo = new GovcertLuAlertRepository(fetcher as any);

  const alerts = await repo.getAlerts();

  assert.equal(alerts[0].source, "GOVCERT.LU");
  assert.equal(alerts[0].country, "LU");
  assert.equal(alerts[0].title, "CCSS (Phishing)");
  assert.equal(
    alerts[0].summary,
    t("alerts.govcert.summary"),
  );
  assert.equal(alerts[0].sourceUrl, "https://govcert.lu/articles/phishing-threats/20260123-1/");
});

test("remote alert repository uses the injected fallback when Supabase returns an empty feed", async () => {
  const client = new FakeSupabaseClient();
  const repo = new RemoteAlertRepository(client as any, new LocalAlertRepository());

  const alerts = await repo.getAlerts("NL");

  assert.equal(client.builder.called, true);
  assert.ok(alerts.length > 0);
  assert.ok(alerts.every((alert) => alert.country === "NL"));
  assert.equal(alerts[0].source, "KlikNiet redactie");
});

test("remote alert repository ignores stale empty cache when Supabase errors", async () => {
  const storage = new MemoryStorage();
  await storage.setItem("@klikniet/cache/alerts/LU/nl", JSON.stringify([]));
  const repo = new RemoteAlertRepository(new ErrorSupabaseClient() as any, new LocalAlertRepository(), storage);

  const alerts = await repo.getAlerts("LU");

  assert.ok(alerts.length > 0);
  assert.ok(alerts.every((alert) => alert.country === "LU"));
  assert.equal(alerts[0].source, "KlikNiet redactie");
});

test("remote alert repository falls back to live country alerts before local editorial alerts", async () => {
  const originalFetch = globalThis.fetch;
  const originalSupabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;

  globalThis.fetch = async () =>
    new Response(`<?xml version="1.0" encoding="utf-8"?>
      <rss version="2.0">
        <channel>
          <item>
            <title>FOD Economie phishing warning</title>
            <description>Fraudulent message warning from the official feed.</description>
            <link>https://news.economie.fgov.be/live-warning/</link>
            <pubDate>Mon, 01 Jan 2024 10:00:00 GMT</pubDate>
          </item>
        </channel>
      </rss>`);

  try {
    const repo = new RemoteAlertRepository(new ErrorSupabaseClient() as any, undefined, new MemoryStorage());

    const alerts = await repo.getAlerts("BE");

    assert.equal(alerts[0].source, "FOD Economie");
    assert.equal(alerts[0].country, "BE");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalSupabaseUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = originalSupabaseUrl;
  }
});

test("remote alert repository prefers live fallback over stale cached alerts when Supabase errors", async () => {
  const storage = new MemoryStorage();
  await storage.setItem(
    "@klikniet/cache/alerts/LU",
    JSON.stringify([
      {
        id: "stale-lu",
        title: "Old local Luxembourg alert",
        summary: "Old cached content",
        tag: "Test",
        risk: "caution",
        createdAt: new Date(0).toISOString(),
        source: "KlikNiet redactie",
        country: "LU",
      },
    ]),
  );
  const repo = new RemoteAlertRepository(new ErrorSupabaseClient() as any, new RecordingRepository("live-lu"), storage);

  const alerts = await repo.getAlerts("LU");

  assert.equal(alerts[0].id, "live-lu");
});

test("remote alert repository keeps cached alerts when Supabase and live fallback both fail", async () => {
  const storage = new MemoryStorage();
  await storage.setItem(
    "@klikniet/cache/alerts/LU/nl",
    JSON.stringify([
      {
        id: "cached-lu",
        title: "Cached Luxembourg alert",
        summary: "Cached content",
        tag: "Test",
        risk: "caution",
        createdAt: new Date(0).toISOString(),
        source: "GOVCERT.LU",
        country: "LU",
      },
    ]),
  );
  const repo = new RemoteAlertRepository(new ErrorSupabaseClient() as any, new ThrowingRepository(), storage);

  const alerts = await repo.getAlerts("LU");

  assert.equal(alerts[0].id, "cached-lu");
});

test("remote alert repository filters DB rows by locale and caches per locale", async () => {
  const storage = new MemoryStorage();
  const makeClient = (rows: Record<string, unknown>[]) => ({
    from: () => ({
      select() { return this; },
      eq() { return this; },
      order() { return this; },
      async limit() { return { data: rows, error: null }; },
    }),
  });

  const beRepo = new RemoteAlertRepository(
    makeClient([
      { id: "be-nl", title: "NL alert", summary: "s", tag: "FSMA", risk: "high_risk", source: "FSMA", created_at: "2026-12-20T00:00:00Z", source_url: null, locale: "nl" },
      { id: "be-fr", title: "FR alert", summary: "s", tag: "FSMA", risk: "high_risk", source: "FSMA", created_at: "2026-12-20T00:00:00Z", source_url: null, locale: "fr" },
    ]) as any,
    new EmptyRepository(),
    storage,
  );
  const beFr = await beRepo.getAlerts("BE", "fr");
  assert.deepEqual(beFr.map((a) => a.id), ["be-fr"]);
  assert.ok(await storage.getItem("@klikniet/cache/alerts/BE/fr"));
  assert.equal(await storage.getItem("@klikniet/cache/alerts/BE/nl"), null);

  const luRepo = new RemoteAlertRepository(
    makeClient([
      { id: "lu-fr", title: "FR", summary: "s", tag: "BEE SECURE", risk: "high_risk", source: "BEE SECURE", created_at: "2026-12-20T00:00:00Z", source_url: null, locale: "fr" },
      { id: "lu-de", title: "DE", summary: "s", tag: "BEE SECURE", risk: "high_risk", source: "BEE SECURE", created_at: "2026-12-20T00:00:00Z", source_url: null, locale: "de" },
      { id: "lu-en", title: "EN", summary: "s", tag: "GOVCERT.LU", risk: "high_risk", source: "GOVCERT.LU", created_at: "2026-12-20T00:00:00Z", source_url: null, locale: "en" },
    ]) as any,
    new EmptyRepository(),
    storage,
  );
  const luDe = await luRepo.getAlerts("LU", "de");
  assert.deepEqual(luDe.map((a) => a.id).sort(), ["lu-de", "lu-en"]);
});

test("database articles never prevent live feed refresh", async () => {
  const feed = new RecordingRepository("official-latest");
  const client = { from: () => ({ select() { return this; }, eq() { return this; }, order() { return this; },
    async limit() { return { data: [{ id: "old-editorial", title: "Old", summary: "Old", tag: "News", risk: "caution", source: "Editorial", created_at: "2020-01-01", source_url: null }], error: null }; } }) };
  const result = await new RemoteAlertRepository(client as any, feed, new MemoryStorage()).getAlerts("BE");
  assert.deepEqual(feed.calls, ["BE"]);
  assert.ok(result.some((alert) => alert.id === "official-latest"));
  assert.ok(result.some((alert) => alert.id === "old-editorial"));
});

test("remote alert repository hides off-topic database notices and duplicate stories", async () => {
  const storage = new MemoryStorage();
  const rows = [
    {
      id: "event", title: "Hack the Government 2026: recorddeelname voor de derde editie", summary: "CCB News",
      tag: "CCB", risk: "caution", source: "CCB", created_at: "2026-12-20T00:00:00Z",
      source_url: "https://ccb.example/event", locale: "nl",
    },
    {
      id: "safeonweb-story", title: "Black Friday luidt drukke periode voor online oplichters in.", summary: "Stop en controleer.",
      tag: "Safeonweb", risk: "high_risk", source: "Safeonweb", created_at: "2026-11-26T00:00:00Z",
      source_url: "https://safeonweb.example/story", locale: "nl",
    },
    {
      id: "ccb-story", title: "Black Friday luidt drukke periode voor online oplichters in!", summary: "Stop en controleer.",
      tag: "CCB", risk: "high_risk", source: "CCB", created_at: "2026-11-27T00:00:00Z",
      source_url: "https://ccb.example/story", locale: "nl",
    },
    {
      id: "procedure", title: "De GBA past haar klachtenprocedure aan naar aanleiding van de nieuwe organieke wet", summary: "Herzien.",
      tag: "GBA", risk: "caution", source: "GBA", created_at: "2026-12-23T00:00:00Z",
      source_url: "https://gba.example/procedure", locale: "nl",
    },
  ];
  const client = {
    from: () => ({
      select() { return this; },
      eq() { return this; },
      order() { return this; },
      async limit() { return { data: rows, error: null }; },
    }),
  };
  const repo = new RemoteAlertRepository(client as any, new EmptyRepository(), storage);

  const alerts = await repo.getAlerts("BE", "nl");

  assert.deepEqual(alerts.map((alert) => alert.id), ["ccb-story"]);
  assert.equal(alerts[0].country, "BE");
});

test("offline examples do not pretend to be freshly published news", async () => {
  const result = await new LocalAlertRepository().getAlerts("BE");
  assert.ok(result.every((alert) => alert.evergreen && alert.createdAt === ""));
});
