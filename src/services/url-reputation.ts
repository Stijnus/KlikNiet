import type { ScanReason, EvidenceItem } from "../domain/scan";
import type { AppFeatureFlags } from "../domain/config";
import { t } from "../i18n/index";

// --- Safe Browsing ---

export interface SafeBrowsingResponse {
  threats: string[];
  error: string | null;
}

export function buildSafeBrowsingReasons(response: SafeBrowsingResponse): ScanReason[] {
  if (response.error === "safe_browsing_disabled") {
    return [];
  }

  if (response.error) {
    return [
      {
        id: "safe-browsing-unavailable",
        label: t("link.reason.safeBrowsingUnavailable.label"),
        detail: t("link.reason.safeBrowsingUnavailable.detail"),
        severity: "low",
      },
    ];
  }

  const reasons: ScanReason[] = [];

  if (response.threats.includes("SOCIAL_ENGINEERING")) {
    reasons.push({
      id: "safe-browsing-phishing",
      label: t("link.reason.safeBrowsingPhishing.label"),
      detail: t("link.reason.safeBrowsingPhishing.detail"),
      severity: "high_risk",
    });
  }

  if (response.threats.includes("MALWARE")) {
    reasons.push({
      id: "safe-browsing-malware",
      label: t("link.reason.safeBrowsingMalware.label"),
      detail: t("link.reason.safeBrowsingMalware.detail"),
      severity: "high_risk",
    });
  }

  if (response.threats.includes("UNWANTED_SOFTWARE")) {
    reasons.push({
      id: "safe-browsing-unwanted",
      label: t("link.reason.safeBrowsingUnwanted.label"),
      detail: t("link.reason.safeBrowsingUnwanted.detail"),
      severity: "suspicious",
    });
  }

  return reasons;
}

export function buildSafeBrowsingEvidence(response: SafeBrowsingResponse): EvidenceItem | null {
  if (response.error) {
    return null;
  }

  return {
    label: t("link.evidence.safeBrowsing"),
    value: response.threats.length > 0 ? t("link.evidence.safeBrowsingDetected") : t("link.evidence.safeBrowsingClean"),
    highlighted: response.threats.length > 0,
  };
}

// --- VirusTotal ---

export interface VirusTotalResponse {
  maliciousCount: number | null;
  suspiciousCount: number | null;
  totalVendors: number | null;
  error: string | null;
}

export function buildVirusTotalReasons(response: VirusTotalResponse): ScanReason[] {
  if (response.error === "virustotal_disabled") {
    return [];
  }

  if (response.error) {
    return [
      {
        id: "virustotal-unavailable",
        label: t("link.reason.virusTotalUnavailable.label"),
        detail: t("link.reason.virusTotalUnavailable.detail"),
        severity: "low",
      },
    ];
  }

  if (response.maliciousCount === null) {
    return [];
  }

  if (response.maliciousCount >= 5) {
    return [
      {
        id: "virustotal-dangerous",
        label: t("link.reason.virusTotalDangerous.label"),
        detail: t("link.reason.virusTotalDangerous.detail", {
          maliciousCount: response.maliciousCount,
          totalVendors: response.totalVendors ?? 0,
        }),
        severity: "high_risk",
      },
    ];
  }

  if (response.maliciousCount >= 3) {
    return [
      {
        id: "virustotal-flagged",
        label: t("link.reason.virusTotalFlagged.label"),
        detail: t("link.reason.virusTotalFlagged.detail", {
          maliciousCount: response.maliciousCount,
          totalVendors: response.totalVendors ?? 0,
        }),
        severity: "suspicious",
      },
    ];
  }

  return [];
}

export function buildVirusTotalEvidence(response: VirusTotalResponse): EvidenceItem | null {
  if (response.error || response.maliciousCount === null || response.totalVendors === null) {
    return null;
  }

  return {
    label: "VirusTotal",
    value: `${response.maliciousCount}/${response.totalVendors} vendors`,
    highlighted: response.maliciousCount >= 3,
  };
}

// --- Fetch functions ---

export async function fetchSafeBrowsing(
  url: string,
  featureFlags?: AppFeatureFlags
): Promise<SafeBrowsingResponse> {
  if (featureFlags?.enableSafeBrowsing === false) {
    return { threats: [], error: "safe_browsing_disabled" };
  }

  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { threats: [], error: "safe_browsing_unavailable" };
  }

  try {
    const { getSupabaseClient } = await import("../lib/supabase");
    const { data, error } = await getSupabaseClient().functions.invoke("safe-browsing", {
      body: { url },
    });

    if (error) {
      return { threats: [], error: "safe_browsing_unavailable" };
    }

    return data as SafeBrowsingResponse;
  } catch {
    return { threats: [], error: "safe_browsing_unavailable" };
  }
}

export async function fetchVirusTotal(
  url: string,
  featureFlags?: AppFeatureFlags
): Promise<VirusTotalResponse> {
  if (featureFlags?.enableVirusTotal === false) {
    return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_disabled" };
  }

  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" };
  }

  try {
    const { getSupabaseClient } = await import("../lib/supabase");
    const { data, error } = await getSupabaseClient().functions.invoke("virus-total", {
      body: { url },
    });

    if (error) {
      return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" };
    }

    return data as VirusTotalResponse;
  } catch {
    return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" };
  }
}
