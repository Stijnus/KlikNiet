import type { ScanReason, EvidenceItem, EmailHeaderScanInput } from "../domain/scan";

export interface EmailHeaderAnalysis {
  spf: "pass" | "fail" | "softfail" | "neutral" | "none" | null;
  dkim: "pass" | "fail" | "none" | null;
  dmarc: "pass" | "fail" | "none" | null;
  fromDomain: string | null;
  replyToDomain: string | null;
  returnPathDomain: string | null;
  receivedCountries: string[];
  xMailer: string | null;
  error: string | null;
}

const HIGH_RISK_RELAY_COUNTRIES = ["RU", "CN", "NG", "PK", "KP", "BY", "IR"];
const BULK_MAILER_PATTERNS = ["phpmailer", "sendgrid", "mailchimp", "bulkmailer", "massmailer", "smtp2go"];

export function buildEmailHeaderReasons(response: EmailHeaderAnalysis): ScanReason[] {
  if (response.error) {
    return [
      {
        id: "email-header-unavailable",
        label: "E-mailheaderanalyse niet beschikbaar",
        detail:
          "De analyse van e-mailheaders kon niet worden uitgevoerd. Controleer de headers handmatig of probeer later opnieuw.",
        severity: "low",
      },
    ];
  }

  const reasons: ScanReason[] = [];

  if (response.dmarc === "fail") {
    reasons.push({
      id: "email-dmarc-fail",
      label: "DMARC-authenticatie mislukt",
      detail:
        "De e-mail is afgewezen door DMARC-verificatie. Dit is een sterk signaal dat de afzender vervalst of niet geautoriseerd is.",
      severity: "high_risk",
    });
  }

  if (response.replyToDomain && response.fromDomain && response.replyToDomain !== response.fromDomain) {
    reasons.push({
      id: "email-replyto-mismatch",
      label: "Antwoordadres wijkt af van afzender",
      detail: `De e-mail komt van ${response.fromDomain}, maar antwoorden gaan naar ${response.replyToDomain}. Dit is een klassieke phishingtechniek.`,
      severity: "high_risk",
    });
  }

  if (response.spf === "fail") {
    reasons.push({
      id: "email-spf-fail",
      label: "SPF-authenticatie mislukt",
      detail:
        "De verzendserver is niet geautoriseerd om e-mails te sturen namens dit domein. Dit kan duiden op spoofing.",
      severity: "suspicious",
    });
  }

  if (response.dkim === "fail") {
    reasons.push({
      id: "email-dkim-fail",
      label: "DKIM-handtekening ongeldig",
      detail:
        "De digitale handtekening van de e-mail is ongeldig. De inhoud kan gewijzigd zijn na verzending.",
      severity: "suspicious",
    });
  }

  if (response.returnPathDomain && response.fromDomain && response.returnPathDomain !== response.fromDomain) {
    reasons.push({
      id: "email-returnpath-mismatch",
      label: "Terugkeeradres wijkt af van afzender",
      detail: `Het afzenderdomein is ${response.fromDomain}, maar het return-path verwijst naar ${response.returnPathDomain}. Dit kan op spoofing duiden.`,
      severity: "suspicious",
    });
  }

  if (response.spf === "softfail") {
    reasons.push({
      id: "email-spf-fail",
      label: "SPF-authenticatie niet geslaagd",
      detail:
        "De verzendserver is mogelijk niet geautoriseerd voor dit domein (softfail). Wees extra voorzichtig.",
      severity: "caution",
    });
  }

  const suspiciousCountry = response.receivedCountries.find((c) =>
    HIGH_RISK_RELAY_COUNTRIES.includes(c)
  );
  if (suspiciousCountry) {
    reasons.push({
      id: "email-suspicious-relay",
      label: "E-mail doorgezonden via verdacht land",
      detail: `De e-mail is doorgezonden via een server in ${suspiciousCountry}, een land dat vaak voorkomt bij spam- en phishingcampagnes.`,
      severity: "caution",
    });
  }

  if (response.xMailer) {
    const mailerLower = response.xMailer.toLowerCase();
    const isBulk = BULK_MAILER_PATTERNS.some((pattern) => mailerLower.includes(pattern));
    if (isBulk) {
      reasons.push({
        id: "email-bulk-mailer",
        label: "Bulkverzendtool herkend",
        detail: `De e-mail is verstuurd via ${response.xMailer}, een tool die vaak gebruikt wordt voor massamail en phishingcampagnes.`,
        severity: "caution",
      });
    }
  }

  return reasons;
}

export function buildEmailHeaderEvidence(response: EmailHeaderAnalysis): EvidenceItem[] {
  if (response.error) {
    return [];
  }

  const spfValue = response.spf ?? "Onbekend";
  const dkimValue = response.dkim ?? "Onbekend";
  const dmarcValue = response.dmarc ?? "Onbekend";

  return [
    {
      label: "SPF",
      value: spfValue,
      highlighted: response.spf !== "pass" && response.spf !== null,
    },
    {
      label: "DKIM",
      value: dkimValue,
      highlighted: response.dkim === "fail",
    },
    {
      label: "DMARC",
      value: dmarcValue,
      highlighted: response.dmarc === "fail",
    },
    {
      label: "Afzender",
      value: response.fromDomain ?? "Onbekend",
    },
    {
      label: "Reply-To",
      value: response.replyToDomain ?? "–",
    },
  ];
}

export function prepareEmailHeaderInput(raw: string): EmailHeaderScanInput {
  if (!raw.trim() || raw.trim().length < 20) {
    return {
      raw,
      validationError: "Plak de volledige e-mailheaders (minimaal 20 tekens).",
    };
  }

  const hasHeaderPattern = raw.includes(":");
  if (!hasHeaderPattern) {
    return {
      raw,
      validationError:
        "Dit lijkt geen geldige headerblok. Zorg dat de tekst e-mailheaders bevat (regels met een dubbele punt).",
    };
  }

  return { raw, validationError: null };
}

export async function fetchEmailHeaderAnalysis(raw: string): Promise<EmailHeaderAnalysis> {
  const unavailable: EmailHeaderAnalysis = {
    spf: null,
    dkim: null,
    dmarc: null,
    fromDomain: null,
    replyToDomain: null,
    returnPathDomain: null,
    receivedCountries: [],
    xMailer: null,
    error: "email_header_unavailable",
  };

  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return unavailable;
  }

  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("email-header", {
      body: { headers: raw },
    });

    if (error) {
      return unavailable;
    }

    return data as EmailHeaderAnalysis;
  } catch {
    return unavailable;
  }
}
