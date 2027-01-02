import test from "node:test";
import assert from "node:assert/strict";

import type { AlertItem } from "../domain/scan";
import { LocalAlertRepository } from "./local/alerts";
import {
  AfmAlertRepository,
  BeeSecureAlertRepository,
  BiptAlertRepository,
  CcbAlertRepository,
  CountryAlertRepository,
  EconomieAlertRepository,
  FederalePolitieAlertRepository,
  FraudehelpdeskAlertRepository,
  FsmaAlertRepository,
  GbaAlertRepository,
  GovcertLuAlertRepository,
  MergedAlertRepository,
  PolitieAlertRepository,
  SafeonwebAlertRepository,
  createLiveAlertRepository,
  inferCategory,
  parseAlertRss,
  parseBiptNewsHtml,
  parseFraudehelpdeskJson,
  parseFsmaWarningsHtml,
  parseGbaNewsHtml,
  parseSafeonwebHtml,
} from "./safeonweb-rss";
import { t } from "../i18n/index";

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

test("RSS summaries decode numeric HTML entities such as ellipsis and nbsp and strip BEE SECURE boilerplate", () => {
  const xml = rss(`<item><title>Alerte&#160;fraude</title><description>Attention&#160;: faux messages&#8230; &#x2019;cliquez&#x2019; The post Alerte fraude appeared first on BEE SECURE .</description><link>https://bee-secure.lu/fr/test</link><pubDate>Wed, 21 Oct 2026 10:00:00 GMT</pubDate></item>`);
  const [entry] = parseAlertRss(xml, "LU", "BEE SECURE", "bee-secure");
  assert.equal(entry.title, "Alerte fraude");
  assert.equal(entry.summary, "Attention : faux messages… ’cliquez’");
});

test("FSMA warnings HTML parser extracts dates, titles, links, and banking category", () => {
  const html = `<table><tbody><tr>
    <td class="views-field views-field-field-ct-date-time"><div class="text-content">17/12/2026</div></td>
    <td class="views-field views-field-title"><div class="text-content"><a href="/nl/warnings/whatsapp-beleggingstips">Exclusieve beleggingstips via WhatsApp? Wees voorzichtig!</a></div></td>
  </tr></tbody></table>`;
  const [item] = parseFsmaWarningsHtml(html);
  assert.equal(item.source, "FSMA");
  assert.equal(item.country, "BE");
  assert.equal(item.category, "banking");
  assert.equal(item.createdAt, "2026-12-17T00:00:00.000Z");
  assert.equal(item.sourceUrl, "https://www.fsma.be/nl/warnings/whatsapp-beleggingstips");
});

test("GBA news HTML parser keeps data breach warnings and skips routine holiday notices", () => {
  const html = `
    <div class="media"><div class="media-img"><div class="text text-lg">23 dec<br>2026</div></div><div class="media-body"><h3 class="media-title"><a href="/burger/nieuws/2026/12/23/sluiting">Eindejaarssluiting kantoren</a></h3><p class="media-description">Wij zijn gesloten.</p></div></div>
    <div class="media"><div class="media-img"><div class="text text-lg">12 dec<br>2026</div></div><div class="media-body"><h3 class="media-title"><a href="/burger/nieuws/2026/12/12/datalek">Waarschuwing na groot datalek</a></h3><p class="media-description">Persoonsgegevens werden gelekt.</p></div></div>
    <div class="media"><div class="media-img"><div class="text text-lg">15 maart<br>2026</div></div><div class="media-body"><h3 class="media-title"><a href="/burger/nieuws/2026/03/15/datalek">Datalek maart</a></h3><p class="media-description">Inbreuk gemeld.</p></div></div>
    <div class="media"><div class="media-img"><div class="text text-lg">15 juin<br>2026</div></div><div class="media-body"><h3 class="media-title"><a href="/citoyen/actualites/2026/06/15/fuite">Fuite de données juin</a></h3><p class="media-description">Violation détectée.</p></div></div>
    <div class="media"><div class="media-img"><div class="text text-lg">15 juillet<br>2026</div></div><div class="media-body"><h3 class="media-title"><a href="/citoyen/actualites/2026/07/15/fuite">Fuite de données juillet</a></h3><p class="media-description">Violation détectée.</p></div></div>
  `;
  const items = parseGbaNewsHtml(html);
  assert.equal(items.length, 4);
  assert.equal(items[0].category, "data_breach");
  assert.equal(items[0].createdAt, "2026-12-12T00:00:00.000Z");
  assert.equal(items[1].createdAt, "2026-03-15T00:00:00.000Z");
  assert.equal(items[2].createdAt, "2026-06-15T00:00:00.000Z");
  assert.equal(items[3].createdAt, "2026-07-15T00:00:00.000Z");
  assert.equal(items[0].sourceUrl, "https://www.gegevensbeschermingsautoriteit.be/burger/nieuws/2026/12/12/datalek");
});

