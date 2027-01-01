import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AppConfig } from "../../domain/config";
import { defaultConfig } from "../../domain/config";
import { detectDeviceCountry, getDefaultEmergencyContacts, getDefaultTrustedDomains, isCountryCode } from "../../domain/country";
import type { IConfigRepository } from "../interfaces/IConfigRepository";

const STORAGE_KEY = "@klikniet/config";

export class LocalConfigRepository implements IConfigRepository {
  async getConfig(): Promise<AppConfig> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppConfig>;
        const country = isCountryCode(parsed.country) ? parsed.country : defaultConfig.country;
        const releaseChannel =
          parsed.releaseChannel === "beta" || parsed.releaseChannel === "stable"
            ? parsed.releaseChannel
            : defaultConfig.releaseChannel;
        return {
          ...defaultConfig,
          ...parsed,
          country,
          releaseChannel,
          betaNativeBuildUrls: {
            ios: typeof parsed.betaNativeBuildUrls?.ios === "string" ? parsed.betaNativeBuildUrls.ios : defaultConfig.betaNativeBuildUrls.ios,
            android: typeof parsed.betaNativeBuildUrls?.android === "string" ? parsed.betaNativeBuildUrls.android : defaultConfig.betaNativeBuildUrls.android,
          },
          featureFlags: {
            ...defaultConfig.featureFlags,
            ...(parsed.featureFlags ?? {}),
          },
          trustedDomains: parsed.trustedDomains ?? getDefaultTrustedDomains(country),
          emergencyContacts: parsed.emergencyContacts ?? getDefaultEmergencyContacts(country),
        };
      }
    } catch {
      // unreadable — use default
    }
    const country = detectDeviceCountry();
    return {
      ...defaultConfig,
      country,
      trustedDomains: getDefaultTrustedDomains(country),
      emergencyContacts: getDefaultEmergencyContacts(country),
    };
  }

  async saveConfig(config: AppConfig): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  }
}
