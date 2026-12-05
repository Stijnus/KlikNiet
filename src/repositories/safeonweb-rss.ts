import { fetchWithTimeout } from "../lib/fetch-with-timeout";
import { XMLParser } from "fast-xml-parser";
import type { AlertItem } from "../domain/scan";
import type { CountryCode } from "../domain/country";
import type { IAlertRepository } from "./interfaces/IAlertRepository";
import { LocalAlertRepository } from "./local/alerts";

const ECONOMIE_FEED_URL = "https://news.economie.fgov.be/nl/press_releases.atom";
const AFM_FEED_URL = "https://www.afm.nl/nl-nl/rss-feed/waarschuwingen-afm";
const POLITIE_FEED_URL = "https://rss.politie.nl/rss/algemeen/nb/alle-nieuwsberichten.xml";
const BEE_SECURE_FEED_URL = "https://www.bee-secure.lu/fr/tag/arnaque/feed/";
const GOVCERT_LU_ANNOUNCEMENTS_URL = "https://govcert.lu/announcements/";
const MAX_ALERTS = 12;

function resolveRssUrl(source: string, directUrl: string): string {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  if (supabaseUrl) {
    return `${supabaseUrl}/functions/v1/safeonweb-rss?source=${source}`;
  }
  return directUrl;
}

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, " ");
}

