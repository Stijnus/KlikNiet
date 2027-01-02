import { fetchWithTimeout } from "../lib/fetch-with-timeout";
import { XMLParser } from "fast-xml-parser";
import type { AlertCategory, AlertItem } from "../domain/scan";
import type { CountryCode } from "../domain/country";
import { getLocale, t } from "../i18n/index";
import type { SupportedLocale } from "../i18n/types";
import type { IAlertRepository } from "./interfaces/IAlertRepository";
import { LocalAlertRepository } from "./local/alerts";
import { curateAlertFeed, isConsumerRelevantNews } from "./alert-curation";
import { parsePublicationDate } from "../utils/parse-publication-date";

const SAFEONWEB_URLS: Record<"nl" | "fr" | "en", string> = {
  nl: "https://safeonweb.be/nl/actueel",
  fr: "https://safeonweb.be/fr/actualites",
  en: "https://safeonweb.be/en/news",
};
const ECONOMIE_NL_FEED_URL = "https://news.economie.fgov.be/nl/press_releases.atom";
const ECONOMIE_FR_FEED_URL = "https://news.economie.fgov.be/fr/press_releases.atom";
const FSMA_URLS: Record<"nl" | "fr" | "en", string> = {
  nl: "https://www.fsma.be/nl/warnings",
  fr: "https://www.fsma.be/fr/warnings",
  en: "https://www.fsma.be/en/warnings",
};
const GBA_URLS: Record<"nl" | "fr", string> = {
  nl: "https://www.gegevensbeschermingsautoriteit.be/burger/nieuws",
  fr: "https://www.autoriteprotectiondonnees.be/citoyen/actualites",
};
const CCB_URLS: Record<"nl" | "fr", string> = {
  nl: "https://ccb.belgium.be/nl/news.xml",
  fr: "https://ccb.belgium.be/fr/news.xml",
};
const BIPT_URLS: Record<"nl" | "fr", string> = {
  nl: "https://www.bipt.be/gebruikers/zoeken?tgGroup=users&type%5B0%5D=news",
  fr: "https://www.ibpt.be/utilisateurs/recherche?tgGroup=users&type%5B0%5D=news",
};
const FEDERALE_POLITIE_URLS: Record<"nl" | "fr", string> = {
  nl: "https://www.politie.be/5998/nl/nieuws.rss",
  fr: "https://www.politie.be/5998/fr/actualites.rss",
};
const FRAUDEHELPDESK_URL = "https://www.fraudehelpdesk.nl/wp-json/wp/v2/false_email?per_page=12";
const AFM_FEED_URL = "https://www.afm.nl/nl-nl/rss-feed/waarschuwingen-afm";
const POLITIE_FEED_URL = "https://rss.politie.nl/rss/algemeen/nb/alle-nieuwsberichten.xml";
const BEE_SECURE_FR_FEED_URL = "https://www.bee-secure.lu/fr/tag/arnaque/feed/";
const BEE_SECURE_DE_FEED_URL = "https://www.bee-secure.lu/de/tag/betrug/feed/";
const GOVCERT_LU_ANNOUNCEMENTS_URL = "https://govcert.lu/announcements/";
const MAX_ALERTS = 12;
const DEFAULT_MERGED_MAX_ALERTS = 60;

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

