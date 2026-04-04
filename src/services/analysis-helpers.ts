import type { ScanAction, ScanKind, ScanReason } from "../domain/scan";
import type { RiskLevel } from "../domain/risk";
import { t } from "../i18n/index";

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

export function buildRecommendedActions(risk: RiskLevel, kind: ScanKind): ScanAction[] {
  const kindLabel = t(`common.scanKind.${kind}` as Parameters<typeof t>[0]);
  switch (risk) {
    case "high_risk":
      return [
        {
          id: "stop-now",
          label: t("actions.high_risk.stop.label"),
          detail: t("actions.high_risk.stop.detail", { kind: kindLabel }),
          tone: "danger",
        },
        {
          id: "official-channel",
          label: t("actions.high_risk.official.label"),
          detail: t("actions.high_risk.official.detail"),
          tone: "primary",
        },
        {
          id: "report",
          label: t("actions.high_risk.report.label"),
          detail: t("actions.high_risk.report.detail"),
          tone: "secondary",
        },
      ];
    case "suspicious":
      return [
        {
          id: "pause",
          label: t("actions.suspicious.pause.label"),
          detail: t("actions.suspicious.pause.detail", { kind: kindLabel }),
          tone: "primary",
        },
        {
          id: "verify",
          label: t("actions.suspicious.verify.label"),
          detail: t("actions.suspicious.verify.detail"),
          tone: "secondary",
        },
      ];
    case "caution":
      return [
        {
          id: "double-check",
          label: t("actions.caution.check.label"),
          detail: t("actions.caution.check.detail"),
          tone: "primary",
        },
        {
          id: "wait",
          label: t("actions.caution.wait.label"),
          detail: t("actions.caution.wait.detail"),
          tone: "secondary",
        },
      ];
    default:
      return [
        {
          id: "stay-alert",
          label: t("actions.low.alert.label"),
          detail: t("actions.low.alert.detail"),
          tone: "primary",
        },
      ];
  }
}
