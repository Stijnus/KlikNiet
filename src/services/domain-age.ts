import type { ScanReason, EvidenceItem } from "../domain/scan";
import type { AppFeatureFlags } from "../domain/config";
import { t } from "../i18n/index";

export interface DomainAgeResponse {
  registeredDays: number | null;
  registrationDate: string | null;
  error: string | null;
}

export function buildDomainAgeReasons(response: DomainAgeResponse): ScanReason[] {
  if (response.error === "domain_age_disabled") {
    return [];
  }

  if (response.error) {
    return [
      {
        id: "service-unavailable",
        label: t("link.reason.domainAgeUnavailable.label"),
        detail: t("link.reason.domainAgeUnavailable.detail"),
        severity: "low",
      },
    ];
  }

  if (response.registeredDays === null) {
    return [];
  }

  if (response.registeredDays < 7) {
    return [
      {
        id: "domain-age-critical",
        label: t("link.reason.domainAgeCritical.label"),
        detail: t("link.reason.domainAgeCritical.detail"),
        severity: "high_risk",
      },
    ];
  }

  if (response.registeredDays < 30) {
    return [
      {
        id: "domain-age-warning",
        label: t("link.reason.domainAgeWarning.label"),
        detail: t("link.reason.domainAgeWarning.detail"),
        severity: "suspicious",
      },
    ];
  }

  if (response.registeredDays < 90) {
    return [
      {
        id: "domain-age-notice",
        label: t("link.reason.domainAgeNotice.label"),
        detail: t("link.reason.domainAgeNotice.detail"),
        severity: "caution",
      },
    ];
  }

  return [];
}

export function buildDomainAgeEvidence(response: DomainAgeResponse): EvidenceItem | null {
  if (response.registeredDays === null) {
    return null;
  }

  const value =
    response.registeredDays === 0
      ? t("link.evidence.domainAgeToday")
      : response.registeredDays === 1
        ? t("link.evidence.domainAgeDay")
        : t("link.evidence.domainAgeDays", { days: response.registeredDays });

  return {
    label: t("link.evidence.domainAge"),
    value,
    highlighted: response.registeredDays < 30,
  };
}

export async function fetchDomainAge(
  hostname: string,
  featureFlags?: AppFeatureFlags
): Promise<DomainAgeResponse> {
  if (featureFlags?.enableDomainAge === false) {
    return { registeredDays: null, registrationDate: null, error: "domain_age_disabled" };
  }

  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { registeredDays: null, registrationDate: null, error: "rdap_unavailable" };
  }

  try {
    const { getSupabaseClient } = await import("../lib/supabase");
    const { data, error } = await getSupabaseClient().functions.invoke("domain-age", {
      body: { hostname },
    });

    if (error || !data || typeof data !== "object") {
      return { registeredDays: null, registrationDate: null, error: "rdap_unavailable" };
    }

    return data as DomainAgeResponse;
  } catch {
    return { registeredDays: null, registrationDate: null, error: "rdap_unavailable" };
  }
}
