import type { ScanReason, EvidenceItem } from "../domain/scan";

export interface DomainAgeResponse {
  registeredDays: number | null;
  registrationDate: string | null;
  error: string | null;
}

export function buildDomainAgeReasons(response: DomainAgeResponse): ScanReason[] {
  if (response.error) {
    return [
      {
        id: "service-unavailable",
        label: "Externe controle niet beschikbaar",
        detail:
          "De externe domeininformatie kon niet worden opgehaald. De analyse is gebaseerd op lokale controles.",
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
        label: "Zeer recent geregistreerd domein",
        detail:
          "Dit domein is minder dan een week oud. Nieuwe domeinen worden vaak aangemaakt voor phishingcampagnes.",
        severity: "high_risk",
      },
    ];
  }

  if (response.registeredDays < 30) {
    return [
      {
        id: "domain-age-warning",
        label: "Recent geregistreerd domein",
        detail:
          "Dit domein is minder dan een maand oud. Dat is ongebruikelijk voor een betrouwbare organisatie.",
        severity: "suspicious",
      },
    ];
  }

  if (response.registeredDays < 90) {
    return [
      {
        id: "domain-age-notice",
        label: "Relatief nieuw domein",
        detail:
          "Dit domein is minder dan drie maanden oud. Controleer extra of de organisatie echt is.",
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
      ? "Vandaag"
      : response.registeredDays === 1
        ? "1 dag"
        : `${response.registeredDays} dagen`;

  return {
    label: "Domeinleeftijd",
    value,
    highlighted: response.registeredDays < 30,
  };
}

export async function fetchDomainAge(hostname: string): Promise<DomainAgeResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { registeredDays: null, registrationDate: null, error: "rdap_unavailable" };
  }

  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("domain-age", {
      body: { hostname },
    });

    if (error) {
      return { registeredDays: null, registrationDate: null, error: "rdap_unavailable" };
    }

    return data as DomainAgeResponse;
  } catch {
    return { registeredDays: null, registrationDate: null, error: "rdap_unavailable" };
  }
}
