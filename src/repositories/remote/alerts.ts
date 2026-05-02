import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AlertItem } from "../../domain/scan";
import type { CountryCode } from "../../domain/country";
import type { IAlertRepository } from "../interfaces/IAlertRepository";
import { LocalAlertRepository } from "../local/alerts";
import {
  CountryAlertRepository,
  FraudehelpdeskAlertRepository,
  GovcertLuAlertRepository,
  SafeonwebAlertRepository,
} from "../safeonweb-rss";
import { getSupabaseClient } from "../../lib/supabase";

const CACHE_KEY = "@klikniet/cache/alerts";

type AlertCacheStorage = Pick<typeof AsyncStorage, "getItem" | "setItem">;

function createLiveCountryFallbackRepository(): IAlertRepository {
  const localFallback = new LocalAlertRepository();
  return new CountryAlertRepository(
    {
      BE: new SafeonwebAlertRepository(),
      NL: new FraudehelpdeskAlertRepository(),
      LU: new GovcertLuAlertRepository(),
    },
    localFallback,
  );
}

function mapRow(row: Record<string, unknown>, country: CountryCode): AlertItem {
  return {
    id: String(row.id),
    title: String(row.title),
    summary: String(row.summary),
    tag: String(row.tag),
    risk: (["low", "caution", "suspicious", "high_risk"] as const).includes(row.risk as AlertItem["risk"])
      ? (row.risk as AlertItem["risk"])
      : "caution",
    createdAt: String(row.created_at),
    source: String(row.source),
    country,
    sourceUrl: typeof row.source_url === "string" ? row.source_url : undefined,
  };
}

export class RemoteAlertRepository implements IAlertRepository {
  constructor(
    private readonly supabaseClient: ReturnType<typeof getSupabaseClient> | null = null,
    private readonly fallbackRepository: IAlertRepository = createLiveCountryFallbackRepository(),
    private readonly storage: AlertCacheStorage = AsyncStorage,
  ) {}

  async getAlerts(country: CountryCode = "BE"): Promise<AlertItem[]> {
    let cached: AlertItem[] | null = null;

    try {
      const raw = await this.storage.getItem(`${CACHE_KEY}/${country}`);
      if (raw) {
        cached = JSON.parse(raw) as AlertItem[];
      }
    } catch {
      // cache unreadable — proceed without it
    }

    try {
      const alertsTable = (this.supabaseClient ?? getSupabaseClient()).from("alerts") as any;
      const { data, error } = await alertsTable
        .select("id, title, summary, tag, risk, source, source_url, created_at")
        .eq("country", country)
        .eq("published", true)
        .order("created_at", { ascending: false });

      if (error || !data) {
        throw new Error(error?.message ?? "No data");
      }

      const fresh = (data as Record<string, unknown>[]).map((row) => mapRow(row, country));
      if (fresh.length === 0) {
        return this.fallbackRepository.getAlerts(country);
      }
      await this.storage.setItem(`${CACHE_KEY}/${country}`, JSON.stringify(fresh));
      return fresh;
    } catch {
      try {
        const fallback = await this.fallbackRepository.getAlerts(country);
        if (fallback.length > 0) return fallback;
      } catch {
        // fall through to cache if the live fallback is unavailable too
      }

      if (cached && cached.length > 0) return cached;
      return this.fallbackRepository.getAlerts(country);
    }
  }
}
