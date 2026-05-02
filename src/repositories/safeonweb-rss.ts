import { XMLParser } from "fast-xml-parser";
import type { AlertItem } from "../domain/scan";
import type { CountryCode } from "../domain/country";
import type { IAlertRepository } from "./interfaces/IAlertRepository";

const SAFEONWEB_RSS_URL = "https://safeonweb.be/nl/rss";
const FRAUDEHELPDESK_RSS_URL = "https://www.fraudehelpdesk.nl/feed/?post_type=alert";
const GOVCERT_LU_ANNOUNCEMENTS_URL = "https://govcert.lu/announcements/";
const MAX_ALERTS = 12;

function resolveRssUrl(): string {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  if (supabaseUrl) {
    return `${supabaseUrl}/functions/v1/safeonweb-rss`;
  }
  return SAFEONWEB_RSS_URL;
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
  if (!pubDate) return new Date().toISOString();
  const date = new Date(pubDate);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function createdAtFromIsoDate(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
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

export function parseAlertRss(
  xml: string,
  country: CountryCode = "BE",
  source = "Safeonweb",
  idPrefix = "safeonweb",
): AlertItem[] {
  const parser = new XMLParser({
    ignoreAttributes: true,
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

  const channel = doc?.rss?.channel;
  if (!channel || typeof channel !== "object") return [];

  const items: unknown = (channel as Record<string, unknown>).item;
  if (!items) return [];
  const itemList: unknown[] = Array.isArray(items) ? items : [items];

  return itemList.slice(0, MAX_ALERTS).flatMap((item: unknown, index: number) => {
    if (!item || typeof item !== "object") return [];
    const entry = item as Record<string, unknown>;

    const title = typeof entry.title === "string" ? normalizeText(entry.title) : null;
    const summary = typeof entry.description === "string" ? normalizeText(entry.description) : null;

    if (!title || !summary) return [];

    const link = typeof entry.link === "string" ? entry.link : null;
    const category = typeof entry.category === "string" ? entry.category : null;
    const pubDate = typeof entry.pubDate === "string" ? entry.pubDate : null;

    return [
      {
        id: idFrom(idPrefix, link, title, index),
        title,
        summary,
        tag: category || source,
        risk: inferRisk(title, summary),
        createdAt: createdAtFrom(pubDate),
        source,
        sourceUrl: link ?? undefined,
        country,
      },
    ];
  });
}

export function parseSafeonwebRss(xml: string): AlertItem[] {
  return parseAlertRss(xml, "BE", "Safeonweb", "safeonweb");
}

export class RssAlertRepository implements IAlertRepository {
  constructor(
    private readonly country: CountryCode,
    private readonly source: string,
    private readonly idPrefix: string,
    private readonly fetcher: FetchLike = fetch,
    private readonly rssUrl = resolveRssUrl()
  ) {}

  async getAlerts(): Promise<AlertItem[]> {
    const response = await this.fetcher(this.rssUrl, {
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml",
      },
    });

    if (!response.ok) {
      throw new Error(`Safeonweb RSS failed with ${response.status}`);
    }

    const alerts = parseAlertRss(await response.text(), this.country, this.source, this.idPrefix);
    if (alerts.length === 0) {
      throw new Error(`${this.source} RSS returned no usable alerts`);
    }

    return alerts;
  }
}

export class SafeonwebAlertRepository extends RssAlertRepository {
  constructor(fetcher: FetchLike = fetch, rssUrl = resolveRssUrl()) {
    super("BE", "Safeonweb", "safeonweb", fetcher, rssUrl);
  }
}

export class FraudehelpdeskAlertRepository extends RssAlertRepository {
  constructor(fetcher: FetchLike = fetch, rssUrl = FRAUDEHELPDESK_RSS_URL) {
    super("NL", "Fraudehelpdesk", "fraudehelpdesk", fetcher, rssUrl);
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

function parseGovcertSummary(html: string): string | null {
  const explanation = html.match(/<h2 id=explanation>[\s\S]*?<p>([\s\S]*?)<\/p>/i);
  if (explanation?.[1]) return normalizeHtmlText(explanation[1]);

  const firstParagraph = html.match(/<div class=module-article__content>[\s\S]*?<p>([\s\S]*?)<\/p>/i);
  return firstParagraph?.[1] ? normalizeHtmlText(firstParagraph[1]) : null;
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
    private readonly fetcher: FetchLike = fetch,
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

    const details = await Promise.all(
      teasers.map(async (teaser) => {
        try {
          const detailResponse = await this.fetcher(teaser.sourceUrl, {
            headers: {
              Accept: "text/html",
            },
          });
          if (!detailResponse.ok) return null;
          return parseGovcertSummary(await detailResponse.text());
        } catch {
          return null;
        }
      }),
    );

    return teasers.map((teaser, index) => ({
      id: idFromGovcertUrl(teaser.sourceUrl, index),
      title: teaser.title,
      summary: details[index] ?? "GOVCERT.LU phishing threat announcement.",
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
