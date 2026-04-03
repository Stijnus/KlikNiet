import type { ScanReason, EvidenceItem } from "../domain/scan";

// --- Safe Browsing ---

export interface SafeBrowsingResponse {
  threats: string[];
  error: string | null;
}

export function buildSafeBrowsingReasons(response: SafeBrowsingResponse): ScanReason[] {
  if (response.error) {
    return [
      {
        id: "safe-browsing-unavailable",
        label: "Google Safe Browsing niet beschikbaar",
        detail:
          "De reputatiecontrole via Google kon niet worden uitgevoerd. De analyse is gebaseerd op lokale controles.",
        severity: "low",
      },
    ];
  }

  const reasons: ScanReason[] = [];

  if (response.threats.includes("SOCIAL_ENGINEERING")) {
    reasons.push({
      id: "safe-browsing-phishing",
      label: "Phishing gemeld door Google",
      detail:
        "Google Safe Browsing heeft deze URL gemarkeerd als phishing. Dit is een sterk signaal dat de link gevaarlijk is.",
      severity: "high_risk",
    });
  }

  if (response.threats.includes("MALWARE")) {
    reasons.push({
      id: "safe-browsing-malware",
      label: "Malware gemeld door Google",
      detail:
        "Google Safe Browsing heeft deze URL gemarkeerd als malware. De link kan schadelijke software bevatten.",
      severity: "high_risk",
    });
  }

  if (response.threats.includes("UNWANTED_SOFTWARE")) {
    reasons.push({
      id: "safe-browsing-unwanted",
      label: "Ongewenste software gemeld",
      detail: "Google Safe Browsing meldt dat deze URL gelinkt is aan ongewenste software.",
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
    label: "Google Safe Browsing",
    value: response.threats.length > 0 ? "Phishing gedetecteerd" : "Geen meldingen",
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
  if (response.error) {
    return [
      {
        id: "virustotal-unavailable",
        label: "VirusTotal niet beschikbaar",
        detail:
          "De VirusTotal-controle kon niet worden uitgevoerd. De analyse is gebaseerd op andere beschikbare controles.",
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
        label: "Meerdere beveiligingsdiensten melden gevaar",
        detail: `${response.maliciousCount} van ${response.totalVendors} beveiligingsdiensten markeren deze URL als gevaarlijk.`,
        severity: "high_risk",
      },
    ];
  }

  if (response.maliciousCount >= 3) {
    return [
      {
        id: "virustotal-flagged",
        label: "Enkele beveiligingsdiensten melden verdachte link",
        detail: `${response.maliciousCount} van ${response.totalVendors} beveiligingsdiensten hebben deze URL gemarkeerd.`,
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

export async function fetchSafeBrowsing(url: string): Promise<SafeBrowsingResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { threats: [], error: "safe_browsing_unavailable" };
  }

  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("safe-browsing", {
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

export async function fetchVirusTotal(url: string): Promise<VirusTotalResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" };
  }

  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("virus-total", {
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
