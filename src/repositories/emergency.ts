import type { EmergencyAction, ScanKind } from "../domain/scan";
import type { RiskLevel } from "../domain/risk";
import type { AppConfig } from "../domain/config";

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
  "email-header": [
    "Open geen links of bijlagen in de verdachte e-mail.",
    "Rapporteer de e-mail als phishing via je e-mailclient.",
    "Wijzig wachtwoorden als je al op een link hebt geklikt of gegevens hebt ingevoerd.",
    "Controleer je bank- en accountmeldingen op misbruik.",
  ],
};

const bankAppAction: EmergencyAction = {
  id: "bank-app",
  label: "Controleer je bankapp",
  description: "Open alleen de officiële app of website om te controleren of er acties nodig zijn.",
  kind: "web",
  href: "https://safeonweb.be/nl",
  variant: "primary",
};

export function getEmergencyChecklist(kind: ScanKind) {
  return defaultChecklist[kind];
}

export function getEmergencyActions(
  risk: RiskLevel,
  kind: ScanKind,
  config: AppConfig,
): EmergencyAction[] {
  const safeonweb = config.emergencyContacts.find((c) => c.id === "safeonweb");
  const police = config.emergencyContacts.find((c) => c.id === "police");

  if (risk === "low") {
    return safeonweb ? [safeonweb] : [];
  }

  if (kind === "phone") {
    return [safeonweb, bankAppAction].filter((a): a is EmergencyAction => a !== undefined);
  }

  if (risk === "high_risk") {
    return [police, safeonweb].filter((a): a is EmergencyAction => a !== undefined);
  }

  return safeonweb ? [safeonweb] : [];
}
