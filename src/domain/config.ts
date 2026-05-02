import type { EmergencyAction } from "./scan";
import type { CountryCode } from "./country";
import { getDefaultEmergencyContacts, getDefaultTrustedDomains } from "./country";
import type { SupportedLocale } from "../i18n/types";
import type { ThemePreference } from "../theme/tokens";

export interface AppFeatureFlags {
  enableDomainAge: boolean;
  enableSafeBrowsing: boolean;
  enableVirusTotal: boolean;
  enableTellows: boolean;
  enableEmailHeader: boolean;
  enableLiveAlerts: boolean;
  enablePushAlerts: boolean;
  enableShareIn: boolean;
}

export interface AppConfig {
  schemaVersion: number;
  country: CountryCode;
  language: "auto" | SupportedLocale;
  theme: ThemePreference;
  haptics: boolean;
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
  featureFlags: {
    enableDomainAge: true,
    enableSafeBrowsing: true,
    enableVirusTotal: true,
    enableTellows: true,
    enableEmailHeader: true,
    enableLiveAlerts: true,
    enablePushAlerts: false,
    enableShareIn: false,
  },
  maintenanceMessage: null,
  trustedDomains: getDefaultTrustedDomains("BE"),
  emergencyContacts: getDefaultEmergencyContacts("BE"),
};
