import {
  createRequestId,
  log,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
  isAuthorizedSyncRequest,
} from "../_shared/hardening.ts";

type AlertLocale = "nl" | "fr" | "en" | "de";

type AlertRow = {
  title: string;
  summary: string;
  tag: string;
  risk: "low" | "caution" | "suspicious" | "high_risk";
  category: "phishing" | "data_breach" | "banking" | "delivery" | "outage" | "other";
  source: string;
  source_url: string;
  country: "BE" | "NL" | "LU";
  locale: AlertLocale;
  created_at: string;
  published: boolean;
};

function stripInvisibleChars(value: string): string {
  return value.replace(/[\p{gc=Format}\u{E0100}-\u{E01EF}\uFE00-\uFE0F\u034F\u0591-\u05C7]/gu, "");
}

function decodeEntities(value: string): string {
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

function cleanText(value: string): string {
  return stripInvisibleChars(decodeEntities(value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")))
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s*The post\b[\s\S]*?\bappeared first on BEE SECURE\s*\.?\s*$/i, "")
    .trim();
}

function inferRisk(title: string, summary: string): AlertRow["risk"] {
  const text = `${title} ${summary}`.toLowerCase();
  if (/(phishing|fraude|frauduleu|valse|vals|scam|oplichting|oplichter|malafide|arnaque|hameçonnage|escroquerie|datalek|fuite de donn|ransomware|cyberaanval|cyberincident)/i.test(text)) {
    return "high_risk";
  }
  if (/(waarschuwing|verdacht|misbruik|gevaar|let op|alerte|attention|inbreuk|violation|belegging)/i.test(text)) {
    return "suspicious";
  }
  return "caution";
}

function inferCategory(title: string, summary: string, source: string): AlertRow["category"] {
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

function isFraudText(title: string, summary: string): boolean {
  return /(phishing|fraud|oplicht|bankhelpdesk|nepagent|nepbank|smishing|vishing|\bscam|malafide|valse webshop|online aankoop|online shop|temu|cyber|datalek|hack|ransomware|identiteitsdiefstal|babbeltruc|whatsapp-?fraude|arnaque|hameçonnage|escroquerie|faux|fahnd|betrug|cyberattaque|fuite de donn)/i.test(`${title} ${summary}`);
}

function isGbaRelevant(title: string, summary: string): boolean {
  return /(datalek|inbreuk|phishing|fraude|fuite|violation|scam|oplicht|waarschuwing|alerte|breach|cyber|hack|kraken|beveiliging|sécurité|rijksregisternummer|persoonsgegevens|données personnelles|sanctie|boete|amende|klacht|plainte|camerabewaking|surveillance)/i.test(`${title} ${summary}`);
}

function parseDmy(raw: string): string | null {
  const m = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return null;
  const d = new Date(`${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function parseIso(raw: string): string | null {
  if (!raw.trim()) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

async function fetchText(url: string, accept: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: accept, "User-Agent": "KlikNiet/1.0 alert sync" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timeout);
  }
}

const SAFEONWEB_DEFAULT_SUMMARY: Record<"nl" | "fr" | "en", string> = {
  nl: "Officiële cyberveiligheidswaarschuwing van Safeonweb (CCB).",
  fr: "Alerte cybersécurité officielle publiée par Safeonweb (CCB).",
  en: "Official cybersecurity alert published by Safeonweb (CCB).",
};

const FSMA_DEFAULT_SUMMARY: Record<"nl" | "fr" | "en", string> = {
  nl: "Officiële waarschuwing van de FSMA over verdachte financiële aanbiedingen of platformen.",
  fr: "Avertissement officiel de la FSMA concernant des offres ou plateformes financières suspectes.",
  en: "Official warning from the FSMA regarding suspicious financial offers or platforms.",
};

function parseRssItems(
  xml: string,
  country: AlertRow["country"],
  source: string,
  locale: AlertLocale,
  filterFraud = false,
): AlertRow[] {
  const rows: AlertRow[] = [];
  const blockPattern = /<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi;
  for (const match of xml.matchAll(blockPattern)) {
    const block = match[2];
    const titleRaw = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
    const descRaw = block.match(/<(?:description|summary)[^>]*>([\s\S]*?)<\/(?:description|summary)>/i)?.[1] ?? "";
    const linkText = block.match(/<link>([\s\S]*?)<\/link>/i)?.[1]?.trim();
    const linkAlt = block.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/i)?.[1] ??
      block.match(/<link[^>]*href="([^"]+)"/i)?.[1];
    const dateRaw = block.match(/<(?:pubDate|published|updated)[^>]*>([\s\S]*?)<\/(?:pubDate|published|updated)>/i)?.[1] ?? "";
    const title = cleanText(titleRaw);
    const summary = cleanText(descRaw);
    const rawLink = (linkText || linkAlt || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
    const sourceUrl = decodeEntities(rawLink).trim();
    const createdAt = parseIso(cleanText(dateRaw));
    if (!title || !summary || !createdAt || !sourceUrl.startsWith("https://")) continue;
    if (filterFraud && !isFraudText(title, summary)) continue;
    rows.push({
      title,
      summary: summary.slice(0, 500),
      tag: source,
      risk: inferRisk(title, summary),
      category: inferCategory(title, summary, source),
      source,
      source_url: sourceUrl,
      country,
      locale,
      created_at: createdAt,
      published: true,
    });
    if (rows.length >= 12) break;
  }
  return rows;
}

function parseSafeonweb(html: string, locale: "nl" | "fr" | "en"): AlertRow[] {
  const rows: AlertRow[] = [];
  const chunks = html.split(/<div\s+class="news-content">/i).slice(1);
  for (const rawChunk of chunks) {
    const chunk = rawChunk.split(/<div\s+class="news-(?:overlay|background)">/i)[0] ?? rawChunk;
    const datetime = chunk.match(/<time\s+datetime="([^"]+)"/i)?.[1] ?? "";
    const titleRaw = chunk.match(/<div\s+class="news-title">[\s\S]*?<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] ?? "";
    const summaryRaw = chunk.match(/<div\s+class="views-field\s+views-field-field-text">[\s\S]*?<span\s+class="field-content">([\s\S]*?)<\/span>/i)?.[1] ?? "";
    const href = chunk.match(/<div\s+class="news-link">[\s\S]*?<a\s+href="([^"]+)"/i)?.[1]?.trim() ?? "";

    const title = cleanText(titleRaw);
    if (!title || !href) continue;
    const sourceUrl = href.startsWith("http")
      ? href
      : `https://safeonweb.be${href.startsWith("/") ? "" : "/"}${href}`;
    if (!sourceUrl.startsWith("https://")) continue;
    const summary = cleanText(summaryRaw).slice(0, 500) || SAFEONWEB_DEFAULT_SUMMARY[locale];
    const createdAt = parseIso(datetime);
    if (!createdAt) continue;

    rows.push({
      title,
      summary,
      tag: "Safeonweb",
      risk: inferRisk(title, summary),
      category: inferCategory(title, summary, "Safeonweb"),
      source: "Safeonweb",
      source_url: sourceUrl,
      country: "BE",
      locale,
      created_at: createdAt,
      published: true,
    });
    if (rows.length >= 12) break;
  }
  return rows;
}

type WpFalseEmail = {
  link?: string;
  date_gmt?: string;
  date?: string;
  title?: { rendered?: string };
  content?: { rendered?: string };
};

function buildFraudehelpdeskSummary(contentHtml: string): string {
  const defaultSummary = "Gemelde valse e-mail via de Nederlandse Fraudehelpdesk.";
  if (!contentHtml) return defaultSummary;

  const textWithBreaks = contentHtml.replace(/<br\s*\/?>|<\/p>/gi, "\n");
  const lines = cleanText(textWithBreaks.replace(/\n+/g, " | "))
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

function parseFraudehelpdesk(jsonText: string): AlertRow[] {
  let items: unknown;
  try {
    items = JSON.parse(jsonText);
  } catch {
    return [];
  }
  if (!Array.isArray(items)) return [];

  const rows: AlertRow[] = [];
  for (const entry of items) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as WpFalseEmail;
    const title = cleanText(item.title?.rendered ?? "");
    const sourceUrl = typeof item.link === "string" ? item.link.trim() : "";
    if (!title || !sourceUrl.startsWith("https://")) continue;

    const summary = buildFraudehelpdeskSummary(item.content?.rendered ?? "");
    const rawDate = item.date_gmt
      ? (/[zZ]|[+-]\d{2}:?\d{2}$/.test(item.date_gmt) ? item.date_gmt : `${item.date_gmt}Z`)
      : (item.date ?? "");
    const createdAt = parseIso(rawDate);
    if (!createdAt) continue;

    rows.push({
      title,
      summary,
      tag: "Valse e-mail",
      risk: "high_risk",
      category: inferCategory(title, summary, "Fraudehelpdesk"),
      source: "Fraudehelpdesk",
      source_url: sourceUrl,
      country: "NL",
      locale: "nl",
      created_at: createdAt,
      published: true,
    });
    if (rows.length >= 12) break;
  }
  return rows;
}

function parseFsma(html: string, locale: "nl" | "fr" | "en"): AlertRow[] {
  const rows: AlertRow[] = [];
  const chunks = html.split(/<tr(?:\s|>)/i).slice(1);
  for (const rawChunk of chunks) {
    const chunk = rawChunk.split(/<\/tr>/i)[0] ?? rawChunk;
    const dateMatch = chunk.match(/views-field-field-ct-date-time[\s\S]*?<div[^>]*>([\s\S]*?)<\/div>/i);
    const linkMatch = chunk.match(/views-field-title[\s\S]*?<a\s+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!dateMatch || !linkMatch) continue;
    const title = cleanText(linkMatch[2]);
    const href = decodeEntities(linkMatch[1]).trim();
    const createdAt = parseDmy(cleanText(dateMatch[1]));
    if (!title || !href || !createdAt) continue;
    const sourceUrl = href.startsWith("http") ? href : `https://www.fsma.be${href.startsWith("/") ? "" : "/"}${href}`;
    const summary = FSMA_DEFAULT_SUMMARY[locale];
    rows.push({
      title,
      summary,
      tag: "FSMA",
      risk: inferRisk(title, summary),
      category: inferCategory(title, summary, "FSMA"),
      source: "FSMA",
      source_url: sourceUrl,
      country: "BE",
      locale,
      created_at: createdAt,
      published: true,
    });
    if (rows.length >= 12) break;
  }
  return rows;
}

const MONTH_MAP_4: Record<string, string> = {
  juin: "06", juil: "07", maar: "03",
};

const MONTH_MAP_3: Record<string, string> = {
  jan: "01", feb: "02", fev: "02", fév: "02", mrt: "03", maa: "03", mar: "03",
  apr: "04", avr: "04", mei: "05", mai: "05", jun: "06", jul: "07",
  aug: "08", aou: "08", aoû: "08", sep: "09", okt: "10", oct: "10",
  nov: "11", dec: "12", déc: "12",
};

function parseMonthNumber(rawMonth: string): string | null {
  const normalized = rawMonth.toLowerCase().replace(/\./g, "").trim();
  const key4 = normalized.slice(0, 4);
  if (MONTH_MAP_4[key4]) return MONTH_MAP_4[key4];
  const key3 = normalized.slice(0, 3);
  return MONTH_MAP_3[key3] ?? null;
}

function parseGba(
  html: string,
  locale: "nl" | "fr",
  baseOrigin: string,
): AlertRow[] {
  const rows: AlertRow[] = [];
  const chunks = html.split(/<div class="media">/i).slice(1);
  for (const rawChunk of chunks) {
    const chunk = rawChunk.split(/<div class="media-footer">|<\/article>|<\/li>/i)[0] ?? rawChunk;
    const dateRaw = chunk.match(/<div class="text text-lg">([\s\S]*?)<\/div>/i)?.[1] ?? "";
    const dateText = cleanText(dateRaw);
    const dateMatch = dateText.match(/(\d{1,2})\s+([a-zA-Zéûäöü.]+)\s+(\d{4})/);
    const linkMatch = chunk.match(/<h3 class="media-title[^"]*">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!dateMatch || !linkMatch) continue;
    const descRaw = chunk.match(/<p class="media-description">([\s\S]*?)<\/p>/i)?.[1] ?? "";
    const title = cleanText(linkMatch[2]);
    const summary = cleanText(descRaw).slice(0, 300);
    const href = decodeEntities(linkMatch[1]).trim();
    if (!title || !href) continue;
    if (!isGbaRelevant(title, summary)) continue;
    const month = parseMonthNumber(dateMatch[2]);
    if (!month) continue;
    const createdAt = parseIso(`${dateMatch[3]}-${month}-${dateMatch[1].padStart(2, "0")}T00:00:00.000Z`);
    if (!createdAt) continue;
    const sourceUrl = href.startsWith("http") ? href : `${baseOrigin}${href.startsWith("/") ? "" : "/"}${href}`;
    rows.push({
      title,
      summary: summary || title,
      tag: "Datalek",
      risk: inferRisk(title, summary),
      category: "data_breach",
      source: "GBA",
      source_url: sourceUrl,
      country: "BE",
      locale,
      created_at: createdAt,
      published: true,
    });
    if (rows.length >= 10) break;
  }
  return rows;
}

function parseGovcert(html: string): AlertRow[] {
  const rows: AlertRow[] = [];
  const chunks = html.split(/<a\s+class="teaser/i).slice(1);
  for (const rawChunk of chunks) {
    const chunk = rawChunk.split(/<\/a>/i)[0] ?? rawChunk;
    const href = chunk.match(/href=(?:"([^"]+)"|([^\s>]+))/i);
    const category = chunk.match(/data-category="([^"]+)"/i)?.[1] ?? "";
    const dateRaw = chunk.match(/<span class=teaser__meta-date>([^<]+)<\/span>/i)?.[1] ?? "";
    const titleRaw = chunk.match(/<h3 class=teaser__headline>([^<]+)<\/h3>/i)?.[1] ?? "";
    const sourceUrl = decodeEntities(href?.[1] ?? href?.[2] ?? "").trim();
    const title = cleanText(titleRaw);
    const date = cleanText(dateRaw);
    const createdAt = parseIso(`${date}T00:00:00.000Z`);
    if (!sourceUrl.startsWith("https://") || !title || !date || !createdAt) continue;
    rows.push({
      title,
      summary: "Official phishing warning published by GOVCERT.LU.",
      tag: cleanText(category) || "Phishing threat",
      risk: "high_risk",
      category: inferCategory(title, "", "GOVCERT.LU"),
      source: "GOVCERT.LU",
      source_url: sourceUrl,
      country: "LU",
      locale: "en",
      created_at: createdAt,
      published: true,
    });
    if (rows.length >= 12) break;
  }
  return rows;
}

Deno.serve(async (req) => {
  const requestId = createRequestId();

  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
      },
    });
  }

  if (req.method !== "POST") {
    return errorResponse("method_not_allowed", 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const cronSecret = Deno.env.get("CRON_SECRET");
  if (!supabaseUrl || !serviceRoleKey) {
    return errorResponse("server_misconfigured", 500);
  }

  if (!isAuthorizedSyncRequest(req, serviceRoleKey, cronSecret)) {
    log("warn", "sync-alerts unauthorized request blocked", { requestId });
    return errorResponse("unauthorized", 401);
  }

  const rate = checkClientRateLimit(req, "sync-alerts", 2, 2, 600_000);
  if (!rate.allowed) {
    return errorResponse("rate_limited", 429, `Retry after ${rate.retryAfterSec}s`);
  }

  const jobs = await Promise.allSettled([
    // BE
    fetchText("https://safeonweb.be/nl/actueel", "text/html").then((html) => parseSafeonweb(html, "nl")),
    fetchText("https://safeonweb.be/fr/actualites", "text/html").then((html) => parseSafeonweb(html, "fr")),
    fetchText("https://safeonweb.be/en/news", "text/html").then((html) => parseSafeonweb(html, "en")),
    fetchText("https://www.fsma.be/nl/warnings", "text/html").then((html) => parseFsma(html, "nl")),
    fetchText("https://www.fsma.be/fr/warnings", "text/html").then((html) => parseFsma(html, "fr")),
    fetchText("https://www.fsma.be/en/warnings", "text/html").then((html) => parseFsma(html, "en")),
    fetchText("https://news.economie.fgov.be/nl/press_releases.atom", "application/atom+xml").then((xml) => parseRssItems(xml, "BE", "FOD Economie", "nl", true)),
    fetchText("https://news.economie.fgov.be/fr/press_releases.atom", "application/atom+xml").then((xml) => parseRssItems(xml, "BE", "FOD Economie", "fr", true)),
    fetchText("https://www.gegevensbeschermingsautoriteit.be/burger/nieuws", "text/html").then((html) => parseGba(html, "nl", "https://www.gegevensbeschermingsautoriteit.be")),
    fetchText("https://www.autoriteprotectiondonnees.be/citoyen/actualites", "text/html").then((html) => parseGba(html, "fr", "https://www.autoriteprotectiondonnees.be")),
    // NL
    fetchText("https://www.fraudehelpdesk.nl/wp-json/wp/v2/false_email?per_page=12", "application/json").then(parseFraudehelpdesk),
    fetchText("https://www.afm.nl/nl-nl/rss-feed/waarschuwingen-afm", "application/rss+xml").then((xml) => parseRssItems(xml, "NL", "AFM", "nl", false)),
    fetchText("https://rss.politie.nl/rss/algemeen/nb/alle-nieuwsberichten.xml", "application/rss+xml").then((xml) => parseRssItems(xml, "NL", "Politie", "nl", true)),
    // LU
    fetchText("https://govcert.lu/announcements/", "text/html").then(parseGovcert),
    fetchText("https://www.bee-secure.lu/fr/tag/arnaque/feed/", "application/rss+xml").then((xml) => parseRssItems(xml, "LU", "BEE SECURE", "fr", false)),
    fetchText("https://www.bee-secure.lu/de/tag/betrug/feed/", "application/rss+xml").then((xml) => parseRssItems(xml, "LU", "BEE SECURE", "de", false)),
  ]);

  const collected = jobs.flatMap((j) => (j.status === "fulfilled" ? j.value : []));
  const deduped = [...new Map(collected.map((row) => [row.source_url, row])).values()];

  if (deduped.length === 0) {
    log("warn", "sync-alerts collected zero items", { requestId });
    return jsonResponse({ ok: false, synced: 0 }, 502);
  }

  const upsertRes = await fetch(
    `${supabaseUrl}/rest/v1/alerts?on_conflict=source_url`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        Prefer: "resolution=ignore-duplicates,return=minimal",
      },
      body: JSON.stringify(deduped),
    },
  );

  if (!upsertRes.ok) {
    const errText = await upsertRes.text().catch(() => "");
    log("error", "sync-alerts upsert failed", { requestId, status: upsertRes.status, detail: errText.slice(0, 200) });
    return errorResponse("upsert_failed", 502);
  }

  const counts = { BE: 0, NL: 0, LU: 0 };
  const bySource: Record<string, number> = {};
  for (const row of deduped) {
    counts[row.country]++;
    const key = `${row.country}:${row.source}:${row.locale}`;
    bySource[key] = (bySource[key] ?? 0) + 1;
  }
  log("info", "sync-alerts complete", { requestId, total: deduped.length, counts, bySource });
  return jsonResponse({ ok: true, synced: deduped.length, counts, bySource }, 200);
});
