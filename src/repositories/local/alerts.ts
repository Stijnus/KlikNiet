import type { AlertItem } from "../../domain/scan";
import type { CountryCode } from "../../domain/country";
import type { IAlertRepository } from "../interfaces/IAlertRepository";

const now = Date.now();

const mockAlerts: Record<CountryCode, AlertItem[]> = {
  BE: [
    {
      id: "be-banking-copycat",
      title: "Golf van bankmails",
      summary:
        'Valse "account geblokkeerd"-berichten richten zich opnieuw op klanten van Belgische banken. Log nooit in via een link uit een bericht.',
      tag: "Banken",
      risk: "high_risk",
      createdAt: new Date(now - 2 * 3_600_000).toISOString(),
      source: "KlikNiet redactie",
      country: "BE",
    },
    {
      id: "be-phishing-calls",
      title: "Trend: phishingtelefoons",
      summary:
        "Automatische oproepen spelen in op stress en vragen daarna om bank- of identiteitsgegevens via telefoon of WhatsApp.",
      tag: "Telefoon",
      risk: "caution",
      createdAt: new Date(now - 5 * 3_600_000).toISOString(),
      source: "KlikNiet redactie",
      country: "BE",
    },
  ],
  NL: [
    {
      id: "nl-digid-copycat",
      title: "Valse DigiD- en Belastingdienstberichten",
      summary:
        "Oplichters sturen berichten over blokkades, teruggaven of openstaande bedragen. Log zelf in via de officiële website of app.",
      tag: "Overheid",
      risk: "high_risk",
      createdAt: new Date(now - 3 * 3_600_000).toISOString(),
      source: "KlikNiet redactie",
      country: "NL",
    },
    {
      id: "nl-marketplace-payment",
      title: "Betaalverzoeken buiten verkoopplatformen",
      summary:
        "Kopers en verkopers worden naar nep-betaalflows geleid die bankgegevens of codes proberen te onderscheppen.",
      tag: "Marketplace",
      risk: "suspicious",
      createdAt: new Date(now - 20 * 3_600_000).toISOString(),
      source: "KlikNiet redactie",
      country: "NL",
    },
  ],
  LU: [
    {
      id: "lu-luxtrust-myguichet",
      title: "Valse LuxTrust- en MyGuichet-berichten",
      summary:
        "Phishingberichten vragen om LuxTrust-codes of sturen naar nagebouwde portalen. Open MyGuichet en LuxTrust altijd zelf.",
      tag: "LuxTrust",
      risk: "high_risk",
      createdAt: new Date(now - 4 * 3_600_000).toISOString(),
      source: "KlikNiet redactie",
      country: "LU",
    },
    {
      id: "lu-post-delivery",
      title: "Nepberichten over pakjes en invoerkosten",
      summary:
        "Scammers gebruiken POST-achtige berichten om kleine betalingen en kaartgegevens uit te lokken.",
      tag: "Levering",
      risk: "suspicious",
      createdAt: new Date(now - 22 * 3_600_000).toISOString(),
      source: "KlikNiet redactie",
      country: "LU",
    },
  ],
};

export class LocalAlertRepository implements IAlertRepository {
  async getAlerts(country: CountryCode = "BE"): Promise<AlertItem[]> {
    return mockAlerts[country];
  }
}