function normalizeText(value: string): string {
  return stripHtml(value).replace(/\s+/g, " ").trim();
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&ndash;/g, "-")
    .replace(/&lsquo;|&#8216;/g, "'")
    .replace(/&rsquo;|&#8217;/g, "'")
    .replace(/&ldquo;|&#8220;/g, '"')
    .replace(/&rdquo;|&#8221;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
}

function normalizeHtmlText(value: string): string {
  return normalizeText(decodeHtmlEntities(value));
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function idFrom(prefix: string, link: string | null, title: string, index: number): string {
  if (link) {
    try {
      const url = new URL(link);
      const lastPathSegment = url.pathname.split("/").filter(Boolean).pop();
      if (lastPathSegment) return `${prefix}-${slugify(lastPathSegment)}`;
    } catch {
      // fall back to title-based id
    }
  }

  return `${prefix}-${slugify(title) || index + 1}`;
}

function createdAtFrom(pubDate: string | null): string {
  if (!pubDate) return "";
  const date = new Date(pubDate);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function createdAtFromIsoDate(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function inferRisk(title: string, summary: string): AlertItem["risk"] {
  const text = `${title} ${summary}`.toLowerCase();

  if (/(phishing|fraude|frauduleus|valse|vals|scam|oplichting|malafide)/i.test(text)) {
    return "high_risk";
  }

  if (/(waarschuwing|verdacht|misbruik|gevaar|let op)/i.test(text)) {
    return "suspicious";
  }

  return "caution";
}

function feedText(value: unknown): string | null {
  const text = value && typeof value === "object" ? (value as Record<string, unknown>)["#text"] : value;
  return typeof text === "string" ? normalizeText(text) : null;
}

// shortcut: general feeds expose only recent entries; use dedicated fraud feeds when available.
function isFraudAlert(alert: AlertItem): boolean {
  return /(phishing|fraud|oplicht|bankhelpdesk|nepagent|nepbank|smishing|vishing|\bscam|malafide|valse webshops)/i.test(`${alert.title} ${alert.summary}`);
}

export function parseAlertRss(
  xml: string,
  country: CountryCode = "BE",
  source = "Safeonweb",
  idPrefix = "safeonweb",
  include: (alert: AlertItem) => boolean = () => true,
): AlertItem[] {
  const parser = new XMLParser({
    ignoreAttributes: false,
    ignoreDeclaration: true,
    processEntities: true,
    htmlEntities: true,
  });

  let doc: any;
  try {
    doc = parser.parse(xml);
  } catch {
    return [];
  }

  const items: unknown = doc?.rss?.channel?.item ?? doc?.feed?.entry;
  if (!items) return [];
  const itemList: unknown[] = Array.isArray(items) ? items : [items];

  return itemList.flatMap((item: unknown, index: number): AlertItem[] => {
    if (!item || typeof item !== "object") return [];
    const entry = item as Record<string, unknown>;

    const title = feedText(entry.title);
    const summary = feedText(entry.description ?? entry.summary);

    if (!title || !summary) return [];

    const links = Array.isArray(entry.link) ? entry.link : [entry.link];
    const articleLink = links.find((link) => link && typeof link === "object" && (!link["@_rel"] || link["@_rel"] === "alternate"));
    const href = articleLink?.["@_href"];
    const link = typeof entry.link === "string" ? entry.link : typeof href === "string" ? href : null;
    const category = typeof entry.category === "string" ? entry.category : null;
    const pubDate = feedText(entry.pubDate ?? entry.published ?? entry.updated);

    return [
      {
        id: idFrom(idPrefix, link, title, index),
        title,
        summary,
        tag: category || source,
        risk: inferRisk(title, summary),
        createdAt: createdAtFrom(pubDate),
        source,
        sourceUrl: typeof link === "string" ? link : undefined,
        country,
      },
    ];
  }).filter(include).slice(0, MAX_ALERTS);
}

export function parseSafeonwebRss(xml: string): AlertItem[] {
  return parseAlertRss(xml, "BE", "Safeonweb", "safeonweb");
}

export class RssAlertRepository implements IAlertRepository {
  constructor(
    private readonly country: CountryCode,
    private readonly source: string,
    private readonly idPrefix: string,
    private readonly fetcher: FetchLike = fetchWithTimeout,
    private readonly rssUrl: string,
    private readonly include?: (alert: AlertItem) => boolean,
  ) {}

  async getAlerts(): Promise<AlertItem[]> {
    const response = await this.fetcher(this.rssUrl, {
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
      },
    });

    if (!response.ok) {
      throw new Error(`${this.source} feed failed with ${response.status}`);
    }

    const alerts = parseAlertRss(await response.text(), this.country, this.source, this.idPrefix, this.include);
    if (alerts.length === 0) {
      throw new Error(`${this.source} RSS returned no usable alerts`);
    }

    return alerts;
  }
}

export class EconomieAlertRepository extends RssAlertRepository {
  constructor(fetcher: FetchLike = fetchWithTimeout, rssUrl = resolveRssUrl("economie", ECONOMIE_FEED_URL)) {
    super("BE", "FOD Economie", "economie", fetcher, rssUrl, isFraudAlert);
  }
}

export class AfmAlertRepository extends RssAlertRepository {
  constructor(fetcher: FetchLike = fetchWithTimeout, rssUrl = resolveRssUrl("afm", AFM_FEED_URL)) {
    super("NL", "AFM", "afm", fetcher, rssUrl);
  }
}

export class PolitieAlertRepository extends RssAlertRepository {
  constructor(fetcher: FetchLike = fetchWithTimeout, rssUrl = resolveRssUrl("politie", POLITIE_FEED_URL)) {
    super("NL", "Politie", "politie", fetcher, rssUrl, isFraudAlert);
  }
}

export class BeeSecureAlertRepository extends RssAlertRepository {
  constructor(fetcher: FetchLike = fetchWithTimeout, rssUrl = resolveRssUrl("bee-secure", BEE_SECURE_FEED_URL)) {
    super("LU", "BEE SECURE", "bee-secure", fetcher, rssUrl);
  }
}

type GovcertTeaser = {
  title: string;
  category: string;
  createdAt: string;
  sourceUrl: string;
};

function parseGovcertTeasers(html: string): GovcertTeaser[] {
  const teasers: GovcertTeaser[] = [];
  const pattern =
    /<a\s+class="teaser[^"]*"\s+href=(?:"([^"]+)"|([^\s>]+))\s+data-category="([^"]+)"[\s\S]*?<span class=teaser__meta-date>([^<]+)<\/span>[\s\S]*?<h3 class=teaser__headline>([^<]+)<\/h3>/g;

  for (const match of html.matchAll(pattern)) {
    const sourceUrl = match[1] ?? match[2];
    const category = normalizeHtmlText(match[3]);
    const date = normalizeHtmlText(match[4]);
    const title = normalizeHtmlText(match[5]);

    if (!sourceUrl || !title || !date) continue;

    teasers.push({
      title,
      category: category || "Phishing threat",
      createdAt: createdAtFromIsoDate(date),
      sourceUrl,
    });
  }

  return teasers.slice(0, MAX_ALERTS);
}

function idFromGovcertUrl(sourceUrl: string, index: number): string {
  try {
    const url = new URL(sourceUrl);
    const path = url.pathname.split("/").filter(Boolean).join("-");
    return `govcert-${slugify(path) || index + 1}`;
  } catch {
    return `govcert-${index + 1}`;
  }
}

export class GovcertLuAlertRepository implements IAlertRepository {
  constructor(
    private readonly fetcher: FetchLike = fetchWithTimeout,
    private readonly announcementsUrl = GOVCERT_LU_ANNOUNCEMENTS_URL,
  ) {}

  async getAlerts(): Promise<AlertItem[]> {
    const response = await this.fetcher(this.announcementsUrl, {
      headers: {
        Accept: "text/html",
      },
    });

    if (!response.ok) {
      throw new Error(`GOVCERT.LU announcements failed with ${response.status}`);
    }

    const teasers = parseGovcertTeasers(await response.text());
    if (teasers.length === 0) {
      throw new Error("GOVCERT.LU announcements returned no usable alerts");
    }

    return teasers.map((teaser, index) => ({
      id: idFromGovcertUrl(teaser.sourceUrl, index),
      title: teaser.title,
      summary: "GOVCERT.LU phishing threat announcement.",
      tag: teaser.category,
      risk: "high_risk",
      createdAt: teaser.createdAt,
      source: "GOVCERT.LU",
      sourceUrl: teaser.sourceUrl,
      country: "LU",
    }));
  }
}

export class AlertRepositoryWithFallback implements IAlertRepository {
  constructor(
    private readonly liveRepository: IAlertRepository,
    private readonly fallbackRepository: IAlertRepository
  ) {}

  async getAlerts(country: CountryCode = "BE"): Promise<AlertItem[]> {
    try {
      const alerts = await this.liveRepository.getAlerts(country);
      if (alerts.length === 0) {
        return this.fallbackRepository.getAlerts(country);
      }
      return alerts;
    } catch {
      return this.fallbackRepository.getAlerts(country);
    }
  }
}

export class CountryAlertRepository implements IAlertRepository {
  constructor(
    private readonly liveRepositories: Record<CountryCode, IAlertRepository>,
    private readonly fallbackRepository: IAlertRepository,
  ) {}

  async getAlerts(country: CountryCode = "BE"): Promise<AlertItem[]> {
    try {
      const alerts = await this.liveRepositories[country].getAlerts(country);
      if (alerts.length === 0) {
        return this.fallbackRepository.getAlerts(country);
      }
      return alerts;
    } catch {
      return this.fallbackRepository.getAlerts(country);
    }
  }
}

export class MergedAlertRepository implements IAlertRepository {
  constructor(private readonly repositories: IAlertRepository[]) {}

  async getAlerts(country: CountryCode): Promise<AlertItem[]> {
    const results = await Promise.allSettled(this.repositories.map((repository) => repository.getAlerts(country)));
    const alerts = results.flatMap((result) => result.status === "fulfilled" ? result.value : []);
    if (alerts.length === 0) throw new Error("No live alerts available");
    return [...new Map(alerts.map((alert) => [alert.sourceUrl ?? alert.id, alert])).values()]
      .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)).slice(0, MAX_ALERTS);
  }
}

export function createLiveAlertRepository(): IAlertRepository {
  return new CountryAlertRepository({
    BE: new EconomieAlertRepository(),
    NL: new MergedAlertRepository([new AfmAlertRepository(), new PolitieAlertRepository()]),
    LU: new MergedAlertRepository([new GovcertLuAlertRepository(), new BeeSecureAlertRepository()]),
  }, new LocalAlertRepository());
}
