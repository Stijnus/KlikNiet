import type { AppConfig } from "../domain/config";
import type { EvidenceItem, LinkScanInput, ScanReason, ScanResult } from "../domain/scan";
import { analyzeLink, isShortenerHost, prepareLinkInput } from "./link-analysis";
import { fetchDomainAge, buildDomainAgeReasons, buildDomainAgeEvidence } from "./domain-age";
import {
  fetchSafeBrowsing,
  buildSafeBrowsingReasons,
  buildSafeBrowsingEvidence,
  fetchVirusTotal,
  buildVirusTotalReasons,
  buildVirusTotalEvidence,
  fetchThreatFeed,
  buildThreatFeedReasons,
  buildThreatFeedEvidence,
  fetchResolvedRedirect,
} from "./url-reputation";
import {
  fetchIpReputation,
  buildIpReputationReasons,
  buildIpReputationEvidence,
  isPublicIpLiteral,
} from "./ip-reputation";
import { deriveRiskFromReasons, buildRecommendedActions } from "./analysis-helpers";
import { t } from "../i18n/index";

export async function analyzeLinkWithReputation(prepared: LinkScanInput, config: AppConfig): Promise<ScanResult> {
  const localResult = analyzeLink(prepared, config);

  const [domainAgeResponse, safeBrowsingResponse, threatFeedResponse, redirectResponse, ipRepResponse] = await Promise.all([
    fetchDomainAge(prepared.hostname, config.featureFlags),
    fetchSafeBrowsing(prepared.normalized, config.featureFlags),
    fetchThreatFeed(prepared.normalized, prepared.hostname),
    isShortenerHost(prepared.hostname)
      ? fetchResolvedRedirect(prepared.normalized)
      : Promise.resolve({ finalUrl: null, hops: 0, error: null }),
    isPublicIpLiteral(prepared.hostname)
      ? fetchIpReputation(prepared.hostname, config.featureFlags)
      : Promise.resolve(null),
  ]);

  const domainAgeReasons = buildDomainAgeReasons(domainAgeResponse);
  const domainAgeEvidence = buildDomainAgeEvidence(domainAgeResponse);
  const sbReasons = buildSafeBrowsingReasons(safeBrowsingResponse);
  const sbEvidence = buildSafeBrowsingEvidence(safeBrowsingResponse);
  const tfReasons = buildThreatFeedReasons(threatFeedResponse);
  const tfEvidence = buildThreatFeedEvidence(threatFeedResponse);
  const ipRepReasons = ipRepResponse ? buildIpReputationReasons(ipRepResponse, "link") : [];
  const ipRepEvidence = ipRepResponse ? buildIpReputationEvidence(ipRepResponse) : null;

  const redirectReasons: ScanReason[] = [];
  const redirectEvidence: EvidenceItem[] = [];
  if (redirectResponse.finalUrl && redirectResponse.finalUrl !== prepared.normalized) {
    redirectEvidence.push({
      label: t("link.evidence.resolvedDestination"),
      value: redirectResponse.finalUrl,
      highlighted: true,
    });
    const destInput = prepareLinkInput(redirectResponse.finalUrl);
    if (!destInput.validationError) {
      const destResult = analyzeLink(destInput, config);
      for (const reason of destResult.reasons) {
        if (reason.severity !== "low" && !localResult.reasons.some((existing) => existing.id === reason.id)) {
          redirectReasons.push(reason);
        }
      }
    }
  }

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
    ...redirectReasons,
    ...domainAgeReasons,
    ...ipRepReasons,
    ...tfReasons,
    ...sbReasons,
    ...vtReasons,
  ];
  const mergedRisk = deriveRiskFromReasons(mergedReasons, "low");
  const mergedEvidence = [
    ...localResult.evidence,
    ...redirectEvidence,
    ...(domainAgeEvidence ? [domainAgeEvidence] : []),
    ...(ipRepEvidence ? [ipRepEvidence] : []),
    ...(tfEvidence ? [tfEvidence] : []),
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
