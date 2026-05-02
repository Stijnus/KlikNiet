import type { Ionicons } from "@expo/vector-icons";

import type { RiskLevel } from "../domain/risk";
import type { SurfaceTone } from "../components/ui/Surface";
import type { ThemeColors } from "./tokens";

export type IoniconName = keyof typeof Ionicons.glyphMap;

export type RiskVisual = {
  tone: SurfaceTone;
  icon: IoniconName;
  iconLead: IoniconName;
  label: string;
  shortLabel: string;
  accent: keyof ThemeColors;
  surface: keyof ThemeColors;
  isSafe: boolean;
};

export const riskVisuals: Record<RiskLevel, RiskVisual> = {
  low: {
    tone: "accent",
    icon: "checkmark-circle-outline",
    iconLead: "shield-checkmark-outline",
    label: "Laag risico",
    shortLabel: "Veilig",
    accent: "success",
    surface: "secondaryContainer",
    isSafe: true,
  },
  caution: {
    tone: "caution",
    icon: "alert-circle-outline",
    iconLead: "alert-circle",
    label: "Controle nodig",
    shortLabel: "Controle",
    accent: "caution",
    surface: "cautionSoft",
    isSafe: true,
  },
  suspicious: {
    tone: "critical",
    icon: "warning-outline",
    iconLead: "warning",
    label: "Verdacht",
    shortLabel: "Verdacht",
    accent: "tertiary",
    surface: "tertiaryFixed",
    isSafe: false,
  },
  high_risk: {
    tone: "critical",
    icon: "flame-outline",
    iconLead: "flame",
    label: "Hoog risico",
    shortLabel: "Hoog risico",
    accent: "error",
    surface: "errorContainer",
    isSafe: false,
  },
};

export function getRiskVisual(risk: RiskLevel): RiskVisual {
  return riskVisuals[risk];
}
