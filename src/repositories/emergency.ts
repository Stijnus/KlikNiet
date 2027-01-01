import type { EmergencyAction, ScanKind } from "../domain/scan";
import type { RiskLevel } from "../domain/risk";
import type { AppConfig } from "../domain/config";
import type { CountryCode } from "../domain/country";
import { getCountryProfile } from "../domain/country";
import type { TranslationKey } from "../i18n/types";

export type EmergencyScenario =
  | "paid_or_codes"
  | "shared_password"
  | "remote_access"
  | "clicked_link"
  | "data_breach"
  | "unsure";

export const EMERGENCY_SCENARIOS: { id: EmergencyScenario; labelKey: TranslationKey }[] = [
  { id: "paid_or_codes", labelKey: "emergency.scenario.paidOrCodes" },
  { id: "shared_password", labelKey: "emergency.scenario.sharedPassword" },
  { id: "remote_access", labelKey: "emergency.scenario.remoteAccess" },
  { id: "clicked_link", labelKey: "emergency.scenario.clickedLink" },
  { id: "data_breach", labelKey: "emergency.scenario.dataBreach" },
  { id: "unsure", labelKey: "emergency.scenario.unsure" },
];

const scenarioChecklists: Record<EmergencyScenario, TranslationKey[]> = {
  paid_or_codes: [
    "emergency.checklist.paidOrCodes.1",
    "emergency.checklist.paidOrCodes.2",
    "emergency.checklist.paidOrCodes.3",
    "emergency.checklist.paidOrCodes.4",
  ],
  shared_password: [
    "emergency.checklist.sharedPassword.1",
    "emergency.checklist.sharedPassword.2",
    "emergency.checklist.sharedPassword.3",
    "emergency.checklist.sharedPassword.4",
  ],
  remote_access: [
    "emergency.checklist.remoteAccess.1",
    "emergency.checklist.remoteAccess.2",
    "emergency.checklist.remoteAccess.3",
    "emergency.checklist.remoteAccess.4",
  ],
  clicked_link: [
    "emergency.checklist.clickedLink.1",
    "emergency.checklist.clickedLink.2",
    "emergency.checklist.clickedLink.3",
    "emergency.checklist.clickedLink.4",
  ],
  data_breach: [
    "emergency.checklist.dataBreach.1",
    "emergency.checklist.dataBreach.2",
    "emergency.checklist.dataBreach.3",
    "emergency.checklist.dataBreach.4",
  ],
  unsure: [
    "emergency.checklist.unsure.1",
    "emergency.checklist.unsure.2",
    "emergency.checklist.unsure.3",
    "emergency.checklist.unsure.4",
  ],
};

const defaultChecklist: Record<ScanKind, TranslationKey[]> = {
  link: [
    "emergency.checklist.link.1",
    "emergency.checklist.link.2",
    "emergency.checklist.link.3",
    "emergency.checklist.link.4",
  ],
  phone: [
    "emergency.checklist.phone.1",
    "emergency.checklist.phone.2",
    "emergency.checklist.phone.3",
    "emergency.checklist.phone.4",
  ],
  screenshot: [
    "emergency.checklist.screenshot.1",
    "emergency.checklist.screenshot.2",
    "emergency.checklist.screenshot.3",
    "emergency.checklist.screenshot.4",
  ],
  message: [
    "emergency.checklist.message.1",
    "emergency.checklist.message.2",
    "emergency.checklist.message.3",
    "emergency.checklist.message.4",
  ],
  qr: [
    "emergency.checklist.qr.1",
    "emergency.checklist.qr.2",
    "emergency.checklist.qr.3",
    "emergency.checklist.qr.4",
  ],
  "email-header": [
    "emergency.checklist.emailHeader.1",
    "emergency.checklist.emailHeader.2",
    "emergency.checklist.emailHeader.3",
    "emergency.checklist.emailHeader.4",
  ],
};

export function getScenarioChecklist(scenario: EmergencyScenario): TranslationKey[] {
  return scenarioChecklists[scenario];
}

export function getEmergencyChecklist(kind: ScanKind): TranslationKey[] {
  return defaultChecklist[kind];
}

export function getBankFraudLines(country: CountryCode): EmergencyAction[] {
  return getCountryProfile(country).bankFraudLines;
}

export function getEmergencyActions(
  risk: RiskLevel,
  kind: ScanKind,
  config: AppConfig,
): EmergencyAction[] {
  const contacts = config.emergencyContacts.length > 0
    ? config.emergencyContacts
    : getCountryProfile(config.country).emergencyContacts;

  if (risk === "low") {
    const report = contacts.find((c) => c.kind === "web" && !c.href.startsWith("mailto:")) ?? contacts[0];
    return report ? [report] : [];
  }

  if (risk === "high_risk" || kind === "phone") {
    return contacts;
  }

  return contacts.slice(0, 2);
}