test("inferCategory classifies data_breach, delivery, banking, and phishing", () => {
  assert.equal(inferCategory("Groot datalek bij leverancier", "", "GBA"), "data_breach");
  assert.equal(inferCategory("Valse pakket-SMS van bpost", "", "FOD Economie"), "delivery");
  assert.equal(inferCategory("35 frauduleuze platformen", "", "FSMA"), "banking");
  assert.equal(inferCategory("Phishing golf", "", "GOVCERT.LU"), "phishing");
  assert.ok(FsmaAlertRepository && GbaAlertRepository);
});

test("FSMA, GBA, Economie FR, and BEE SECURE DE use the expected proxy routes", async () => {
  const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  process.env.EXPO_PUBLIC_SUPABASE_URL = "https://project.example";
  const calls: string[] = [];
  const fetcher = async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("fsma")) return new Response(`<table><tbody><tr><td class="views-field views-field-field-ct-date-time"><div>17/12/2026</div></td><td class="views-field views-field-title"><a href="/fr/warnings/a">Fraude</a></td></tr></tbody></table>`);
    if (url.includes("gba")) return new Response(`<div class="media"><div class="text text-lg">12 dec<br>2026</div><h3 class="media-title"><a href="/a">Datalek</a></h3><p class="media-description">Fuite</p></div></div>`);
    return new Response(rss(item("Fraude warning")));
  };
  try {
    await new FsmaAlertRepository(fetcher).getAlerts("BE", "fr");
    await new GbaAlertRepository(fetcher).getAlerts("BE", "fr");
    await new EconomieAlertRepository(fetcher).getAlerts("BE", "fr");
    await new BeeSecureAlertRepository(fetcher).getAlerts("LU", "de");
    assert.deepEqual(calls, ["fsma-fr", "gba-fr", "economie-fr", "bee-secure-de"].map((s) => `https://project.example/functions/v1/safeonweb-rss?source=${s}`));
  } finally {
    if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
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

test("Safeonweb HTML parser handles NL summary, FR empty summary fallback, delivery and data_breach categories", () => {
  const html = `
    <div class="views-row"><div class="views-field-nothing"><span class="field-content">
      <div class="news-content">
        <div class="news-date"><span class="day"><time datetime="2026-12-29T21:02:08+01:00" class="datetime">29</time></span></div>
        <div class="news-title"><h2>Verwacht je een pakje? Pas op voor valse leveringsberichten!</h2></div>
        <div class="news-text"><div class="views-field views-field-field-text"><span class="field-content"><p>Kreeg je een sms over een pakket?</p></span></div></div>
        <div class="news-link"><a href="/nl/actueel/valse-leveringsberichten">Lees meer</a></div>
        <div class="news-overlay"></div>
      </div>
      <div class="news-background">/bg.jpg</div>
    </span></div></div>
    <div class="views-row"><div class="views-field-nothing"><span class="field-content">
      <div class="news-content">
        <div class="news-date"><span class="day"><time datetime="2026-12-24T09:50:31+01:00" class="datetime">24</time></span></div>
        <div class="news-title"><h2>Vos données apparaissent dans une fuite de données</h2></div>
        <div class="news-text"></div>
        <div class="news-link"><a href="/fr/actualite/fuite-donnees">Lire plus</a></div>
        <div class="news-overlay"></div>
      </div>
      <div class="news-background">/bg2.jpg</div>
    </span></div></div>
  `;
  const items = parseSafeonwebHtml(html);
  assert.equal(items.length, 2);
  assert.equal(items[0].source, "Safeonweb");
  assert.equal(items[0].country, "BE");
  assert.equal(items[0].category, "delivery");
  assert.equal(items[0].summary, "Kreeg je een sms over een pakket?");
  assert.equal(items[0].sourceUrl, "https://safeonweb.be/nl/actueel/valse-leveringsberichten");
  assert.equal(items[0].createdAt, "2026-12-29T20:02:08.000Z");
  assert.equal(items[1].category, "data_breach");
  assert.equal(items[1].summary, t("alerts.safeonweb.summary"));
  assert.equal(items[1].sourceUrl, "https://safeonweb.be/fr/actualite/fuite-donnees");
});

test("Fraudehelpdesk JSON parser strips invisible Unicode chars, extracts sender, parses UTC dates, and classifies delivery", () => {
  const payload = JSON.stringify([
    {
      date_gmt: "2026-12-31T14:54:02",
      link: "https://www.fraudehelpdesk.nl/valse-email/update-payment/",
      title: { rendered: "Up\u{E0139}d\u{E0139}a\u{E0139}t\u{E0139}e\u200B payment details" },
      content: { rendered: "<p>Van: &#8220;N\u{E0139}etflix&#8221;<br />Datum: 31 december 2026<br />Aan: *****<br />Onderwerp: Update</p><p>Uw betaling is mislukt.</p>" },
    },
    {
      date_gmt: "2026-12-31T14:50:43",
      link: "https://www.fraudehelpdesk.nl/valse-email/pakketstatus-actie-vereist-3/",
      title: { rendered: "Pakketstatus: Actie vereist" },
      content: { rendered: "<p>Van: DHL<br />Onderwerp: Pakketstatus</p><p>Uw pakket van DHL is vastgehouden.</p>" },
    },
  ]);
  const items = parseFraudehelpdeskJson(payload);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, "Update payment details");
  assert.equal(items[0].summary, "Valse e-mail namens Netflix — Uw betaling is mislukt.");
  assert.equal(items[0].createdAt, "2026-12-31T14:54:02.000Z");
  assert.equal(items[0].country, "NL");
  assert.equal(items[0].source, "Fraudehelpdesk");
  assert.equal(items[1].category, "delivery");
});

