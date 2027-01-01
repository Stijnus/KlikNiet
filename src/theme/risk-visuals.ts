import type { Ionicons } from "@expo/vector-icons";

import type { RiskLevel } from "../domain/risk";
import type { SurfaceTone } from "../components/ui/Surface";
import type { ThemeColors } from "./tokens";
import { t } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";

export type IoniconName = keyof typeof Ionicons.glyphMap;

export type RiskVisual = {
  tone: SurfaceTone;
  icon: IoniconName;
  iconLead: IoniconName;
  accent: keyof ThemeColors;
  surface: keyof ThemeColors;
  isSafe: boolean;
};

export const riskVisuals: Record<RiskLevel, RiskVisual> = {
  low: {
    tone: "accent",
    icon: "checkmark-circle-outline",
    iconLead: "shield-checkmark-outline",
    accent: "success",
    surface: "successSoft",
    isSafe: true,
  },
  caution: {
    tone: "caution",
    icon: "alert-circle-outline",
    iconLead: "alert-circle",
    accent: "caution",
    surface: "cautionSoft",
    isSafe: true,
  },
  suspicious: {
    tone: "critical",
    icon: "warning-outline",
    iconLead: "warning",
    accent: "tertiary",
    surface: "tertiaryFixed",
    isSafe: false,
  },
  high_risk: {
    tone: "critical",
    icon: "alert-circle-outline",
    iconLead: "alert-circle",
    accent: "error",
    surface: "errorContainer",
    isSafe: false,
  },
};

export function getRiskVisual(risk: RiskLevel): RiskVisual {
  return riskVisuals[risk];
}

const riskLabelKeys: Record<RiskLevel, { label: TranslationKey; shortLabel: TranslationKey }> = {
  low: { label: "risk.low.label", shortLabel: "risk.low.shortLabel" },
  caution: { label: "risk.caution.label", shortLabel: "risk.caution.shortLabel" },
  suspicious: { label: "risk.suspicious.label", shortLabel: "risk.suspicious.shortLabel" },
  high_risk: { label: "risk.highRisk.label", shortLabel: "risk.highRisk.shortLabel" },
};

export function getRiskLabel(risk: RiskLevel): string {
  return t(riskLabelKeys[risk].label);
}

export function getRiskShortLabel(risk: RiskLevel): string {
  return t(riskLabelKeys[risk].shortLabel);
}
