import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AlertItem } from "../../domain/scan";
import type { IAlertRepository } from "../interfaces/IAlertRepository";
import { LocalAlertRepository } from "../local/alerts";
import { getSupabaseClient } from "../../lib/supabase";

const CACHE_KEY = "@klikniet/cache/alerts";

function mapRow(row: Record<string, unknown>): AlertItem {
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
  };
}

export class RemoteAlertRepository implements IAlertRepository {
  async getAlerts(): Promise<AlertItem[]> {
    let cached: AlertItem[] | null = null;

    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      if (raw) {
        cached = JSON.parse(raw) as AlertItem[];
      }
    } catch {
      // cache unreadable — proceed without it
    }

    try {
      const { data, error } = await getSupabaseClient()
        .from("alerts")
        .select("id, title, summary, tag, risk, source, created_at")
        .eq("published", true)
        .order("created_at", { ascending: false });

      if (error || !data) {
        throw new Error(error?.message ?? "No data");
      }

      const fresh = data.map(mapRow);
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
      return fresh;
    } catch {
      if (cached) return cached;
      return new LocalAlertRepository().getAlerts();
    }
  }
}