test("GBA keeps Rijksregisternummer security analysis and Politie keeps cyberincident alerts", async () => {
  const gbaHtml = `
    <div class="media"><div class="media-img"><div class="text text-lg">08 dec<br>2026</div></div><div class="media-body"><h3 class="media-title"><a href="/burger/nieuws/2026/12/08/sluiting">Eindejaarssluiting van 24/12</a></h3><p class="media-description">Prettige feesten.</p></div></div>
    <div class="media"><div class="media-img"><div class="text text-lg">18 dec<br>2026</div></div><div class="media-body"><h3 class="media-title"><a href="/burger/nieuws/2026/12/18/rrn">Onder de loep: Hoe gemakkelijk is het kraken van een gehasht Rijksregisternummer?</a></h3><p class="media-description">Analyse van een belangrijk risico.</p></div></div>
  `;
  const gbaItems = parseGbaNewsHtml(gbaHtml);
  assert.equal(gbaItems.length, 1);
  assert.match(gbaItems[0].title, /Rijksregisternummer/);

  const politieXml = rss(item("Nederland - Cyberincident bij politieleverancier"));
  const politieItems = await new PolitieAlertRepository(async () => new Response(politieXml)).getAlerts();
  assert.equal(politieItems.length, 1);
  assert.equal(politieItems[0].category, "data_breach");
  assert.equal(politieItems[0].risk, "high_risk");
});