function stripFeedBoilerplate(value: string): string {
  return value
    .replace(/\s*The post\b[\s\S]*?\bappeared first on BEE SECURE\s*\.?\s*$/i, "")
    .trim();
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&hellip;|&#8230;/g, "…")
    .replace(/&ndash;|&#8211;/g, "-")
    .replace(/&mdash;|&#8212;/g, "—")
    .replace(/&lsquo;|&#8216;/g, "'")
    .replace(/&rsquo;|&#8217;/g, "'")
    .replace(/&ldquo;|&#8220;/g, '"')
    .replace(/&rdquo;|&#8221;/g, '"')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number.parseInt(code, 10);
      return Number.isFinite(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : _;
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = Number.parseInt(hex, 16);
      return Number.isFinite(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : _;
    })
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function stripInvisibleChars(value: string): string {
  return value.replace(/[\p{gc=Format}\u{E0100}-\u{E01EF}\uFE00-\uFE0F\u034F\u0591-\u05C7]/gu, "");
}

function normalizeText(value: string): string {
  return stripFeedBoilerplate(
    decodeHtmlEntities(stripHtml(stripInvisibleChars(value))).replace(/\s+/g, " ").trim(),
  );
}

function normalizeHtmlText(value: string): string {
  return normalizeText(value);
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
  return parsePublicationDate(pubDate);
}

function createdAtFromIsoDate(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function createdAtFromDmy(value: string): string {
  const match = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!match) return "";
  const [, day, month, year] = match;
  return createdAtFromIsoDate(`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`);
}

const MONTH_MAP_4: Record<string, string> = {
  juin: "06", juil: "07", maar: "03",
};

const MONTH_MAP_3: Record<string, string> = {
  jan: "01", feb: "02", fév: "02", fev: "02", mrt: "03", maa: "03", mar: "03", apr: "04", avr: "04",
  mei: "05", mai: "05", jun: "06", jul: "07", aug: "08", aoû: "08", aou: "08",
  sep: "09", okt: "10", oct: "10", nov: "11", dec: "12", déc: "12",
};

function createdAtFromShortDate(dayStr: string, monthStr: string, yearStr: string): string {
  const normalized = monthStr.toLowerCase().replace(/\./g, "").trim();
  const month = MONTH_MAP_4[normalized.slice(0, 4)] ?? MONTH_MAP_3[normalized.slice(0, 3)];
  if (!month) return "";
  return createdAtFromIsoDate(`${yearStr}-${month}-${dayStr.padStart(2, "0")}`);
}

function inferRisk(title: string, summary: string): AlertItem["risk"] {
  const text = `${title} ${summary}`.toLowerCase();

  if (/(phishing|fraude|frauduleu|valse|vals|scam|oplichting|oplichter|malafide|arnaque|hameçonnage|escroquerie|datalek|fuite de donn|ransomware|cyberaanval|cyberincident)/i.test(text)) {
    return "high_risk";
  }

  if (/(waarschuwing|verdacht|misbruik|gevaar|let op|alerte|attention|inbreuk|violation|belegging)/i.test(text)) {
    return "suspicious";
  }

  return "caution";
}

export function inferCategory(title: string, summary: string, source: string): AlertCategory {
  const text = `${title} ${summary} ${source}`.toLowerCase();
  if (/(datalek|gegevenslek|data breach|fuite de donn|datenleck|inbreuk op persoonsgegevens|gegevensbescherming|cyberincident|rijksregisternummer|\bgba\b|\bapd\b)/i.test(text)) {
    return "data_breach";
  }
  if (/(pakket|pakje|postnl|bpost|\bdhl\b|\bdpd\b|colis|livraison|paket|levering|douane|parcel|delivery)/i.test(text)) {
    return "delivery";
  }
  if (/(bank|\bfsma\b|\bafm\b|belegging|crypto|krediet|\bkbc\b|belfius|\bing\b|argenta|fortis|rabobank|\babn\b|bancontact|card stop|tikkie|payconiq|spuerkeess|luxtrust|placement|crédit|investissement)/i.test(text)) {
    return "banking";
  }
  return "phishing";
}

function feedText(value: unknown): string | null {
  const text = value && typeof value === "object" ? (value as Record<string, unknown>)["#text"] : value;
  return typeof text === "string" ? normalizeText(text) : null;
}

// shortcut: general feeds expose only recent entries; use dedicated fraud feeds when available.
function isFraudAlert(alert: AlertItem): boolean {
  return isConsumerRelevantNews(alert.title, alert.summary);
}

function isGbaRelevant(alert: AlertItem): boolean {
  return isConsumerRelevantNews(alert.title, alert.summary);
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
        category: inferCategory(title, summary, source),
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

export function parseSafeonwebHtml(html: string, limit = 12): AlertItem[] {
  const alerts: AlertItem[] = [];
  const chunks = html.split(/<div\s+class="news-content">/i).slice(1);

  for (const rawChunk of chunks) {
    const chunk = rawChunk.split(/<div\s+class="news-(?:overlay|background)">/i)[0] ?? rawChunk;
    const datetime = chunk.match(/<time\s+datetime="([^"]+)"/i)?.[1] ?? "";
    const titleRaw = chunk.match(/<div\s+class="news-title">[\s\S]*?<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] ?? "";
    const summaryRaw = chunk.match(/<div\s+class="views-field\s+views-field-field-text">[\s\S]*?<span\s+class="field-content">([\s\S]*?)<\/span>/i)?.[1] ?? "";
    const href = chunk.match(/<div\s+class="news-link">[\s\S]*?<a\s+href="([^"]+)"/i)?.[1]?.trim() ?? "";

    const title = normalizeHtmlText(titleRaw);
    if (!title || !href) continue;
    const sourceUrl = href.startsWith("http")
      ? href
      : `https://safeonweb.be${href.startsWith("/") ? "" : "/"}${href}`;
    const summary = normalizeHtmlText(summaryRaw).slice(0, 500) || t("alerts.safeonweb.summary");

    alerts.push({
      id: idFrom("safeonweb", sourceUrl, title, alerts.length),
      title,
      summary,
      tag: "Safeonweb",
      risk: inferRisk(title, summary),
      category: inferCategory(title, summary, "Safeonweb"),
      createdAt: createdAtFrom(datetime || null),
      source: "Safeonweb",
      sourceUrl,
      country: "BE",
    });
    if (alerts.length >= limit) break;
  }

  return alerts;
}

type WpFalseEmail = {
  link?: string;
  date_gmt?: string;
  date?: string;
  title?: { rendered?: string };
  content?: { rendered?: string };
};

function buildFraudehelpdeskSummary(contentHtml: string): string {
  const defaultSummary = t("alerts.fraudehelpdesk.summary");
  if (!contentHtml) return defaultSummary;

  const textWithBreaks = contentHtml.replace(/<br\s*\/?>|<\/p>/gi, "\n");
  const lines = normalizeText(textWithBreaks.replace(/\n+/g, " | "))
    .split("|")
    .map((line) => line.trim())
    .filter(Boolean);

  let sender = "";
  const bodyLines: string[] = [];
  for (const line of lines) {
    const senderMatch = line.match(/^Van\s*:\s*(.+)$/i);
    if (senderMatch && !sender) {
      sender = senderMatch[1].replace(/^["“”'‘’]+|["“”'‘’]+$/g, "").trim();
      continue;
    }
    if (/^(Datum|Verzonden|Aan|Onderwerp)\s*:/i.test(line)) {
      continue;
    }
    bodyLines.push(line);
  }

  const snippet = bodyLines.join(" ").trim();
  const combined = sender
    ? snippet
      ? `Valse e-mail namens ${sender} — ${snippet}`
      : `Valse e-mail namens ${sender}.`
    : snippet || defaultSummary;

  return combined.slice(0, 260);
}

export function parseFraudehelpdeskJson(jsonText: string, limit = 12): AlertItem[] {
  let items: unknown;
  try {
    items = JSON.parse(jsonText);
  } catch {
    return [];
  }
  if (!Array.isArray(items)) return [];

  const alerts: AlertItem[] = [];
  for (const entry of items) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as WpFalseEmail;
    const title = normalizeText(item.title?.rendered ?? "");
    const sourceUrl = typeof item.link === "string" ? item.link.trim() : "";
    if (!title || !sourceUrl) continue;

    const summary = buildFraudehelpdeskSummary(item.content?.rendered ?? "");
    const rawDate = item.date_gmt
      ? (/[zZ]|[+-]\d{2}:?\d{2}$/.test(item.date_gmt) ? item.date_gmt : `${item.date_gmt}Z`)
      : (item.date ?? "");

    alerts.push({
      id: idFrom("fraudehelpdesk", sourceUrl, title, alerts.length),
      title,
      summary,
      tag: "Valse e-mail",
      risk: "high_risk",
      category: inferCategory(title, summary, "Fraudehelpdesk"),
      createdAt: createdAtFrom(rawDate || null),
      source: "Fraudehelpdesk",
      sourceUrl,
      country: "NL",
    });
    if (alerts.length >= limit) break;
  }

  return alerts;
}

export function parseFsmaWarningsHtml(html: string, limit = 12): AlertItem[] {
  const alerts: AlertItem[] = [];
  const rowPattern = /<tr[^>]*>[\s\S]*?views-field-field-ct-date-time[\s\S]*?<div[^>]*>([\s\S]*?)<\/div>[\s\S]*?views-field-title[\s\S]*?<a\s+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/tr>/gi;

  for (const match of html.matchAll(rowPattern)) {
    const rawDate = normalizeHtmlText(match[1]);
    const rawHref = match[2].trim();
    const title = normalizeHtmlText(match[3]);
    if (!title || !rawHref) continue;
    const sourceUrl = rawHref.startsWith("http") ? rawHref : `https://www.fsma.be${rawHref.startsWith("/") ? "" : "/"}${rawHref}`;
    const summary = t("alerts.fsma.summary");

    alerts.push({
      id: idFrom("fsma", sourceUrl, title, alerts.length),
      title,
      summary,
      tag: "FSMA",
      risk: inferRisk(title, summary),
      category: inferCategory(title, summary, "FSMA"),
      createdAt: createdAtFromDmy(rawDate),
      source: "FSMA",
      sourceUrl,
      country: "BE",
    });
    if (alerts.length >= limit) break;
  }

  return alerts;
}

export function parseGbaNewsHtml(html: string, baseOrigin = "https://www.gegevensbeschermingsautoriteit.be", limit = 12): AlertItem[] {
  const alerts: AlertItem[] = [];
  const chunks = html.split(/<div class="media">/i).slice(1);

  for (const rawChunk of chunks) {
    const chunk = rawChunk.split(/<div class="media-footer">|<\/article>|<\/li>/i)[0] ?? rawChunk;
    const dateRaw = chunk.match(/<div class="text text-lg">([\s\S]*?)<\/div>/i)?.[1] ?? "";
    const dateText = normalizeHtmlText(dateRaw);
    const dateMatch = dateText.match(/(\d{1,2})\s+([a-zA-Zéûäöü.]+)\s+(\d{4})/);
    const linkMatch = chunk.match(/<h3 class="media-title[^"]*">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!dateMatch || !linkMatch) continue;
    const rawDesc = chunk.match(/<p class="media-description">([\s\S]*?)<\/p>/i)?.[1] ?? "";
    const [, day, month, year] = dateMatch;
    const rawHref = decodeHtmlEntities(linkMatch[1]).trim();
    const title = normalizeHtmlText(linkMatch[2]);
    const summary = normalizeHtmlText(rawDesc).slice(0, 260);
    if (!title || !rawHref) continue;
    const sourceUrl = rawHref.startsWith("http") ? rawHref : `${baseOrigin}${rawHref.startsWith("/") ? "" : "/"}${rawHref}`;
    const candidate: AlertItem = {
      id: idFrom("gba", sourceUrl, title, alerts.length),
      title,
      summary: summary || title,
      tag: "Datalek",
      risk: inferRisk(title, summary),
      category: "data_breach",
      createdAt: createdAtFromShortDate(day, month, year),
      source: "GBA",
      sourceUrl,
      country: "BE",
    };
    if (isGbaRelevant(candidate)) {
      alerts.push(candidate);
      if (alerts.length >= limit) break;
    }
  }

  return alerts;
}

export function parseBiptNewsHtml(
  html: string,
  baseOrigin = "https://www.bipt.be",
  source = "BIPT",
  limit = 12,
): AlertItem[] {
  const alerts: AlertItem[] = [];
  const chunks = html.split(/<li\s+class="list-group-item"[^>]*>/i).slice(1);

  for (const rawChunk of chunks) {
    const chunk = rawChunk.split(/<\/li>/i)[0] ?? rawChunk;
    const linkMatch = chunk.match(/<a\s+href="([^"]+)"[^>]*>[\s\S]*?<h2[^>]*>([\s\S]*?)<\/h2>[\s\S]*?<\/a>/i);
    if (!linkMatch) continue;
    const rawHref = decodeHtmlEntities(linkMatch[1]).trim();
    const title = normalizeHtmlText(linkMatch[2]);
    const rawDesc = chunk.match(/<div\s+class="desc"[^>]*>([\s\S]*?)<\/div>/i)?.[1] ?? "";
    const summary = normalizeHtmlText(rawDesc).slice(0, 260);
    const timeAttr = chunk.match(/<time\s+datetime="([^"]+)"/i)?.[1] ?? "";
    const timeText = chunk.match(/<time[^>]*>([\s\S]*?)<\/time>/i)?.[1] ?? "";
    const isoDate = timeAttr.match(/(\d{4}-\d{2}-\d{2})/)?.[1];
    const createdAt = (isoDate ? createdAtFromIsoDate(isoDate) : "") || createdAtFromDmy(normalizeHtmlText(timeText));
    if (!title || !rawHref) continue;
    const sourceUrl = rawHref.startsWith("http")
      ? rawHref
      : `${baseOrigin}${rawHref.startsWith("/") ? "" : "/"}${rawHref}`;
    const candidate: AlertItem = {
      id: idFrom("bipt", sourceUrl, title, alerts.length),
      title,
      summary: summary || title,
      tag: source,
      risk: inferRisk(title, summary),
      category: inferCategory(title, summary, source),
      createdAt,
      source,
      sourceUrl,
      country: "BE",
    };
    if (isFraudAlert(candidate)) {
      alerts.push(candidate);
      if (alerts.length >= limit) break;
    }
  }

  return alerts;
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

export class EconomieAlertRepository implements IAlertRepository {
  constructor(
    private readonly fetcher: FetchLike = fetchWithTimeout,
    private readonly rssUrlOverride?: string,
  ) {}

  async getAlerts(_country: CountryCode = "BE", locale: SupportedLocale = getLocale()): Promise<AlertItem[]> {
    const url = this.rssUrlOverride ?? (locale === "fr"
      ? resolveRssUrl("economie-fr", ECONOMIE_FR_FEED_URL)
      : resolveRssUrl("economie", ECONOMIE_NL_FEED_URL));
    const response = await this.fetcher(url, {
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
      },
    });
    if (!response.ok) {
      throw new Error(`FOD Economie feed failed with ${response.status}`);
    }
    const alerts = parseAlertRss(await response.text(), "BE", "FOD Economie", "economie", isFraudAlert);
    if (alerts.length === 0) {
      throw new Error("FOD Economie RSS returned no usable alerts");
    }
    return alerts;
  }
}

export class FsmaAlertRepository implements IAlertRepository {
  constructor(
    private readonly fetcher: FetchLike = fetchWithTimeout,
    private readonly urlOverride?: string,
  ) {}

  async getAlerts(_country: CountryCode = "BE", locale: SupportedLocale = getLocale()): Promise<AlertItem[]> {
    const lang: "nl" | "fr" | "en" = locale === "fr" ? "fr" : locale === "en" ? "en" : "nl";
    const url = this.urlOverride ?? resolveRssUrl(`fsma-${lang}`, FSMA_URLS[lang]);
    const response = await this.fetcher(url, { headers: { Accept: "text/html" } });
    if (!response.ok) {
      throw new Error(`FSMA warnings failed with ${response.status}`);
    }
    const alerts = parseFsmaWarningsHtml(await response.text());
    if (alerts.length === 0) {
      throw new Error("FSMA warnings returned no usable alerts");
    }
    return alerts;
  }
}

export class GbaAlertRepository implements IAlertRepository {
  constructor(
    private readonly fetcher: FetchLike = fetchWithTimeout,
    private readonly urlOverride?: string,
  ) {}

  async getAlerts(_country: CountryCode = "BE", locale: SupportedLocale = getLocale()): Promise<AlertItem[]> {
    const lang: "nl" | "fr" = locale === "fr" ? "fr" : "nl";
    const origin = lang === "fr"
      ? "https://www.autoriteprotectiondonnees.be"
      : "https://www.gegevensbeschermingsautoriteit.be";
    const url = this.urlOverride ?? resolveRssUrl(`gba-${lang}`, GBA_URLS[lang]);
    const response = await this.fetcher(url, { headers: { Accept: "text/html" } });
    if (!response.ok) {
      throw new Error(`GBA news failed with ${response.status}`);
    }
    const alerts = parseGbaNewsHtml(await response.text(), origin);
    if (alerts.length === 0) {
      throw new Error("GBA news returned no usable alerts");
    }
    return alerts;
  }
}

export class CcbAlertRepository implements IAlertRepository {
  constructor(
    private readonly fetcher: FetchLike = fetchWithTimeout,
    private readonly rssUrlOverride?: string,
  ) {}

  async getAlerts(_country: CountryCode = "BE", locale: SupportedLocale = getLocale()): Promise<AlertItem[]> {
    const lang: "nl" | "fr" = locale === "fr" ? "fr" : "nl";
    const url = this.rssUrlOverride ?? resolveRssUrl(`ccb-${lang}`, CCB_URLS[lang]);
    const response = await this.fetcher(url, {
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
      },
    });
    if (!response.ok) {
      throw new Error(`CCB feed failed with ${response.status}`);
    }
    const alerts = parseAlertRss(await response.text(), "BE", "CCB", "ccb", isFraudAlert);
    if (alerts.length === 0) {
      throw new Error("CCB RSS returned no usable alerts");
    }
    return alerts;
  }
}

export class BiptAlertRepository implements IAlertRepository {
  constructor(
    private readonly fetcher: FetchLike = fetchWithTimeout,
    private readonly urlOverride?: string,
  ) {}

  async getAlerts(_country: CountryCode = "BE", locale: SupportedLocale = getLocale()): Promise<AlertItem[]> {
    const lang: "nl" | "fr" = locale === "fr" ? "fr" : "nl";
    const origin = lang === "fr" ? "https://www.ibpt.be" : "https://www.bipt.be";
    const source = lang === "fr" ? "IBPT" : "BIPT";
    const url = this.urlOverride ?? resolveRssUrl(`bipt-${lang}`, BIPT_URLS[lang]);
    const response = await this.fetcher(url, { headers: { Accept: "text/html" } });
    if (!response.ok) {
      throw new Error(`${source} news failed with ${response.status}`);
    }
    const alerts = parseBiptNewsHtml(await response.text(), origin, source);
    if (alerts.length === 0) {
      throw new Error(`${source} news returned no usable alerts`);
    }
    return alerts;
  }
}

export class FederalePolitieAlertRepository implements IAlertRepository {
  constructor(
    private readonly fetcher: FetchLike = fetchWithTimeout,
    private readonly rssUrlOverride?: string,
  ) {}

  async getAlerts(_country: CountryCode = "BE", locale: SupportedLocale = getLocale()): Promise<AlertItem[]> {
    const lang: "nl" | "fr" = locale === "fr" ? "fr" : "nl";
    const source = lang === "fr" ? "Police Fédérale" : "Federale Politie";
    const url = this.rssUrlOverride ?? resolveRssUrl(`politie-be-${lang}`, FEDERALE_POLITIE_URLS[lang]);
    const response = await this.fetcher(url, {
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
      },
    });
    if (!response.ok) {
      throw new Error(`${source} feed failed with ${response.status}`);
    }
    const alerts = parseAlertRss(await response.text(), "BE", source, "politie-be", isFraudAlert);
    if (alerts.length === 0) {
      throw new Error(`${source} RSS returned no usable alerts`);
    }
    return alerts;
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

export class BeeSecureAlertRepository implements IAlertRepository {
  constructor(
    private readonly fetcher: FetchLike = fetchWithTimeout,
    private readonly rssUrlOverride?: string,
  ) {}

  async getAlerts(_country: CountryCode = "LU", locale: SupportedLocale = getLocale()): Promise<AlertItem[]> {
    const url = this.rssUrlOverride ?? (locale === "de"
      ? resolveRssUrl("bee-secure-de", BEE_SECURE_DE_FEED_URL)
      : resolveRssUrl("bee-secure", BEE_SECURE_FR_FEED_URL));
    const response = await this.fetcher(url, {
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
      },
    });
    if (!response.ok) {
      throw new Error(`BEE SECURE feed failed with ${response.status}`);
    }
    const alerts = parseAlertRss(await response.text(), "LU", "BEE SECURE", "bee-secure");
    if (alerts.length === 0) {
      throw new Error("BEE SECURE RSS returned no usable alerts");
    }
    return alerts;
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
    private readonly announcementsUrl = resolveRssUrl("govcert", GOVCERT_LU_ANNOUNCEMENTS_URL),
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
      summary: t("alerts.govcert.summary"),
      tag: teaser.category,
      risk: "high_risk",
      category: inferCategory(teaser.title, "", "GOVCERT.LU"),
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

  async getAlerts(country: CountryCode = "BE", locale?: SupportedLocale): Promise<AlertItem[]> {
    try {
      const alerts = await this.liveRepository.getAlerts(country, locale);
      if (alerts.length === 0) {
        return this.fallbackRepository.getAlerts(country, locale);
      }
      return alerts;
    } catch {
      return this.fallbackRepository.getAlerts(country, locale);
    }
  }
}

export class CountryAlertRepository implements IAlertRepository {
  constructor(
    private readonly liveRepositories: Record<CountryCode, IAlertRepository>,
    private readonly fallbackRepository: IAlertRepository,
  ) {}

  async getAlerts(country: CountryCode = "BE", locale?: SupportedLocale): Promise<AlertItem[]> {
    try {
      const alerts = await this.liveRepositories[country].getAlerts(country, locale);
      if (alerts.length === 0) {
        return this.fallbackRepository.getAlerts(country, locale);
      }
      return alerts;
    } catch {
      return this.fallbackRepository.getAlerts(country, locale);
    }
  }
}

export class SafeonwebAlertRepository implements IAlertRepository {
  constructor(
    private readonly fetcher: FetchLike = fetchWithTimeout,
    private readonly urlOverride?: string,
  ) {}

  async getAlerts(_country: CountryCode = "BE", locale: SupportedLocale = getLocale()): Promise<AlertItem[]> {
    const lang: "nl" | "fr" | "en" = locale === "fr" ? "fr" : locale === "en" ? "en" : "nl";
    const url = this.urlOverride ?? resolveRssUrl(`safeonweb-${lang}`, SAFEONWEB_URLS[lang]);
    const response = await this.fetcher(url, { headers: { Accept: "text/html" } });
    if (!response.ok) {
      throw new Error(`Safeonweb news failed with ${response.status}`);
    }
    const alerts = parseSafeonwebHtml(await response.text());
    if (alerts.length === 0) {
      throw new Error("Safeonweb news returned no usable alerts");
    }
    return alerts;
  }
}

export class FraudehelpdeskAlertRepository implements IAlertRepository {
  constructor(
    private readonly fetcher: FetchLike = fetchWithTimeout,
    private readonly urlOverride?: string,
  ) {}

  async getAlerts(): Promise<AlertItem[]> {
    const url = this.urlOverride ?? resolveRssUrl("fraudehelpdesk", FRAUDEHELPDESK_URL);
    const response = await this.fetcher(url, { headers: { Accept: "application/json" } });
    if (!response.ok) {
      throw new Error(`Fraudehelpdesk feed failed with ${response.status}`);
    }
    const alerts = parseFraudehelpdeskJson(await response.text());
    if (alerts.length === 0) {
      throw new Error("Fraudehelpdesk feed returned no usable alerts");
    }
    return alerts;
  }
}

export class MergedAlertRepository implements IAlertRepository {
  constructor(
    private readonly repositories: IAlertRepository[],
    private readonly maxAlerts = DEFAULT_MERGED_MAX_ALERTS,
  ) {}

  async getAlerts(country: CountryCode, locale?: SupportedLocale): Promise<AlertItem[]> {
    const results = await Promise.allSettled(this.repositories.map((repository) => repository.getAlerts(country, locale)));
    const alerts = results.flatMap((result) => result.status === "fulfilled" ? result.value : []);
    const curated = curateAlertFeed(alerts, this.maxAlerts);
    if (curated.length === 0) throw new Error("No live alerts available");
    return curated;
  }
}

export function createLiveAlertRepository(): IAlertRepository {
  return new CountryAlertRepository({
    BE: new MergedAlertRepository([
      new SafeonwebAlertRepository(),
      new FsmaAlertRepository(),
      new GbaAlertRepository(),
      new BiptAlertRepository(),
      new CcbAlertRepository(),
      new FederalePolitieAlertRepository(),
      new EconomieAlertRepository(),
    ]),
    NL: new MergedAlertRepository([new FraudehelpdeskAlertRepository(), new AfmAlertRepository(), new PolitieAlertRepository()]),
    LU: new MergedAlertRepository([new GovcertLuAlertRepository(), new BeeSecureAlertRepository()]),
  }, new LocalAlertRepository());
}
