import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AppConfig } from "../../domain/config";
import { defaultConfig } from "../../domain/config";
import type { IConfigRepository } from "../interfaces/IConfigRepository";
import type { EmergencyAction } from "../../domain/scan";
import {
  detectDeviceCountry,
  getDefaultEmergencyContacts,
  getDefaultTrustedDomains,
  isCountryCode,
} from "../../domain/country";
import { getSupabaseClient } from "../../lib/supabase";

const CACHE_KEY = "@klikniet/cache/config";
const LANGUAGE_KEY = "@klikniet/language";
const COUNTRY_KEY = "@klikniet/country";
const PREFERENCES_KEY = "@klikniet/preferences";

function resolveCountryArray<T>(
  map: Record<string, unknown>,
  baseKey: string,
  country: AppConfig["country"],
  fallback: T[],
): T[] {
  const perCountry = map[`${baseKey}_${country.toLowerCase()}`];
  if (Array.isArray(perCountry)) {
    return perCountry as T[];
  }
  const value = map[baseKey];
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const keyed = (value as Record<string, unknown>)[country];
    if (Array.isArray(keyed)) {
      return keyed as T[];
    }
  }
  if (country === "BE" && Array.isArray(value)) {
    return value as T[];
  }
  return fallback;
}

function parseBetaNativeBuildUrls(value: unknown): AppConfig["betaNativeBuildUrls"] {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultConfig.betaNativeBuildUrls;
  }
  const obj = value as Record<string, unknown>;
  const safeUrl = (candidate: unknown): string | null =>
    typeof candidate === "string" && /^https:\/\//i.test(candidate.trim()) ? candidate.trim() : null;
  return {
    ios: safeUrl(obj["ios"]),
    android: safeUrl(obj["android"]),
  };
}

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
    releaseChannel: defaultConfig.releaseChannel,
    betaNativeBuildUrls: parseBetaNativeBuildUrls(map["beta_native_build_urls"]),
    featureFlags:
      featureFlags && typeof featureFlags === "object" && !Array.isArray(featureFlags)
        ? { ...defaultConfig.featureFlags, ...(featureFlags as Partial<AppConfig["featureFlags"]>) }
        : defaultConfig.featureFlags,
    maintenanceMessage:
      typeof maintenanceMessage === "string" && maintenanceMessage.trim()
        ? maintenanceMessage
        : defaultConfig.maintenanceMessage,
    trustedDomains: resolveCountryArray<string>(
      map,
      "trusted_domains",
      country,
      getDefaultTrustedDomains(country),
    ),
    emergencyContacts: resolveCountryArray<EmergencyAction>(
      map,
      "emergency_contacts",
      country,
      getDefaultEmergencyContacts(country),
    ),
    haptics: defaultConfig.haptics,
  };
}

export class RemoteConfigRepository implements IConfigRepository {
  constructor(
    private readonly storage: Pick<typeof AsyncStorage, "getItem" | "setItem"> = AsyncStorage,
    private readonly client: ReturnType<typeof getSupabaseClient> | null = null,
  ) {}

  async getConfig(onLocalConfig?: (config: AppConfig) => void): Promise<AppConfig> {
    const preferences: Partial<Pick<AppConfig, "theme" | "haptics" | "releaseChannel">> = {};
    let cached: AppConfig | null = null;
    let language: AppConfig["language"] = "auto";
    let country: AppConfig["country"] = defaultConfig.country;

    try {
      const raw = await this.storage.getItem(CACHE_KEY);
      if (raw) {
        cached = JSON.parse(raw) as AppConfig;
      }
    } catch {
      // cache unreadable — proceed without it
    }

    try {
      const rawPreferences = await this.storage.getItem(PREFERENCES_KEY);
      if (rawPreferences) {
        const saved = JSON.parse(rawPreferences);
        if (["system", "light", "dark"].includes(saved?.theme)) preferences.theme = saved.theme;
        if (typeof saved?.haptics === "boolean") preferences.haptics = saved.haptics;
        if (saved?.releaseChannel === "stable" || saved?.releaseChannel === "beta") {
          preferences.releaseChannel = saved.releaseChannel;
        }
      }
      const stored = await this.storage.getItem(LANGUAGE_KEY);
      if (stored) language = stored as AppConfig["language"];
      const storedCountry = await this.storage.getItem(COUNTRY_KEY);
      country = isCountryCode(storedCountry) ? storedCountry : detectDeviceCountry();
    } catch {
      // use default
    }

    const localConfig = {
      ...defaultConfig,
      ...cached,
      featureFlags: {
        ...defaultConfig.featureFlags,
        ...(cached?.featureFlags ?? {}),
      },
      betaNativeBuildUrls: {
        ...defaultConfig.betaNativeBuildUrls,
        ...(cached?.betaNativeBuildUrls ?? {}),
      },
      language,
      country,
      ...preferences,
      ...(cached?.country === country ? {} : {
        trustedDomains: getDefaultTrustedDomains(country),
        emergencyContacts: getDefaultEmergencyContacts(country),
      }),
    };
    onLocalConfig?.(localConfig);

    try {
      const { data, error } = await (this.client ?? getSupabaseClient())
        .from("config")
        .select("key, value");

      if (error || !data) {
        throw new Error(error?.message ?? "No data");
      }

      const assembled = { ...assembleConfig(data, language, country), ...preferences };
      await this.storage.setItem(CACHE_KEY, JSON.stringify(assembled));
      return assembled;
    } catch {
      return localConfig;
    }
  }

  async saveConfig(config: AppConfig): Promise<void> {
    // Device preferences must survive remote configuration refreshes.
    await this.storage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({
        theme: config.theme,
        haptics: config.haptics,
        releaseChannel: config.releaseChannel,
      }),
    );
    await this.storage.setItem(LANGUAGE_KEY, config.language);
    await this.storage.setItem(COUNTRY_KEY, config.country);
  }
}
