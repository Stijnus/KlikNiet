import type { EmergencyAction } from "./scan";
import type { SupportedLocale } from "../i18n/types";

export interface AppConfig {
  schemaVersion: number;
  language: "auto" | SupportedLocale;
  trustedDomains: string[];
  emergencyContacts: EmergencyAction[];
}

export const defaultConfig: AppConfig = {
  schemaVersion: 1,
  language: "auto",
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
      variant: "secondary",
    },
  ],
};
