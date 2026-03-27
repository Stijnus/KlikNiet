import type { ScanAction, ScanReason } from "../domain/scan";
import type { RiskLevel } from "../domain/risk";

const riskRank: Record<RiskLevel, number> = {
  low: 0,
  caution: 1,
  suspicious: 2,
  high_risk: 3,
};

export function getHighestRisk(risks: RiskLevel[], fallback: RiskLevel = "low"): RiskLevel {
  if (risks.length === 0) {
    return fallback;
  }

  return risks.reduce<RiskLevel>((current, risk) => {
    return riskRank[risk] > riskRank[current] ? risk : current;
  }, risks[0]);
}

export function deriveRiskFromReasons(reasons: ScanReason[], fallback: RiskLevel = "low"): RiskLevel {
  if (reasons.length === 0) {
    return fallback;
  }

  const highCount = reasons.filter((reason) => reason.severity === "high_risk").length;
  const suspiciousCount = reasons.filter((reason) => reason.severity === "suspicious").length;
  const cautionCount = reasons.filter((reason) => reason.severity === "caution").length;
  const highest = getHighestRisk(reasons.map((reason) => reason.severity), fallback);

  if (highCount >= 1 || suspiciousCount >= 2) {
    return "high_risk";
  }

  if (highest === "suspicious" || cautionCount >= 2) {
    return "suspicious";
  }

  return highest;
}

export function buildRecommendedActions(risk: RiskLevel, kindLabel: string): ScanAction[] {
  switch (risk) {
    case "high_risk":
      return [
        {
          id: "stop-now",
          label: "Stop onmiddellijk",
          detail: `Open of beantwoord deze ${kindLabel} niet verder.`,
          tone: "danger",
        },
        {
          id: "official-channel",
          label: "Gebruik alleen officiële kanalen",
          detail: "Ga zelf naar de app, website of het nummer dat je vertrouwt.",
          tone: "primary",
        },
        {
          id: "report",
          label: "Meld het incident",
          detail: "Gebruik de noodstappen als je al hebt gereageerd of betaald.",
          tone: "secondary",
        },
      ];
    case "suspicious":
      return [
        {
          id: "pause",
          label: "Pauzeer eerst",
          detail: `Klik of antwoord niet tot je deze ${kindLabel} extern hebt bevestigd.`,
          tone: "primary",
        },
        {
          id: "verify",
          label: "Verifieer apart",
          detail: "Zoek zelf het officiële kanaal op en controleer daar de vraag.",
          tone: "secondary",
        },
      ];
    case "caution":
      return [
        {
          id: "double-check",
          label: "Controleer de context",
          detail: "Vergelijk afzender, kanaal en timing voordat je iets doet.",
          tone: "primary",
        },
        {
          id: "wait",
          label: "Neem geen snelle beslissing",
          detail: "Tijdsdruk is vaak een manipulatieve techniek.",
          tone: "secondary",
        },
      ];
    default:
      return [
        {
          id: "stay-alert",
          label: "Blijf alert",
          detail: "Er zijn weinig signalen, maar verifieer nog steeds via een officieel kanaal.",
          tone: "primary",
        },
      ];
  }
}
