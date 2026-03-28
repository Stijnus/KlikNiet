import type { EmergencyAction, ScanKind } from "../domain/scan";
import type { RiskLevel } from "../domain/risk";

const defaultChecklist: Record<ScanKind, string[]> = {
  link: [
    "Open de link niet opnieuw en sluit het bericht.",
    "Ga zelf naar de officiële website of app van de organisatie.",
    "Wijzig wachtwoorden als je toch al gegevens hebt ingevuld.",
    "Controleer je bank- en accountmeldingen op misbruik.",
  ],
  phone: [
    "Stop het gesprek of antwoord niet meer op het bericht.",
    "Deel geen codes, betaalgegevens of identiteitsinformatie.",
    "Bel de organisatie terug via een officieel nummer dat je zelf opzoekt.",
    "Blokkeer het nummer als het gesprek manipulatief of herhaald is.",
  ],
  screenshot: [
    "Klik nergens op vanuit het bericht of de afgebeelde pagina.",
    "Controleer afzender, kanaal en timing via officiële kanalen.",
    "Verwijder het bericht pas nadat je het veilig hebt gemeld.",
    "Waarschuw huisgenoten of collega's als het om een lopende campagne lijkt te gaan.",
  ],
  message: [
    "Open links in het bericht niet opnieuw en verwijder het bericht.",
    "Ga zelf naar de officiële website of app van de organisatie.",
    "Wijzig wachtwoorden als je toch al gegevens hebt ingevuld.",
    "Controleer je bank- en accountmeldingen op misbruik.",
  ],
  qr: [
    "Scan de QR-code niet opnieuw en verwijder het bericht.",
    "Ga zelf naar de officiële website of app van de organisatie.",
    "Wijzig wachtwoorden als je toch al gegevens hebt ingevuld.",
    "Controleer je bank- en accountmeldingen op misbruik.",
  ],
};

const commonActions: EmergencyAction[] = [
  {
    id: "safeonweb",
    label: "Open Safeonweb",
    description: "Lees hoe je een verdacht bericht veilig meldt via het officiële Belgische meldpunt.",
    kind: "web",
    href: "https://safeonweb.be/nl",
    variant: "secondary",
  },
  {
    id: "card-stop",
    label: "Bel Card Stop",
    description: "Gebruik dit alleen als er risico is op misbruik van een kaart of betaalmiddel.",
    kind: "phone",
    href: "tel:078170170",
    variant: "danger",
  },
];

export function getEmergencyChecklist(kind: ScanKind) {
  return defaultChecklist[kind];
}

export function getEmergencyActions(risk: RiskLevel, kind: ScanKind): EmergencyAction[] {
  if (risk === "low") {
    return commonActions.filter((action) => action.id === "safeonweb");
  }

  if (kind === "phone") {
    return [
      commonActions[0],
      {
        id: "bank-app",
        label: "Controleer je bankapp",
        description: "Open alleen de officiële app of website om te controleren of er acties nodig zijn.",
        kind: "web",
        href: "https://safeonweb.be/nl",
        variant: "primary" as const,
      },
    ];
  }

  if (risk === "high_risk") {
    return [commonActions[1], commonActions[0]];
  }

  return [commonActions[0]];
}
