import type { AlertItem } from "../domain/scan";
import type { IAlertRepository } from "./interfaces/IAlertRepository";

const SAFEONWEB_RSS_URL = "https://safeonweb.be/nl/rss";
const MAX_ALERTS = 12;

function resolveRssUrl(): string {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  if (supabaseUrl) {
    return `${supabaseUrl}/functions/v1/safeonweb-rss`;
  }
  return SAFEONWEB_RSS_URL;
}

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function stripCdata(value: string): string {
  return value.replace(/^<!\[CDATA\[/, "").replace(/\]\]>$/, "");
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCharCode(Number.parseInt(code, 16)))
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, " ");
}

function normalizeText(value: string): string {
  const decoded = decodeXmlEntities(stripCdata(value).trim());
  return decodeXmlEntities(stripHtml(decoded)).replace(/\s+/g, " ").trim();
}

function readTag(itemXml: string, tag: string): string | null {
  const match = itemXml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? normalizeText(match[1]) : null;
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function idFrom(link: string | null, title: string, index: number): string {
  if (link) {
    try {
      const url = new URL(link);
      const lastPathSegment = url.pathname.split("/").filter(Boolean).pop();
      if (lastPathSegment) return `safeonweb-${slugify(lastPathSegment)}`;
    } catch {
      // fall back to title-based id
    }
  }

  return `safeonweb-${slugify(title) || index + 1}`;
}

function createdAtFrom(pubDate: string | null): string {
  if (!pubDate) return new Date().toISOString();
  const date = new Date(pubDate);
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

export function parseSafeonwebRss(xml: string): AlertItem[] {
  const itemMatches = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) ?? [];

  return itemMatches.slice(0, MAX_ALERTS).flatMap((itemXml, index) => {
    const title = readTag(itemXml, "title");
    const summary = readTag(itemXml, "description");

    if (!title || !summary) return [];

    const link = readTag(itemXml, "link");
    const category = readTag(itemXml, "category");
    const pubDate = readTag(itemXml, "pubDate");

    return [
      {
        id: idFrom(link, title, index),
        title,
        summary,
        tag: category || "Safeonweb",
        risk: inferRisk(title, summary),
        createdAt: createdAtFrom(pubDate),
        source: "Safeonweb",
      },
    ];
  });
}

export class SafeonwebAlertRepository implements IAlertRepository {
  constructor(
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

    const alerts = parseSafeonwebRss(await response.text());
    if (alerts.length === 0) {
      throw new Error("Safeonweb RSS returned no usable alerts");
    }

    return alerts;
  }
}

export class AlertRepositoryWithFallback implements IAlertRepository {
  constructor(
    private readonly liveRepository: IAlertRepository,
    private readonly fallbackRepository: IAlertRepository
  ) {}

  async getAlerts(): Promise<AlertItem[]> {
    try {
      return await this.liveRepository.getAlerts();
    } catch {
      return this.fallbackRepository.getAlerts();
    }
  }
}
