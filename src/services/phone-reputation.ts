import type { ScanReason, EvidenceItem } from "../domain/scan";

export interface TellowsResponse {
  score: number | null;
  callType: string | null;
  numComments: number | null;
  error: string | null;
}

const CALL_TYPE_NL: Record<string, string> = {
  "Scam call": "oplichting",
  "Phishing": "phishing",
  "Ping call": "ping-oproep",
  "Debt collector": "incassobureau",
  "Nuisance call": "lastige oproepen",
};

function callTypeInDutch(callType: string | null): string {
  if (!callType) return "ongewenste oproep";
  return CALL_TYPE_NL[callType] ?? "ongewenste oproep";
}

export function buildTellowsReasons(response: TellowsResponse): ScanReason[] {
  if (response.error) {
    return [
      {
        id: "tellows-unavailable",
        label: "Tellows reputatiecheck niet beschikbaar",
        detail:
          "De reputatiecontrole via Tellows kon niet worden uitgevoerd. De analyse is gebaseerd op lokale controles.",
        severity: "low",
      },
    ];
  }

  if (response.score === null) {
    return [];
  }

  if (response.score >= 8) {
    const typeNl = callTypeInDutch(response.callType);
    return [
      {
        id: "tellows-dangerous",
        label: `Meerdere meldingen: ${typeNl}`,
        detail: `Dit nummer heeft een gevaarlijkheidsscore van ${response.score}/10 op Tellows${response.numComments ? ` met ${response.numComments} meldingen` : ""}. Het wordt door de community als gevaarlijk beschouwd.`,
        severity: "high_risk",
      },
    ];
  }

  if (response.score >= 6) {
    return [
      {
        id: "tellows-suspicious",
        label: "Verdacht nummer volgens community",
        detail: `Dit nummer heeft een score van ${response.score}/10 op Tellows. Meerdere gebruikers hebben het als ongewenst gemeld.`,
        severity: "suspicious",
      },
    ];
  }

  if (response.score >= 4) {
    return [
      {
        id: "tellows-caution",
        label: "Mogelijk ongewenst nummer",
        detail: `Dit nummer heeft een score van ${response.score}/10 op Tellows. Enkele gebruikers hebben het als ongewenst aangemerkt.`,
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

  if (response.score === null) {
    return {
      label: "Tellows",
      value: "Geen meldingen",
      highlighted: false,
    };
  }

  return {
    label: "Tellows",
    value: `Score ${response.score}/10 · ${response.numComments ?? 0} meldingen`,
    highlighted: response.score >= 6,
  };
}

export async function fetchTellows(phone: string): Promise<TellowsResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { score: null, callType: null, numComments: null, error: "tellows_unavailable" };
  }

  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("tellows-lookup", {
      body: { phone },
    });

    if (error) {
      return { score: null, callType: null, numComments: null, error: "tellows_unavailable" };
    }

    return data as TellowsResponse;
  } catch {
    return { score: null, callType: null, numComments: null, error: "tellows_unavailable" };
  }
}