test("Safeonweb and Fraudehelpdesk repositories use expected proxy routes", async () => {
  const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  process.env.EXPO_PUBLIC_SUPABASE_URL = "https://project.example";
  const calls: string[] = [];
  const fetcher = async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("fraudehelpdesk")) {
      return new Response(JSON.stringify([{
        date_gmt: "2026-12-31T14:50:43",
        link: "https://www.fraudehelpdesk.nl/valse-email/test/",
        title: { rendered: "Pakketstatus" },
        content: { rendered: "<p>Van: DHL</p>" },
      }]));
    }
    return new Response(`<div class="news-content"><time datetime="2026-12-29T21:02:08+01:00"></time><div class="news-title"><h2>Test</h2></div><div class="news-link"><a href="/nl/actueel/test">Read</a></div><div class="news-overlay"></div></div>`);
  };
  try {
    await new SafeonwebAlertRepository(fetcher).getAlerts("BE", "nl");
    await new SafeonwebAlertRepository(fetcher).getAlerts("BE", "fr");
    await new SafeonwebAlertRepository(fetcher).getAlerts("BE", "en");
    await new FraudehelpdeskAlertRepository(fetcher).getAlerts();
    assert.deepEqual(calls, [
      "safeonweb-nl",
      "safeonweb-fr",
      "safeonweb-en",
      "fraudehelpdesk",
    ].map((s) => `https://project.example/functions/v1/safeonweb-rss?source=${s}`));
  } finally {
    if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
  }
});

test("merging keeps partial successes, deduplicates links and IDs, sorts and bounds results", async () => {
  const first = Array.from({ length: 15 }, (_, index) => alert(`item-${index + 1}`, index + 1));
  first.push(alert("first-copy", 1, "https://publisher.example/shared"));
  const latest = alert("latest-copy", 21, "https://publisher.example/shared");
  const result = await new MergedAlertRepository([
    { getAlerts: async () => first },
    { getAlerts: async () => { throw new Error("Publisher offline"); } },
    { getAlerts: async () => [latest, alert("item-15", 20)] },
  ], 12).getAlerts("NL");

  assert.equal(result.length, 12);
  assert.equal(result[0].id, "latest-copy");
  assert.equal(result[1].id, "item-15");
  assert.equal(result[1].createdAt, "2026-10-20T00:00:00.000Z");
  assert.equal(result.filter((entry) => entry.sourceUrl === latest.sourceUrl).length, 1);
  assert.equal(new Set(result.map((entry) => entry.id)).size, result.length);
  assert.equal(result.at(-1)?.id, "item-5");

  const thirty = Array.from({ length: 30 }, (_, index) => alert(`many-${index + 1}`, (index % 28) + 1));
  const defaultCapped = await new MergedAlertRepository([{ getAlerts: async () => thirty }]).getAlerts("NL");
  assert.equal(defaultCapped.length, 30);
});

test("Federal Police RSS parses Belgian local dates and excludes recruitment notices", async () => {
  const xml = rss(
    item("Oplichters gearresteerd die tientallen slachtoffers maakten", "Di 29.12.2026 - 14:00") +
    item("De rekruteringscampagne voor de Geïntegreerde Politie is gestart", "Ma 28.12.2026 - 09:00"),
  );
  const result = await new FederalePolitieAlertRepository(async () => new Response(xml)).getAlerts("BE", "nl");

  assert.equal(result.length, 1);
  assert.equal(result[0].title, "Oplichters gearresteerd die tientallen slachtoffers maakten");
  assert.equal(result[0].createdAt, "2026-12-29T13:00:00.000Z");
});

