import type { RiskLevel } from "./risk";
import type { CountryCode } from "./country";
import type { TranslationKey } from "../i18n/types";

export type ScanKind = "link" | "phone" | "screenshot" | "message" | "qr" | "email-header";
export type MessageSource = "sms" | "whatsapp" | "email" | "messenger" | "other";
export type ScanStatus = "idle" | "input" | "validating" | "ready" | "result" | "error";

export interface ScanReason {
  id: string;
  label: string;
  detail: string;
  severity: RiskLevel;
}

export interface ScanAction {
  id: string;
  label: string;
  detail: string;
  tone: "primary" | "secondary" | "danger";
}

export interface EvidenceItem {
  label: string;
  value: string;
  highlighted?: boolean;
}

export interface ScanResult {
  kind: ScanKind;
  risk: RiskLevel;
  headline: string;
  headlineKey?: TranslationKey;
  summary: string;
  summaryKey?: TranslationKey;
  reasons: ScanReason[];
  recommendedActions: ScanAction[];
  evidence: EvidenceItem[];
  createdAt: string;
}

export interface LinkScanInput {
  raw: string;
  normalized: string;
  hostname: string;
  protocol: string;
  hadImplicitProtocol: boolean;
  validationError: string | null;
}

export interface PhoneScanInput {
  raw: string;
  normalized: string;
  digits: string;
  countryCode: string | null;
  nationalNumber: string;
  isLocalFormat: boolean;
  localCountry: CountryCode;
  validationError: string | null;
}

export type ScreenshotSignalKey =
  | "security_urgency"
  | "credential_request"
  | "payment_request"
  | "spoofed_branding"
  | "poor_language"
  | "unknown_sender"
  | "short_link_or_qr";

export interface ScreenshotAsset {
  uri: string;
  fileName: string;
  width: number;
  height: number;
  mimeType?: string;
  fileSize?: number;
  selectedAt: string;
}

export interface ScreenshotSignalDefinition {
  id: ScreenshotSignalKey;
  label: string;
  description: string;
  severity: RiskLevel;
}

export type ScreenshotSignalSelection = Record<ScreenshotSignalKey, boolean>;

export interface ScreenshotScanInput {
  asset: ScreenshotAsset | null;
  signalSelections: ScreenshotSignalSelection;
  extractedText?: string | null;
  detectedChannel?: MessageSource | null;
  validationError: string | null;
}

export interface MessageScanInput {
  raw: string;
  source: MessageSource;
  extractedLinks: LinkScanInput[];
  extractedPhones?: string[];
  validationError: string | null;
}

export interface QrScanInput {
  raw: string;
  decodedUrl: LinkScanInput | null;
  contentType: "url" | "epc" | "phone" | "sms" | "wifi" | "vcard" | "text" | "other";
  validationError: string | null;
}

export interface EmailHeaderScanInput {
  raw: string;
  validationError: string | null;
}

export type AlertCategory = "phishing" | "data_breach" | "banking" | "delivery" | "outage" | "other";

export interface AlertItem {
  id: string;
  title: string;
  summary: string;
  tag: string;
  risk: RiskLevel;
  createdAt: string;
  source: string;
  country: CountryCode;
  sourceUrl?: string;
  evergreen?: boolean;
  category?: AlertCategory;
}

export interface EmergencyAction {
  id: string;
  label: string;
  description: string;
  kind: "web" | "phone";
  href: string;
  variant: "primary" | "secondary" | "danger";
}
