import {
  createRequestId,
  log,
  jsonResponse,
  errorResponse,
  checkClientRateLimit,
  isAuthorizedSyncRequest,
} from "../_shared/hardening.ts";

type AlertRow = {
  title: string;
  summary: string;
  tag: string;
  risk: "low" | "caution" | "suspicious" | "high_risk";
  category: "phishing" | "data_breach" | "banking" | "delivery" | "outage" | "other";
  source: string;
  source_url: string;
  country: "BE" | "NL" | "LU";
  created_at: string;
  published: boolean;
};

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
  return decodeEntities(value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1"))
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s*The post\b[\s\S]*?\bappeared first on BEE SECURE\s*\.?\s*$/i, "")
    .trim();
}

function inferRisk(title: string, summary: string): AlertRow["risk"] {
  const text = `${title} ${summary}`.toLowerCase();
  if (/(phishing|fraude|frauduleu|valse|vals|scam|oplichting|malafide|arnaque|hameçonnage|escroquerie|datalek|fuite de donn)/i.test(text)) {
    return "high_risk";
  }
  if (/(waarschuwing|verdacht|misbruik|gevaar|let op|alerte|attention|inbreuk|violation|belegging)/i.test(text)) {
    return "suspicious";
  }
  return "caution";
}

function inferCategory(title: string, summary: string, source: string): AlertRow["category"] {
  const text = `${title} ${summary} ${source}`.toLowerCase();
  if (/(datalek|gegevenslek|data breach|fuite de donn|datenleck|inbreuk op persoonsgegevens|gegevensbescherming|\bgba\b|\bapd\b)/i.test(text)) {
    return "data_breach";
  }
  if (/(pakket|pakje|postnl|bpost|\bdhl\b|\bdpd\b|colis|livraison|paket|levering|douane)/i.test(text)) {
    return "delivery";
  }
  if (/(bank|\bfsma\b|\bafm\b|belegging|crypto|krediet|\bkbc\b|belfius|\bing\b|argenta|fortis|rabobank|\babn\b|bancontact|card stop|tikkie|payconiq|spuerkeess|luxtrust|placement|crédit|investissement)/i.test(text)) {
    return "banking";
  }
  return "phishing";
}

function isFraudText(title: string, summary: string): boolean {
  return /(phishing|fraud|oplicht|bankhelpdesk|nepagent|nepbank|smishing|vishing|\bscam|malafide|valse webshops|arnaque|hameçonnage|escroquerie|faux|betrug)/i.test(`${title} ${summary}`);
}

