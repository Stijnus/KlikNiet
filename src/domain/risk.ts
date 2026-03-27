import { colors } from "../theme/tokens";

export type RiskLevel = "low" | "caution" | "suspicious" | "high_risk";
export type RiskActionTone = "gentle" | "careful" | "firm" | "urgent";

export interface RiskDefinition {
  title: string;
  description: string;
  actionTone: RiskActionTone;
  actions: string[];
  ui: {
    badgeLabel: string;
    accent: string;
    surface: string;
    text: string;
  };
}

export const riskConfig: Record<RiskLevel, RiskDefinition> = {
  low: {
    title: "We zien weinig directe signalen",
    description: "De inhoud oogt voorlopig rustig, maar blijf altijd alert voor context en timing.",
    actionTone: "gentle",
    actions: ["Bewaar als referentie", "Blijf basiscontrole toepassen"],
    ui: {
      badgeLabel: "Laag risico",
      accent: colors.onSecondaryContainer,
      surface: colors.secondaryContainer,
      text: colors.onSecondaryContainer,
    },
  },
  caution: {
    title: "Er zijn lichte waarschuwingssignalen",
    description: "Controleer afzender, taalgebruik en urgentie voordat je verdergaat.",
    actionTone: "careful",
    actions: ["Controleer extra details", "Open niets zonder bevestiging"],
    ui: {
      badgeLabel: "Gemiddeld",
      accent: colors.secondary,
      surface: colors.surfaceContainerHigh,
      text: colors.secondary,
    },
  },
  suspicious: {
    title: "Meerdere patronen voelen niet betrouwbaar",
    description: "Open niets en deel geen informatie tot je de bron hebt bevestigd.",
    actionTone: "firm",
    actions: ["Stop en verifieer", "Gebruik alleen officiële kanalen"],
    ui: {
      badgeLabel: "Verdacht",
      accent: colors.tertiary,
      surface: colors.tertiaryFixed,
      text: colors.tertiary,
    },
  },
  high_risk: {
    title: "Sterke kans op phishing of misbruik",
    description: "Neem meteen afstand, meld het incident en bescherm accounts of betaalmiddelen.",
    actionTone: "urgent",
    actions: ["Vraag meteen hulp", "Beveilig accounts en bankgegevens"],
    ui: {
      badgeLabel: "Hoog risico",
      accent: colors.danger,
      surface: colors.errorContainer,
      text: colors.danger,
    },
  },
};

export const riskDefinitions = Object.fromEntries(
  Object.entries(riskConfig).map(([level, config]) => [
    level,
    {
      level,
      title: config.title,
      description: config.description,
      actionTone: config.actionTone,
      uiTreatment: {
        backgroundColor: config.ui.surface,
        textColor: config.ui.text,
        accentColor: config.ui.accent,
      },
    },
  ]),
) as Record<
  RiskLevel,
  {
    level: RiskLevel;
    title: string;
    description: string;
    actionTone: RiskActionTone;
    uiTreatment: {
      backgroundColor: string;
      textColor: string;
      accentColor: string;
    };
  }
>;

export const RISK_CONFIG = riskConfig;

export function assessLinkRisk(link: string): RiskLevel {
  const value = link.toLowerCase();
  if (!value.trim()) return "caution";
  if (value.includes("verify") || value.includes("secure-login") || value.includes("wallet")) {
    return "high_risk";
  }
  if (value.includes("bit.ly") || value.includes("@") || value.includes("gift")) {
    return "suspicious";
  }
  if (!value.startsWith("https://")) {
    return "caution";
  }
  return "low";
}

export function assessPhoneRisk(number: string): RiskLevel {
  const value = number.replace(/\s+/g, "");
  if (!value) return "caution";
  if (value.startsWith("+882") || value.startsWith("+979")) {
    return "high_risk";
  }
  if (value.startsWith("+32") || value.startsWith("04")) {
    return "low";
  }
  if (value.startsWith("+44") || value.startsWith("+31")) {
    return "caution";
  }
  return "suspicious";
}

export function nextScreenshotRisk(previous: RiskLevel): RiskLevel {
  switch (previous) {
    case "low":
      return "caution";
    case "caution":
      return "suspicious";
    case "suspicious":
      return "high_risk";
    default:
      return "high_risk";
  }
}
