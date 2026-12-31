import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AlertCategory, AlertItem } from "../../domain/scan";
import type { CountryCode } from "../../domain/country";
import type { SupportedLocale } from "../../i18n/types";
import type { IAlertRepository } from "../interfaces/IAlertRepository";
import { LocalAlertRepository } from "../local/alerts";
import { createLiveAlertRepository } from "../safeonweb-rss";
import { getSupabaseClient } from "../../lib/supabase";

const CACHE_KEY = "@klikniet/cache/alerts";
const VALID_CATEGORIES = new Set<AlertCategory>(["phishing", "data_breach", "banking", "delivery", "outage", "other"]);

type AlertCacheStorage = Pick<typeof AsyncStorage, "getItem" | "setItem">;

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
    createdAt: String(row.created_at),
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
    let cached: AlertItem[] | null = null;

    try {
      const raw = await this.storage.getItem(`${CACHE_KEY}/${country}`);
      if (raw) {
        cached = JSON.parse(raw) as AlertItem[];
      }
    } catch {
      // cache unreadable — proceed without it
    }

    // Always check official feeds; a nonempty editorial table is not a freshness signal.
    const [database, feed] = await Promise.allSettled([
      (async () => {
        const { data, error } = await (this.supabaseClient ?? getSupabaseClient()).from("alerts")
          .select("id, title, summary, tag, risk, source, source_url, category, created_at")
          .eq("country", country).eq("published", true)
          .order("created_at", { ascending: false }).limit(24);
        if (error || !data) throw new Error("Alerts unavailable");
        return data.map((row) => mapRow(row as Record<string, unknown>, country));
      })(),
      this.fallbackRepository.getAlerts(country, locale),
    ]);
    const databaseAlerts = database.status === "fulfilled" ? database.value : [];
    const feedAlerts = feed.status === "fulfilled" ? feed.value : [];
    const liveFeedAlerts = feedAlerts.filter((alert) => !alert.evergreen);
    // public.alerts currently stores NL feeds for BE; avoid mixing NL rows into FR/EN/DE live feeds.
    const includeDbAlerts = country !== "BE" || !locale || locale === "nl" || liveFeedAlerts.length === 0;
    const live = [...liveFeedAlerts, ...(includeDbAlerts ? databaseAlerts : [])];
    if (live.length > 0) {
      const fresh = [...new Map(live.map((alert) => [alert.sourceUrl ?? alert.id, alert])).values()]
        .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)).slice(0, 24);
      try {
        await this.storage.setItem(`${CACHE_KEY}/${country}`, JSON.stringify(fresh));
      } catch {
        // A failed cache write must not hide successfully fetched news.
      }
      return fresh;
    }
    if (Array.isArray(cached) && cached.length > 0) {
      const news = cached.filter((alert) => !alert.evergreen && alert.source !== "KlikNiet redactie");
      if (news.length > 0) return news;
    }
    return feedAlerts.length > 0 ? feedAlerts : new LocalAlertRepository().getAlerts(country);
  }
}