function parseDmy(raw: string): string {
  const m = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return new Date().toISOString();
  const d = new Date(`${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function parseIso(raw: string): string {
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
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

function parseRssItems(xml: string, country: AlertRow["country"], source: string, filterFraud = false): AlertRow[] {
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
    const sourceUrl = (linkText || linkAlt || "").trim();
    if (!title || !summary || !sourceUrl.startsWith("https://")) continue;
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
      created_at: parseIso(cleanText(dateRaw)),
      published: true,
    });
    if (rows.length >= 12) break;
  }
  return rows;
}

function parseFsma(html: string): AlertRow[] {
  const rows: AlertRow[] = [];
  const pattern = /<tr[^>]*>[\s\S]*?views-field-field-ct-date-time[\s\S]*?<div[^>]*>([\s\S]*?)<\/div>[\s\S]*?views-field-title[\s\S]*?<a\s+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/tr>/gi;
  for (const m of html.matchAll(pattern)) {
    const title = cleanText(m[3]);
    const href = m[2].trim();
    if (!title || !href) continue;
    const sourceUrl = href.startsWith("http") ? href : `https://www.fsma.be${href.startsWith("/") ? "" : "/"}${href}`;
    const summary = "Officiële waarschuwing van de FSMA over verdachte financiële aanbiedingen of platformen.";
    rows.push({
      title,
      summary,
      tag: "FSMA",
      risk: inferRisk(title, summary),
      category: inferCategory(title, summary, "FSMA"),
      source: "FSMA",
      source_url: sourceUrl,
      country: "BE",
      created_at: parseDmy(cleanText(m[1])),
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

function parseGba(html: string): AlertRow[] {
  const rows: AlertRow[] = [];
  const pattern = /<div class="media">[\s\S]*?<div class="text text-lg">\s*(\d{1,2})\s+([a-zA-Zéûäöü.]+)\s*<br\s*\/?>\s*(\d{4})\s*<\/div>[\s\S]*?<h3 class="media-title[^"]*">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<p class="media-description">([\s\S]*?)<\/div>\s*<\/div>/gi;
  for (const m of html.matchAll(pattern)) {
    const title = cleanText(m[5]);
    const summary = cleanText(m[6]).slice(0, 300);
    const href = m[4].trim();
    if (!title || !href) continue;
    if (!/(datalek|inbreuk|phishing|fraude|fuite|violation|scam|oplicht|waarschuwing|alerte|breach|cyber|hack|beveiliging)/i.test(`${title} ${summary}`)) continue;
    const month = parseMonthNumber(m[2]);
    if (!month) continue;
    const sourceUrl = href.startsWith("http") ? href : `https://www.gegevensbeschermingsautoriteit.be${href.startsWith("/") ? "" : "/"}${href}`;
    rows.push({
      title,
      summary: summary || title,
      tag: "Datalek",
      risk: inferRisk(title, summary),
      category: "data_breach",
      source: "GBA",
      source_url: sourceUrl,
      country: "BE",
      created_at: parseIso(`${m[3]}-${month}-${m[1].padStart(2, "0")}T00:00:00.000Z`),
      published: true,
    });
    if (rows.length >= 10) break;
  }
  return rows;
}

function parseGovcert(html: string): AlertRow[] {
  const rows: AlertRow[] = [];
  const pattern = /<a\s+class="teaser[^"]*"\s+href=(?:"([^"]+)"|([^\s>]+))\s+data-category="([^"]+)"[\s\S]*?<span class=teaser__meta-date>([^<]+)<\/span>[\s\S]*?<h3 class=teaser__headline>([^<]+)<\/h3>/g;
  for (const m of html.matchAll(pattern)) {
    const sourceUrl = (m[1] ?? m[2] ?? "").trim();
    const title = cleanText(m[5]);
    const date = cleanText(m[4]);
    if (!sourceUrl.startsWith("https://") || !title || !date) continue;
    rows.push({
      title,
      summary: "Official phishing warning published by GOVCERT.LU.",
      tag: cleanText(m[3]) || "Phishing threat",
      risk: "high_risk",
      category: inferCategory(title, "", "GOVCERT.LU"),
      source: "GOVCERT.LU",
      source_url: sourceUrl,
      country: "LU",
      created_at: parseIso(`${date}T00:00:00.000Z`),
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
    fetchText("https://www.fsma.be/nl/warnings", "text/html").then(parseFsma),
    fetchText("https://news.economie.fgov.be/nl/press_releases.atom", "application/atom+xml").then((xml) => parseRssItems(xml, "BE", "FOD Economie", true)),
    fetchText("https://www.gegevensbeschermingsautoriteit.be/burger/nieuws", "text/html").then(parseGba),
    fetchText("https://www.afm.nl/nl-nl/rss-feed/waarschuwingen-afm", "application/rss+xml").then((xml) => parseRssItems(xml, "NL", "AFM", false)),
    fetchText("https://rss.politie.nl/rss/algemeen/nb/alle-nieuwsberichten.xml", "application/rss+xml").then((xml) => parseRssItems(xml, "NL", "Politie", true)),
    fetchText("https://govcert.lu/announcements/", "text/html").then(parseGovcert),
    fetchText("https://www.bee-secure.lu/fr/tag/arnaque/feed/", "application/rss+xml").then((xml) => parseRssItems(xml, "LU", "BEE SECURE", false)),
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
        Prefer: "resolution=merge-duplicates,return=minimal",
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
  for (const row of deduped) counts[row.country]++;
  log("info", "sync-alerts complete", { requestId, total: deduped.length, counts });
  return jsonResponse({ ok: true, synced: deduped.length, counts }, 200);
});
