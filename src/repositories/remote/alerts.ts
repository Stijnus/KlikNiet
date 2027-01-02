import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AlertCategory, AlertItem } from "../../domain/scan";
import type { CountryCode } from "../../domain/country";
import { getLocale } from "../../i18n/index";
import type { SupportedLocale } from "../../i18n/types";
import type { IAlertRepository } from "../interfaces/IAlertRepository";
import { LocalAlertRepository } from "../local/alerts";
import { createLiveAlertRepository } from "../safeonweb-rss";
import { curateAlertFeed } from "../alert-curation";
import { getSupabaseClient } from "../../lib/supabase";

const CACHE_KEY = "@klikniet/cache/alerts";
const MAX_MERGED_ALERTS = 60;
const DATABASE_ALERT_LIMIT = 100;
const VALID_CATEGORIES = new Set<AlertCategory>(["phishing", "data_breach", "banking", "delivery", "outage", "other"]);

type AlertCacheStorage = Pick<typeof AsyncStorage, "getItem" | "setItem">;

function allowedDbLocales(country: CountryCode, locale: SupportedLocale): string[] | null {
  if (country === "BE") {
    if (locale === "fr") return ["fr"];
    if (locale === "en") return ["en"];
    return ["nl"];
  }
  if (country === "NL") {
    return null;
  }
  // LU
  if (locale === "de") return ["de", "en"];
  return ["fr", "en"];
}

let alertChannelSeq = 0;

function mapRow(row: Record<string, unknown>, country: CountryCode): AlertItem {
  const rawCategory = row.category;
  const category: AlertCategory | undefined =
    typeof rawCategory === "string" && VALID_CATEGORIES.has(rawCategory as AlertCategory)
      ? (rawCategory as AlertCategory)
      : undefined;

  return {
    id: String(row.id),
    title: String(row.title),
    summary: String(row.summary),
    tag: String(row.tag ?? "Phishing"),
    risk: (["low", "caution", "suspicious", "high_risk"] as const).includes(row.risk as AlertItem["risk"])
      ? (row.risk as AlertItem["risk"])
      : "caution",
    createdAt: typeof row.created_at === "string" && row.created_at ? row.created_at : new Date(0).toISOString(),
    source: String(row.source ?? "KlikNiet"),
    country,
    sourceUrl: typeof row.source_url === "string" ? row.source_url : undefined,
    category,
  };
}

export class RemoteAlertRepository implements IAlertRepository {
  constructor(
    private readonly supabaseClient: ReturnType<typeof getSupabaseClient> | null = null,
    private readonly fallbackRepository: IAlertRepository = createLiveAlertRepository(),
    private readonly storage: AlertCacheStorage = AsyncStorage,
  ) {}

  async getAlerts(country: CountryCode = "BE", locale?: SupportedLocale): Promise<AlertItem[]> {
    const effectiveLocale: SupportedLocale = locale ?? getLocale();
    const cacheKey = `${CACHE_KEY}/${country}/${effectiveLocale}`;
    let cached: AlertItem[] | null = null;

    try {
      const raw = await this.storage.getItem(cacheKey);
      if (raw) {
        cached = JSON.parse(raw) as AlertItem[];
      }
    } catch {
      // cache unreadable — proceed without it
    }

    const allowed = allowedDbLocales(country, effectiveLocale);

    // Always check official feeds; a nonempty editorial table is not a freshness signal.
    const [database, feed] = await Promise.allSettled([
      (async () => {
        let query = (this.supabaseClient ?? getSupabaseClient()).from("alerts")
          .select("id, title, summary, tag, risk, source, source_url, category, locale, created_at")
          .eq("country", country).eq("published", true);
        if (allowed && typeof (query as unknown as { in?: unknown }).in === "function") {
          query = (query as unknown as { in: (col: string, vals: string[]) => typeof query }).in("locale", allowed);
        }
        const { data, error } = await query.order("created_at", { ascending: false }).limit(DATABASE_ALERT_LIMIT);
        if (error || !data) throw new Error("Alerts unavailable");
        return (data as Record<string, unknown>[])
          .filter((row) => {
            const rowLocale = typeof row.locale === "string" ? row.locale : null;
            return !allowed || !rowLocale || allowed.includes(rowLocale);
          })
          .map((row) => mapRow(row, country));
      })(),
      this.fallbackRepository.getAlerts(country, effectiveLocale),
    ]);
    const databaseAlerts = database.status === "fulfilled" ? database.value : [];
    const feedAlerts = feed.status === "fulfilled" ? feed.value : [];
    const liveFeedAlerts = feedAlerts.filter((alert) => !alert.evergreen);
    // Put live feed entries last so they win same-day ties against database
    // copies of the same story; curation handles recency and duplicates.
    const live = [...databaseAlerts, ...liveFeedAlerts];
    const fresh = curateAlertFeed(live, MAX_MERGED_ALERTS);
    if (fresh.length > 0) {
      try {
        await this.storage.setItem(cacheKey, JSON.stringify(fresh));
      } catch {
        // A failed cache write must not hide successfully fetched news.
      }
      return fresh;
    }
    if (Array.isArray(cached) && cached.length > 0) {
      const news = curateAlertFeed(
        cached.filter((alert) => !alert.evergreen && alert.source !== "KlikNiet redactie"),
        MAX_MERGED_ALERTS,
      );
      if (news.length > 0) return news;
    }
    const curatedFeed = curateAlertFeed(feedAlerts, MAX_MERGED_ALERTS);
    return curatedFeed.length > 0 ? curatedFeed : new LocalAlertRepository().getAlerts(country);
  }
}

export function subscribeToAlerts(country: CountryCode, onChange: () => void): () => void {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return () => {};
  }

  let client: ReturnType<typeof getSupabaseClient>;
  try {
    client = getSupabaseClient();
  } catch {
    return () => {};
  }

  if (typeof client.channel !== "function") {
    return () => {};
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  const channelName = `alerts-${country}-${++alertChannelSeq}`;
  const channel = client
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "alerts",
        filter: `country=eq.${country}`,
      },
      () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          timer = null;
          onChange();
        }, 500);
      },
    )
    .subscribe();

  return () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    void client.removeChannel(channel);
  };
}
