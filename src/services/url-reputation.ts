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
    value: t("link.evidence.virusTotalValue", {
      maliciousCount: response.maliciousCount,
      totalVendors: response.totalVendors,
    }),
    highlighted: response.maliciousCount >= 3,
  };
}

// --- Community Threat Feed (OpenPhish) ---

const SHARED_HOST_DOMAINS = [
  "sites.google.com", "docs.google.com", "drive.google.com", "forms.gle", "google.com",
  "github.io", "gitlab.io", "pages.dev", "workers.dev", "vercel.app", "netlify.app",
  "web.app", "firebaseapp.com", "blogspot.com", "wordpress.com", "wixsite.com",
  "weebly.com", "squarespace.com", "notion.site", "linktr.ee", "canva.site", "carrd.co",
  "bit.ly", "tinyurl.com", "t.co", "is.gd", "rebrand.ly", "cutt.ly", "rb.gy",
  "shorturl.at", "s.id", "lnkd.in", "ow.ly", "t.me", "wa.me", "discord.gg",
  "dropbox.com", "onedrive.live.com", "sharepoint.com", "box.com",
  "s3.amazonaws.com", "storage.googleapis.com", "blob.core.windows.net",
  "azurewebsites.net", "cloudfront.net", "facebook.com", "instagram.com", "youtube.com",
];

export function isSharedHostOrShortener(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return SHARED_HOST_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

export interface ThreatFeedResponse {
  urlMatch: boolean;
  hostMatch: boolean;
  source: string | null;
  error: string | null;
  hostname?: string;
}

export function buildThreatFeedReasons(response: ThreatFeedResponse): ScanReason[] {
  if (response.error) {
    return [];
  }
  if (response.urlMatch) {
    return [
      {
        id: "threat-feed-url-match",
        label: t("link.reason.threatFeedUrl.label"),
        detail: t("link.reason.threatFeedUrl.detail", { source: response.source ?? "OpenPhish" }),
        severity: "high_risk",
      },
    ];
  }
  if (response.hostMatch && !(response.hostname && isSharedHostOrShortener(response.hostname))) {
    return [
      {
        id: "threat-feed-host-match",
        label: t("link.reason.threatFeedHost.label"),
        detail: t("link.reason.threatFeedHost.detail", { source: response.source ?? "OpenPhish" }),
        severity: "suspicious",
      },
    ];
  }
  return [];
}

export function buildThreatFeedEvidence(response: ThreatFeedResponse): EvidenceItem | null {
  const effectiveHostMatch =
    response.hostMatch && !(response.hostname && isSharedHostOrShortener(response.hostname));
  if (response.error || (!response.urlMatch && !effectiveHostMatch)) {
    return null;
  }
  return {
    label: t("link.evidence.threatFeed"),
    value: response.urlMatch
      ? t("link.evidence.threatFeedExact", { source: response.source ?? "OpenPhish" })
      : t("link.evidence.threatFeedHost", { source: response.source ?? "OpenPhish" }),
    highlighted: true,
  };
}

// --- Redirect Resolver ---

export interface RedirectResolution {
  finalUrl: string | null;
  hops: number;
  error: string | null;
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

    if (error || !data || typeof data !== "object" || !Array.isArray((data as SafeBrowsingResponse).threats)) {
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

    if (error || !data || typeof data !== "object") {
      return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" };
    }

    return data as VirusTotalResponse;
  } catch {
    return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" };
  }
}

export async function fetchThreatFeed(
  url: string,
  hostname: string,
): Promise<ThreatFeedResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { urlMatch: false, hostMatch: false, source: null, error: "threat_feed_unavailable" };
  }

  try {
    const { getSupabaseClient } = await import("../lib/supabase");
    const { data, error } = await getSupabaseClient().functions.invoke("threat-lookup", {
      body: { url, hostname },
    });

    if (error || !data || typeof data !== "object") {
      return { urlMatch: false, hostMatch: false, source: null, error: "threat_feed_unavailable", hostname };
    }

    const result = data as ThreatFeedResponse;
    return {
      ...result,
      hostname,
      hostMatch: result.hostMatch && !isSharedHostOrShortener(hostname),
    };
  } catch {
    return { urlMatch: false, hostMatch: false, source: null, error: "threat_feed_unavailable" };
  }
}

export async function fetchResolvedRedirect(url: string): Promise<RedirectResolution> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { finalUrl: null, hops: 0, error: "redirect_unavailable" };
  }

  try {
    const { getSupabaseClient } = await import("../lib/supabase");
    const { data, error } = await getSupabaseClient().functions.invoke("resolve-redirect", {
      body: { url },
    });

    if (error || !data || typeof data !== "object") {
      return { finalUrl: null, hops: 0, error: "redirect_unavailable" };
    }

    return data as RedirectResolution;
  } catch {
    return { finalUrl: null, hops: 0, error: "redirect_unavailable" };
  }
}
