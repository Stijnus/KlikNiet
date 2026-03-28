import type { LinkScanInput, MessageScanInput, MessageSource, ScanReason, ScanResult } from "../domain/scan";
import { prepareLinkInput, analyzeLink } from "./link-analysis";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";

const URL_REGEX = /https?:\/\/[^\s]+|www\.[^\s]+/gi;

const URGENCY_KEYWORDS = [
  "dringend", "onmiddellijk", "geblokkeerd", "laatste kans",
  "verlopen", "deadline", "nu meteen", "blokkeer", "vervallen",
  "direct actie", "onverwijld",
];

const CREDENTIAL_KEYWORDS = [
  "paswoord", "wachtwoord", "pincode", "pin code", "rekeningnummer",
  "kaartgegevens", "itsme", "beveiligingscode", "verificatiecode",
  "sms-code", "toegangscode",
];

const PAYMENT_KEYWORDS = [
  "overschrijven", "overboeking", "betalen", "cadeaukaart",
  "gift card", "boete", "belasting", "terugstorten", "storting",
  "betaling uitvoeren",
];

const BRAND_KEYWORDS = [
  "belfius", "kbc", "ing ", "bnp paribas", "argenta", "beobank",
  "itsme", "bancontact", "bpost", "belastingdienst",
  "politie", "justitie", "overheid",
];

const GOOD_OFFER_KEYWORDS = [
  "gewonnen", "je hebt gewonnen", "prijs ontvangen", "gratis",
  "terugbetaling", "teruggave", "lotterij", "geld terug", "cash prijs",
];

function extractUrls(text: string): string[] {
  return text.match(URL_REGEX) ?? [];
}

function containsAny(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

export function prepareMessageInput(raw: string, source: MessageSource): MessageScanInput {
  if (!raw.trim()) {
    return { raw, source, extractedLinks: [], validationError: "Plak eerst een berichtinhoud om te controleren." };
  }
  if (raw.trim().length < 10) {
    return { raw, source, extractedLinks: [], validationError: "Het bericht is te kort om zinvol te analyseren." };
  }

  const urls = extractUrls(raw);
  const extractedLinks: LinkScanInput[] = urls.map((url) => prepareLinkInput(url));

  return { raw, source, extractedLinks, validationError: null };
}

export function analyzeMessage(input: MessageScanInput): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  const reasons: ScanReason[] = [];
  const text = input.raw;

  if (containsAny(text, URGENCY_KEYWORDS)) {
    reasons.push({
      id: "urgency_language",
      label: "Druk- of urgentietaal",
      detail: "Het bericht gebruikt urgentie of dreiging om snel handelen af te dwingen — een klassiek phishingpatroon.",
      severity: "suspicious",
    });
  }

  if (containsAny(text, CREDENTIAL_KEYWORDS)) {
    reasons.push({
      id: "credential_request",
      label: "Vraag om inloggegevens of codes",
      detail: "Het bericht vraagt naar wachtwoorden, pincodes of beveiligingscodes. Legitieme organisaties doen dit nooit via bericht.",
      severity: "high_risk",
    });
  }

  if (containsAny(text, PAYMENT_KEYWORDS)) {
    reasons.push({
      id: "payment_pressure",
      label: "Betaaldruk",
      detail: "Het bericht probeert je naar een overboeking, boete of cadeaukaart te sturen.",
      severity: "high_risk",
    });
  }

  if (containsAny(text, BRAND_KEYWORDS)) {
    reasons.push({
      id: "brand_impersonation",
      label: "Bekende naam of autoriteit",
      detail: "Het bericht vermeldt een bank, overheid of bekende dienst. Controleer of het bericht via het echte kanaal is verstuurd.",
      severity: "suspicious",
    });
  }

  if (containsAny(text, GOOD_OFFER_KEYWORDS)) {
    reasons.push({
      id: "too_good_offer",
      label: "Te mooi om waar te zijn",
      detail: "Onverwachte prijzen, terugbetalingen of gratis aanbiedingen zijn een veelgebruikte lokvogel.",
      severity: "suspicious",
    });
  }

  const validLinks = input.extractedLinks.filter((l) => !l.validationError);
  if (validLinks.length > 0) {
    try {
      const linkResults = validLinks.map((l) => analyzeLink(l));
      const riskyLinks = linkResults.filter((r) => r.risk === "high_risk" || r.risk === "suspicious");
      if (riskyLinks.length > 0) {
        reasons.push({
          id: "suspicious_links",
          label: "Verdachte link(s) in bericht",
          detail: `Het bericht bevat ${riskyLinks.length} verdachte link(s) die apart als risicovol zijn beoordeeld.`,
          severity: riskyLinks.some((r) => r.risk === "high_risk") ? "high_risk" : "suspicious",
        });
      }
    } catch {
      // link analysis errors don't block message analysis
    }
  }

  if (reasons.length === 0) {
    reasons.push({
      id: "neutral_message",
      label: "Geen directe phishingpatronen gevonden",
      detail: "De tekst bevat geen directe alarmsignalen, maar controleer altijd afzender en context.",
      severity: "low",
    });
  }

  const risk = deriveRiskFromReasons(reasons, "low");

  const sourceLabels: Record<MessageSource, string> = {
    sms: "sms",
    whatsapp: "WhatsApp-bericht",
    email: "e-mail",
    messenger: "Messenger-bericht",
    other: "bericht",
  };

  return {
    kind: "message",
    risk,
    headline:
      risk === "high_risk" ? "Dit bericht lijkt sterk op phishing." :
      risk === "suspicious" ? "Dit bericht verdient extra wantrouwen." :
      risk === "caution" ? "Controleer dit bericht zorgvuldig." :
      "We zien weinig directe alarmsignalen in dit bericht.",
    summary:
      risk === "low"
        ? "De tekst bevat geen directe phishingpatronen, maar blijf alert op afzender en context."
        : "De inhoud van dit bericht bevat patronen die vaak voorkomen bij oplichting of phishing.",
    reasons,
    recommendedActions: buildRecommendedActions(risk, sourceLabels[input.source]),
    evidence: [
      { label: "Kanaal", value: sourceLabels[input.source] },
      { label: "Links gevonden", value: String(input.extractedLinks.length) },
      { label: "Tekst (begin)", value: text.slice(0, 80) + (text.length > 80 ? "…" : "") },
    ],
    createdAt: new Date().toISOString(),
  };
}
