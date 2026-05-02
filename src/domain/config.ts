import type { EmergencyAction } from "./scan";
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
  trustedDomains: [
    "belfius.be",
    "kbc.be",
    "ing.be",
    "bnpparibasfortis.be",
    "argenta.be",
    "beobank.be",
    "keytradebank.be",
  ],
  emergencyContacts: [
    {
      id: "safeonweb",
      label: "Open Safeonweb",
      description: "Officiële Belgische cybersecuritydienst",
      kind: "web",
      href: "https://safeonweb.be/nl",
      variant: "primary",
    },
    {
      id: "police",
      label: "Bel lokale politie",
      description: "Meld phishing bij de politie",
      kind: "phone",
      href: "tel:101",
      variant: "primary",
    },
  ],
};