test("CCB general feed drops exercises, hackathons and project calls before the item limit", async () => {
  const xml = rss(
    item("Wat als een deel van het licht morgen uitgaat? Nationale cybercrisisoefening SPARK 2026") +
    item("Hack the Government 2026: recorddeelname voor de derde editie") +
    item("SECURE lanceert een tweede Open Call voor kmo's") +
    item("Black Friday luidt drukke periode voor online oplichters in"),
  );
  const result = await new CcbAlertRepository(async () => new Response(xml)).getAlerts("BE", "nl");

  assert.equal(result.length, 1);
  assert.match(result[0].title, /Black Friday/);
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
    const url = String(input);
    calls.push(url);
    if (url.includes("source=govcert")) {
      return new Response(`<a class="teaser" href=https://govcert.lu/articles/1/ data-category="Phishing threat"><span class=teaser__meta-date>2026-10-21</span><h3 class=teaser__headline>Test</h3></a>`);
    }
    return new Response(rss(item("Phishing warning")));
  };
  try {
    const repositories = [
      new EconomieAlertRepository(fetcher), new AfmAlertRepository(fetcher),
      new PolitieAlertRepository(fetcher), new BeeSecureAlertRepository(fetcher),
      new GovcertLuAlertRepository(fetcher),
    ];
    for (const repository of repositories) await repository.getAlerts();
    assert.deepEqual(calls, ["economie", "afm", "politie", "bee-secure", "govcert"]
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
    if (url.includes("source=govcert") || url.includes("source=politie")) return new Response("Offline", { status: 503 });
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
    assert.ok(calls.some((url) => url.includes("source=govcert")));
  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
  }
});

test("BIPT HTML parser keeps telecom fraud and spoofing warnings and skips general notices", () => {
  const html = `
    <ul class="list-group list-group-flush" id="search-results">
      <li class="list-group-item">
        <a href="/gebruikers/nieuws/raadpleging-over-de-eu-kids-act"><h2 class="h3">Raadpleging over de EU KIDS ACT</h2></a>
        <div class="tags">Nieuws - <time datetime="2026-10-09 00:00">09/10/2026</time></div>
        <div class="desc">Voor verantwoordelijke en betrouwbare internetruimten</div>
      </li>
      <li class="list-group-item">
        <a href="/gebruikers/nieuws/aanpak-spoofing-telecomfraude"><h2 class="h3">BIPT pakt spoofing en telecomfraude verder aan</h2></a>
        <div class="tags">Nieuws - <time datetime="2026-11-12 00:00">12/11/2026</time></div>
        <div class="desc">Nieuwe maatregelen tegen smishing en nummermisbruik.</div>
      </li>
    </ul>
  `;
  const items = parseBiptNewsHtml(html);
  assert.equal(items.length, 1);
  assert.equal(items[0].source, "BIPT");
  assert.equal(items[0].country, "BE");
  assert.equal(items[0].sourceUrl, "https://www.bipt.be/gebruikers/nieuws/aanpak-spoofing-telecomfraude");
  assert.equal(items[0].createdAt, "2026-11-12T00:00:00.000Z");
});

test("CCB, BIPT, and Federale Politie repositories route to locale-specific proxy sources", async () => {
  const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  process.env.EXPO_PUBLIC_SUPABASE_URL = "https://project.example";
  const calls: string[] = [];
  const fetcher = async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("bipt")) {
      return new Response(`<ul id="search-results"><li class="list-group-item"><a href="/utilisateurs/actualites/spoofing"><h2>Lutte contre le spoofing</h2></a><time datetime="2026-12-01 00:00">01/12/2026</time><div class="desc">Alerte fraude</div></li></ul>`);
    }
    return new Response(rss(item("Alerte cyberattaque et phishing")));
  };
  try {
    await new CcbAlertRepository(fetcher).getAlerts("BE", "fr");
    await new BiptAlertRepository(fetcher).getAlerts("BE", "fr");
    await new FederalePolitieAlertRepository(fetcher).getAlerts("BE", "fr");
    assert.deepEqual(
      calls,
      ["ccb-fr", "bipt-fr", "politie-be-fr"].map((s) => `https://project.example/functions/v1/safeonweb-rss?source=${s}`),
    );
  } finally {
    if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
  }
});
