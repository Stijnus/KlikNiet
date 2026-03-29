import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AppConfig } from "../../domain/config";
import { defaultConfig } from "../../domain/config";
import type { IConfigRepository } from "../interfaces/IConfigRepository";
import type { EmergencyAction } from "../../domain/scan";
import { supabase } from "../../lib/supabase";

const CACHE_KEY = "@klikniet/cache/config";

function assembleConfig(rows: Array<{ key: string; value: unknown }>): AppConfig {
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    schemaVersion:
      typeof map["schema_version"] === "number"
        ? map["schema_version"]
        : defaultConfig.schemaVersion,
    trustedDomains:
      Array.isArray(map["trusted_domains"])
        ? (map["trusted_domains"] as string[])
        : defaultConfig.trustedDomains,
    emergencyContacts:
      Array.isArray(map["emergency_contacts"])
        ? (map["emergency_contacts"] as EmergencyAction[])
        : defaultConfig.emergencyContacts,
  };
}

export class RemoteConfigRepository implements IConfigRepository {
  async getConfig(): Promise<AppConfig> {
    let cached: AppConfig | null = null;

    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      if (raw) {
        cached = JSON.parse(raw) as AppConfig;
      }
    } catch {
      // cache unreadable — proceed without it
    }

    try {
      const { data, error } = await supabase
        .from("config")
        .select("key, value");

      if (error || !data) {
        throw new Error(error?.message ?? "No data");
      }

      const assembled = assembleConfig(data);
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(assembled));
      return assembled;
    } catch {
      if (cached) return cached;
      return defaultConfig;
    }
  }
}
