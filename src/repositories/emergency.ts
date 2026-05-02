import type { EmergencyAction, ScanKind } from "../domain/scan";
import type { RiskLevel } from "../domain/risk";
import type { AppConfig } from "../domain/config";
import { getCountryProfile } from "../domain/country";
import type { TranslationKey } from "../i18n/types";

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

const bankAppAction: EmergencyAction = {
  id: "bank-app",
  label: "emergency.contact.bankApp.label" as unknown as string,
  description: "emergency.contact.bankApp.description" as unknown as string,
  kind: "web",
  href: "https://www.google.com/search?q=contacteer+je+bank+fraude",
  variant: "primary",
};

export function getEmergencyChecklist(kind: ScanKind): TranslationKey[] {
  return defaultChecklist[kind];
}

export function getEmergencyActions(
  risk: RiskLevel,
  kind: ScanKind,
  config: AppConfig,
): EmergencyAction[] {
  const contacts = config.emergencyContacts.length > 0 ? config.emergencyContacts : getCountryProfile(config.country).emergencyContacts;
  const report = contacts[0];
  const police = contacts.find((c) => c.id.includes("police"));

  if (risk === "low") {
    return report ? [report] : [];
  }

  if (kind === "phone") {
    return [report, bankAppAction].filter((a): a is EmergencyAction => a !== undefined);
  }

  if (risk === "high_risk") {
    return [police, report].filter((a): a is EmergencyAction => a !== undefined);
  }

  return report ? [report] : [];
}
