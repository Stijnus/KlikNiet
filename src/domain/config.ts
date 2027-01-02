import type { EmergencyAction } from "./scan";
import type { CountryCode } from "./country";
import { getDefaultEmergencyContacts, getDefaultTrustedDomains } from "./country";
import type { SupportedLocale } from "../i18n/types";
import type { ThemePreference } from "../theme/tokens";

export type ReleaseChannel = "stable" | "beta";

export interface BetaNativeBuildUrls {
  ios: string | null;
  android: string | null;
}

export interface AppFeatureFlags {
  enableDomainAge: boolean;
  enableSafeBrowsing: boolean;
  enableVirusTotal: boolean;
  enableTellows: boolean;
  enableEmailHeader: boolean;
  enableIpReputation: boolean;
  enableLiveAlerts: boolean;
  enablePushAlerts: boolean;
  enableShareIn: boolean;
  enableUniversalInput: boolean;
  enableScreenshotOcr: boolean;
  enableEmailForwarding: boolean;
  enableWhatsAppBot: boolean;
  enableNotificationScanner: boolean;
}

export interface AppConfig {
  schemaVersion: number;
  country: CountryCode;
  language: "auto" | SupportedLocale;
  theme: ThemePreference;
  haptics: boolean;
  releaseChannel: ReleaseChannel;
  betaNativeBuildUrls: BetaNativeBuildUrls;
  featureFlags: AppFeatureFlags;
  maintenanceMessage: string | null;
  trustedDomains: string[];
  emergencyContacts: EmergencyAction[];
}

export function isBetaBuildEnv(appEnv?: string): boolean {
  return (appEnv ?? process.env.EXPO_PUBLIC_APP_ENV) === "beta";
}

export function createDefaultConfig(appEnv?: string): AppConfig {
  const beta = isBetaBuildEnv(appEnv);
  return {
    schemaVersion: 1,
    country: "BE",
    language: "auto",
    theme: "system",
    haptics: true,
    releaseChannel: beta ? "beta" : "stable",
    betaNativeBuildUrls: {
      ios: null,
      android: null,
    },
    featureFlags: {
      enableDomainAge: true,
      enableSafeBrowsing: true,
      enableVirusTotal: true,
      enableTellows: true,
      enableEmailHeader: true,
      enableIpReputation: true,
      enableLiveAlerts: true,
      enablePushAlerts: true,
      enableShareIn: true,
      enableUniversalInput: beta,
      enableScreenshotOcr: beta,
      enableEmailForwarding: beta,
      enableWhatsAppBot: beta,
      enableNotificationScanner: beta,
    },
    maintenanceMessage: null,
    trustedDomains: getDefaultTrustedDomains("BE"),
    emergencyContacts: getDefaultEmergencyContacts("BE"),
  };
}

export const defaultConfig: AppConfig = createDefaultConfig();
