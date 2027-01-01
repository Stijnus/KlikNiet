import type {
  ScreenshotScanInput,
  ScreenshotSignalDefinition,
  ScreenshotSignalSelection,
  ScanReason,
  ScanResult,
} from "../domain/scan";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { analyzeMessage, prepareMessageInput } from "./message-analysis";
import { t } from "../i18n/index";

export function getScreenshotSignalDefinitions(): ScreenshotSignalDefinition[] {
  return [
    {
      id: "security_urgency",
      label: t("screenshot.reason.securityUrgency.label"),
      description: t("screenshot.reason.securityUrgency.description"),
      severity: "suspicious",
    },
    {
      id: "credential_request",
      label: t("screenshot.reason.credentialRequest.label"),
      description: t("screenshot.reason.credentialRequest.description"),
      severity: "high_risk",
    },
    {
      id: "payment_request",
      label: t("screenshot.reason.paymentRequest.label"),
      description: t("screenshot.reason.paymentRequest.description"),
      severity: "high_risk",
    },
    {
      id: "spoofed_branding",
      label: t("screenshot.reason.spoofedBranding.label"),
      description: t("screenshot.reason.spoofedBranding.description"),
      severity: "suspicious",
    },
    {
      id: "poor_language",
      label: t("screenshot.reason.poorLanguage.label"),
      description: t("screenshot.reason.poorLanguage.description"),
      severity: "caution",
    },
    {
      id: "unknown_sender",
      label: t("screenshot.reason.unknownSender.label"),
      description: t("screenshot.reason.unknownSender.description"),
      severity: "caution",
    },
    {
      id: "short_link_or_qr",
      label: t("screenshot.reason.shortLinkOrQr.label"),
      description: t("screenshot.reason.shortLinkOrQr.description"),
      severity: "suspicious",
    },
  ];
}

export function createInitialScreenshotSignalSelection(): ScreenshotSignalSelection {
  return getScreenshotSignalDefinitions().reduce<ScreenshotSignalSelection>((selection, signal) => {
    selection[signal.id] = false;
    return selection;
  }, {} as ScreenshotSignalSelection);
}

export function getSelectedScreenshotSignals(selection: ScreenshotSignalSelection) {
  return getScreenshotSignalDefinitions().filter((signal) => selection[signal.id]);
}

export function validateScreenshotInput(input: ScreenshotScanInput) {
  if (!input.asset) {
    return t("screenshot.validate.noAsset");
  }
  return null;
}

function getSignalReason(signal: ScreenshotSignalDefinition): ScanReason {
  return {
    id: signal.id,
    label: signal.label,
    detail: signal.description,
    severity: signal.severity,
  };
}

export function analyzeScreenshotChecklist(input: ScreenshotScanInput): ScanResult {
  const validationError = validateScreenshotInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const selectedSignals = getSelectedScreenshotSignals(input.signalSelections);
  const reasons = selectedSignals.map(getSignalReason);

  if (reasons.length === 0) {
    reasons.push({
      id: "no-signal",
      label: t("screenshot.reason.noSignal.label"),
      detail: t("screenshot.reason.noSignal.detail"),
      severity: "low",
    });
  }

  const risk = deriveRiskFromReasons(reasons, "low");

  return {
    kind: "screenshot",
    risk,
    headline:
      risk === "high_risk" ? t("screenshot.headline.high_risk")
      : risk === "suspicious" ? t("screenshot.headline.suspicious")
      : risk === "caution" ? t("screenshot.headline.caution")
      : t("screenshot.headline.low"),
    summary:
      risk === "low" ? t("screenshot.summary.low") : t("screenshot.summary.nonLow"),
    reasons,
    recommendedActions: buildRecommendedActions(risk, "screenshot"),
    evidence: [
      { label: t("screenshot.evidence.file"), value: input.asset?.fileName ?? t("screenshot.evidence.unknown") },
      { label: t("screenshot.evidence.dimensions"), value: `${input.asset?.width ?? 0} × ${input.asset?.height ?? 0}` },
      { label: t("screenshot.evidence.checkedSignals"), value: `${selectedSignals.length}` },
    ],
    createdAt: new Date().toISOString(),
  };
}

export function analyzeScreenshotCombined(
  input: ScreenshotScanInput,
  config: AppConfig = defaultConfig,
  enrichedLinks?: ScanResult[],
): ScanResult {
  const base = analyzeScreenshotChecklist(input);
  const extracted = (input.extractedText ?? "").trim();
  if (!extracted) {
    return base;
  }

  const preparedMessage = prepareMessageInput(extracted, input.detectedChannel ?? "whatsapp");
  if (preparedMessage.validationError) {
    return base;
  }

  const messageResult = analyzeMessage(preparedMessage, config, enrichedLinks);
  const mergedReasons: ScanReason[] = base.reasons.filter((r) => r.id !== "no-signal");
  const checklistIds = new Set(mergedReasons.map((r) => r.id));
  const equivalentChecklistId: Record<string, string> = {
    urgency_language: "security_urgency",
    payment_pressure: "payment_request",
    brand_impersonation: "spoofed_branding",
    suspicious_links: "short_link_or_qr",
  };
  for (const reason of messageResult.reasons) {
    if (reason.id === "neutral_message" && mergedReasons.length > 0) continue;
    const mapped = equivalentChecklistId[reason.id];
    if (mapped && checklistIds.has(mapped)) continue;
    if (!mergedReasons.some((existing) => existing.id === reason.id)) {
      mergedReasons.push(reason);
    }
  }
  if (mergedReasons.length === 0) {
    mergedReasons.push({
      id: "no-signal",
      label: t("screenshot.reason.noSignal.label"),
      detail: t("screenshot.reason.noSignal.detail"),
      severity: "low",
    });
  }

  const risk = deriveRiskFromReasons(mergedReasons, "low");
  return {
    kind: "screenshot",
    risk,
    headline:
      risk === "high_risk" ? t("screenshot.headline.high_risk")
      : risk === "suspicious" ? t("screenshot.headline.suspicious")
      : risk === "caution" ? t("screenshot.headline.caution")
      : t("screenshot.headline.low"),
    summary:
      risk === "low" ? t("screenshot.summary.low") : t("screenshot.summary.nonLow"),
    reasons: mergedReasons,
    recommendedActions: buildRecommendedActions(risk, "screenshot"),
    evidence: [
      ...base.evidence,
      { label: t("screenshot.evidence.extractedChars"), value: String(extracted.length) },
    ],
    createdAt: new Date().toISOString(),
  };
}
