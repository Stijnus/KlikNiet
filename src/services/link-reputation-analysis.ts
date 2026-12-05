import type { AppConfig } from "../domain/config";
import type { EvidenceItem, LinkScanInput, ScanReason, ScanResult } from "../domain/scan";
import { analyzeLink } from "./link-analysis";
import { fetchDomainAge, buildDomainAgeReasons, buildDomainAgeEvidence } from "./domain-age";
import { fetchSafeBrowsing, buildSafeBrowsingReasons, buildSafeBrowsingEvidence,
  fetchVirusTotal, buildVirusTotalReasons, buildVirusTotalEvidence } from "./url-reputation";
import { deriveRiskFromReasons, buildRecommendedActions } from "./analysis-helpers";
import { t } from "../i18n/index";

export async function analyzeLinkWithReputation(prepared: LinkScanInput, config: AppConfig): Promise<ScanResult> {
  const localResult = analyzeLink(prepared, config);

  const [domainAgeResponse, safeBrowsingResponse] = await Promise.all([
    fetchDomainAge(prepared.hostname, config.featureFlags),
    fetchSafeBrowsing(prepared.normalized, config.featureFlags),
  ]);

  const domainAgeReasons = buildDomainAgeReasons(domainAgeResponse);
  const domainAgeEvidence = buildDomainAgeEvidence(domainAgeResponse);
  const sbReasons = buildSafeBrowsingReasons(safeBrowsingResponse);
  const sbEvidence = buildSafeBrowsingEvidence(safeBrowsingResponse);

  // Keep reputation coverage when Google is unavailable, without hiding its warning.
  let vtReasons: ScanReason[] = [];
  let vtEvidence: EvidenceItem | null = null;
  const sbClean = safeBrowsingResponse.threats.length === 0 && !safeBrowsingResponse.error;

  if ((sbClean && localResult.risk !== "low") || safeBrowsingResponse.error === "safe_browsing_unavailable") {
    const vtResponse = await fetchVirusTotal(prepared.normalized, config.featureFlags);
    vtReasons = buildVirusTotalReasons(vtResponse);
    vtEvidence = buildVirusTotalEvidence(vtResponse);
  }

  const mergedReasons = [
    ...localResult.reasons,
    ...domainAgeReasons,
    ...sbReasons,
    ...vtReasons,
  ];
  const mergedRisk = deriveRiskFromReasons(mergedReasons, "low");
  const mergedEvidence = [
    ...localResult.evidence,
    ...(domainAgeEvidence ? [domainAgeEvidence] : []),
    ...(sbEvidence ? [sbEvidence] : []),
    ...(vtEvidence ? [vtEvidence] : []),
  ];

  return {
    ...localResult,
    reasons: mergedReasons,
    risk: mergedRisk,
    evidence: mergedEvidence,
    recommendedActions: buildRecommendedActions(mergedRisk, "link"),
    headline:
      mergedRisk === "high_risk" ? t("link.headline.high_risk")
      : mergedRisk === "suspicious" ? t("link.headline.suspicious")
      : mergedRisk === "caution" ? t("link.headline.caution")
      : t("link.headline.low"),
    summary:
      mergedRisk === "low" ? t("link.summary.low") : t("link.summary.nonLow"),
  };
}
