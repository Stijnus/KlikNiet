import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AppConfig } from "../../domain/config";
import { defaultConfig } from "../../domain/config";
import type { IConfigRepository } from "../interfaces/IConfigRepository";
import type { EmergencyAction } from "../../domain/scan";
import {
  getDefaultEmergencyContacts,
  getDefaultTrustedDomains,
  isCountryCode,
} from "../../domain/country";
import { getSupabaseClient } from "../../lib/supabase";

const CACHE_KEY = "@klikniet/cache/config";
const LANGUAGE_KEY = "@klikniet/language";
const COUNTRY_KEY = "@klikniet/country";

function assembleConfig(rows: Array<{ key: string; value: unknown }>, language: AppConfig["language"], country: AppConfig["country"]): AppConfig {
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const theme = map["theme"];
  const featureFlags = map["feature_flags"];
  const maintenanceMessage = map["maintenance_message"];
  return {
    schemaVersion:
      typeof map["schema_version"] === "number"
        ? map["schema_version"]
        : defaultConfig.schemaVersion,
    country,
    language,
    theme:
      theme === "system" || theme === "light" || theme === "dark"
        ? theme
        : defaultConfig.theme,
    featureFlags:
      featureFlags && typeof featureFlags === "object" && !Array.isArray(featureFlags)
        ? { ...defaultConfig.featureFlags, ...(featureFlags as Partial<AppConfig["featureFlags"]>) }
        : defaultConfig.featureFlags,
    maintenanceMessage:
      typeof maintenanceMessage === "string" && maintenanceMessage.trim()
        ? maintenanceMessage
        : defaultConfig.maintenanceMessage,
    trustedDomains:
      Array.isArray(map["trusted_domains"])
        ? (map["trusted_domains"] as string[])
        : getDefaultTrustedDomains(country),
    emergencyContacts:
      Array.isArray(map["emergency_contacts"])
        ? (map["emergency_contacts"] as EmergencyAction[])
        : getDefaultEmergencyContacts(country),
    haptics: defaultConfig.haptics,
  };
}

export class RemoteConfigRepository implements IConfigRepository {
  async getConfig(): Promise<AppConfig> {
    let cached: AppConfig | null = null;
    let language: AppConfig["language"] = "auto";
    let country: AppConfig["country"] = defaultConfig.country;

    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      if (raw) {
        cached = JSON.parse(raw) as AppConfig;
      }
    } catch {
      // cache unreadable — proceed without it
    }

    try {
      const stored = await AsyncStorage.getItem(LANGUAGE_KEY);
      if (stored) language = stored as AppConfig["language"];
      const storedCountry = await AsyncStorage.getItem(COUNTRY_KEY);
      if (isCountryCode(storedCountry)) country = storedCountry;
    } catch {
      // use default
    }

    try {
      const { data, error } = await getSupabaseClient()
        .from("config")
        .select("key, value");

      if (error || !data) {
        throw new Error(error?.message ?? "No data");
      }

      const assembled = assembleConfig(data, language, country);
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(assembled));
      return assembled;
    } catch {
      if (cached) return { ...cached, language, country };
      return { ...defaultConfig, language, country, trustedDomains: getDefaultTrustedDomains(country), emergencyContacts: getDefaultEmergencyContacts(country) };
    }
  }

  async saveConfig(config: AppConfig): Promise<void> {
    // language is device-local — persist separately
    await AsyncStorage.setItem(LANGUAGE_KEY, config.language);
    await AsyncStorage.setItem(COUNTRY_KEY, config.country);
  }
}
