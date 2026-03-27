import type {
  ScreenshotScanInput,
  ScreenshotSignalDefinition,
  ScreenshotSignalSelection,
  ScanReason,
  ScanResult,
} from "../domain/scan";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";

export const screenshotSignalDefinitions: ScreenshotSignalDefinition[] = [
  {
    id: "security_urgency",
    label: "Dringend veiligheidsverhaal",
    description: "Het bericht dreigt met blokkeren, verlies of onmiddellijke actie.",
    severity: "suspicious",
  },
  {
    id: "credential_request",
    label: "Vraagt om codes of login",
    description: "Het bericht vraagt wachtwoorden, itsme-codes, bankcodes of identiteitsgegevens.",
    severity: "high_risk",
  },
  {
    id: "payment_request",
    label: "Vraagt om betaling of kaartactie",
    description: "Het bericht probeert je naar een betaling, terugbetaling of kaartbevestiging te sturen.",
    severity: "high_risk",
  },
  {
    id: "spoofed_branding",
    label: "Doet zich voor als een merk of overheid",
    description: "Logo, naam of afzender lijken officieel maar voelen niet helemaal juist.",
    severity: "suspicious",
  },
  {
    id: "poor_language",
    label: "Onnatuurlijke taal of fouten",
    description: "Spelling, toon of opmaak wijken af van wat je van de afzender verwacht.",
    severity: "caution",
  },
  {
    id: "unknown_sender",
    label: "Onbekende afzender zonder context",
    description: "De afzender past niet bij een lopende bestelling, factuur of accountactie.",
    severity: "caution",
  },
  {
    id: "short_link_or_qr",
    label: "Bevat een korte link of QR-code",
    description: "De afbeelding bevat een verkorte link of QR die het doel kan verbergen.",
    severity: "suspicious",
  },
];

export function createInitialScreenshotSignalSelection(): ScreenshotSignalSelection {
  return screenshotSignalDefinitions.reduce<ScreenshotSignalSelection>((selection, signal) => {
    selection[signal.id] = false;
    return selection;
  }, {} as ScreenshotSignalSelection);
}

export function getSelectedScreenshotSignals(selection: ScreenshotSignalSelection) {
  return screenshotSignalDefinitions.filter((signal) => selection[signal.id]);
}

export function validateScreenshotInput(input: ScreenshotScanInput) {
  if (!input.asset) {
    return "Selecteer eerst een screenshot of maak een foto.";
  }

  return null;
}

function getSignalReason(signal: ScreenshotSignalDefinition): ScanReason {
  return {
    id: signal.id,
    label: signal.label,
    detail: signal.description,
    severity: signal.severity,
  };
}

export function analyzeScreenshotChecklist(input: ScreenshotScanInput): ScanResult {
  const validationError = validateScreenshotInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const selectedSignals = getSelectedScreenshotSignals(input.signalSelections);
  const reasons = selectedSignals.map(getSignalReason);

  if (reasons.length === 0) {
    reasons.push({
      id: "no-signal",
      label: "Geen phishingsignalen aangevinkt",
      detail: "Je hebt geen duidelijke phishingpatronen bevestigd in het beeld. Controleer nog steeds afzender en kanaal.",
      severity: "low",
    });
  }

  const risk = deriveRiskFromReasons(reasons, "low");

  return {
    kind: "screenshot",
    risk,
    headline:
      risk === "high_risk"
        ? "Dit screenshot bevat duidelijke phishingsignalen."
        : risk === "suspicious"
          ? "Dit screenshot lijkt verdacht."
          : risk === "caution"
            ? "Er zijn lichte alarmsignalen in dit screenshot."
            : "Je screenshot oogt voorlopig rustig.",
    summary:
      risk === "low"
        ? "Dit is een begeleide controle op basis van wat jij in het beeld bevestigt. Het is geen automatische OCR-scan."
        : "Deze beoordeling is gebaseerd op de signalen die jij in het beeld hebt bevestigd. Behandel het als een handmatige veiligheidscheck.",
    reasons,
    recommendedActions: buildRecommendedActions(risk, "boodschap of screenshot"),
    evidence: [
      { label: "Bestand", value: input.asset?.fileName ?? "Onbekend" },
      { label: "Afmetingen", value: `${input.asset?.width ?? 0} × ${input.asset?.height ?? 0}` },
      { label: "Aangevinkte signalen", value: `${selectedSignals.length}` },
    ],
    createdAt: new Date().toISOString(),
  };
}
