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

export const defaultConfig: AppConfig = {
  schemaVersion: 1,
  country: "BE",
  language: "auto",
  theme: "system",
  haptics: true,
  releaseChannel: "beta",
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
    enablePushAlerts: false,
    enableShareIn: true,
    enableUniversalInput: true,
    enableScreenshotOcr: true,
    enableEmailForwarding: true,
    enableWhatsAppBot: true,
    enableNotificationScanner: true,
  },
  maintenanceMessage: null,
  trustedDomains: getDefaultTrustedDomains("BE"),
  emergencyContacts: getDefaultEmergencyContacts("BE"),
};
