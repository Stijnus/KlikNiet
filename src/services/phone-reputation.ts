import type { ScanReason, EvidenceItem } from "../domain/scan";
import type { AppFeatureFlags } from "../domain/config";
import { t } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";

export interface TellowsResponse {
  provider?: "ipqs" | "tellows";
  score: number | null;
  callType: string | null;
  numComments: number | null;
  fraudScore?: number | null;
  isVoip?: boolean;
  isSpammer?: boolean;
  recentAbuse?: boolean;
  isRisky?: boolean;
  carrier?: string | null;
  error: string | null;
}

const CALL_TYPE_KEY: Record<string, TranslationKey> = {
  "Scam call": "phone.callType.scam",
  "Phishing": "phone.callType.phishing",
  "Ping call": "phone.callType.ping",
  "Debt collector": "phone.callType.debt",
  "Nuisance call": "phone.callType.nuisance",
};

function callTypeLabel(callType: string | null): string {
  if (!callType) return t("phone.callType.unknown");
  const key = CALL_TYPE_KEY[callType];
  return key ? t(key) : t("phone.callType.unknown");
}

export function buildTellowsReasons(response: TellowsResponse): ScanReason[] {
  if (response.error === "tellows_disabled") {
    return [];
  }

  if (response.error) {
    return [
      {
        id: "tellows-unavailable",
        label: t("phone.reason.tellowsUnavailable.label"),
        detail: t("phone.reason.tellowsUnavailable.detail"),
        severity: "low",
      },
    ];
  }

  if (response.provider === "ipqs") {
    const fraudScore = response.fraudScore ?? null;
    if (response.recentAbuse || response.isSpammer || (fraudScore !== null && fraudScore >= 85)) {
      return [
        {
          id: "ipqs-dangerous",
          label: t("phone.reason.ipqsDangerous.label"),
          detail: t("phone.reason.ipqsDangerous.detail", { score: fraudScore ?? 85 }),
          severity: "high_risk",
        },
      ];
    }

    if (response.isRisky || (fraudScore !== null && fraudScore >= 75)) {
      return [
        {
          id: "ipqs-suspicious",
          label: t("phone.reason.ipqsSuspicious.label"),
          detail: t("phone.reason.ipqsSuspicious.detail", { score: fraudScore ?? 75 }),
          severity: "suspicious",
        },
      ];
    }

    if (response.isVoip) {
      return [
        {
          id: "ipqs-voip",
          label: t("phone.reason.ipqsVoip.label"),
          detail: t("phone.reason.ipqsVoip.detail"),
          severity: "caution",
        },
      ];
    }

    if (fraudScore !== null && fraudScore >= 50) {
      return [
        {
          id: "ipqs-caution",
          label: t("phone.reason.ipqsCaution.label"),
          detail: t("phone.reason.ipqsCaution.detail", { score: fraudScore }),
          severity: "caution",
        },
      ];
    }

    return [];
  }

  if (response.score === null) {
    return [];
  }

  if (response.score >= 8) {
    const callType = callTypeLabel(response.callType);
    return [
      {
        id: "tellows-dangerous",
        label: t("phone.reason.tellowsDangerous.label", { callType }),
        detail: response.numComments
          ? t("phone.reason.tellowsDangerous.detail.withComments", { score: response.score, numComments: response.numComments })
          : t("phone.reason.tellowsDangerous.detail.noComments", { score: response.score }),
        severity: "high_risk",
      },
    ];
  }

  if (response.score >= 6) {
    return [
      {
        id: "tellows-suspicious",
        label: t("phone.reason.tellowsSuspicious.label"),
        detail: t("phone.reason.tellowsSuspicious.detail", { score: response.score }),
        severity: "suspicious",
      },
    ];
  }

  if (response.score >= 4) {
    return [
      {
        id: "tellows-caution",
        label: t("phone.reason.tellowsCaution.label"),
        detail: t("phone.reason.tellowsCaution.detail", { score: response.score }),
        severity: "caution",
      },
    ];
  }

  return [];
}

export function buildTellowsEvidence(response: TellowsResponse): EvidenceItem | null {
  if (response.error) {
    return null;
  }

  if (response.provider === "ipqs") {
    if (response.fraudScore === null || response.fraudScore === undefined) {
      return {
        label: t("phone.evidence.ipqs"),
        value: t("phone.evidence.tellowsNoReports"),
        highlighted: false,
      };
    }

    const parts: string[] = [t("phone.evidence.ipqsScore", { score: response.fraudScore })];
    if (response.isVoip) {
      parts.push(t("phone.evidence.ipqsVoip"));
    }
    if (response.carrier) {
      parts.push(response.carrier);
    }

    return {
      label: t("phone.evidence.ipqs"),
      value: parts.join(" · "),
      highlighted: Boolean(
        response.recentAbuse || response.isSpammer || response.isRisky || response.fraudScore >= 75,
      ),
    };
  }

  if (response.score === null) {
    return {
      label: t("phone.evidence.tellows"),
      value: t("phone.evidence.tellowsNoReports"),
      highlighted: false,
    };
  }

  return {
    label: t("phone.evidence.tellows"),
    value: t("phone.evidence.tellowsScore", { score: response.score, numComments: response.numComments ?? 0 }),
    highlighted: response.score >= 6,
  };
}

export async function fetchTellows(
  phone: string,
  featureFlags?: AppFeatureFlags
): Promise<TellowsResponse> {
  if (featureFlags?.enableTellows === false) {
    return { score: null, callType: null, numComments: null, error: "tellows_disabled" };
  }

  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { score: null, callType: null, numComments: null, error: "tellows_unavailable" };
  }

  try {
    const { getSupabaseClient } = await import("../lib/supabase");
    const { data, error } = await getSupabaseClient().functions.invoke("tellows-lookup", {
      body: { phone },
    });

    if (error || !data || typeof data !== "object") {
      return { score: null, callType: null, numComments: null, error: "tellows_unavailable" };
    }

    return data as TellowsResponse;
  } catch {
    return { score: null, callType: null, numComments: null, error: "tellows_unavailable" };
  }
}
