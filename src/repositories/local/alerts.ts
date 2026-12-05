import { t } from "../../i18n/index";
import type { TranslationKey } from "../../i18n/types";
import type { AlertItem } from "../../domain/scan";
import type { CountryCode } from "../../domain/country";
import type { IAlertRepository } from "../interfaces/IAlertRepository";

const mockAlerts: Record<CountryCode, AlertItem[]> = {
  BE: [
    {
      id: "be-banking-copycat",
      title: "Golf van bankmails",
      summary:
        'Valse "account geblokkeerd"-berichten richten zich opnieuw op klanten van Belgische banken. Log nooit in via een link uit een bericht.',
      tag: "Banken",
      risk: "high_risk",
      createdAt: "",
      evergreen: true,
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
      createdAt: "",
      evergreen: true,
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
      createdAt: "",
      evergreen: true,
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
      createdAt: "",
      evergreen: true,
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
      createdAt: "",
      evergreen: true,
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
      createdAt: "",
      evergreen: true,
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

// Translate only our identified offline examples; preserve publisher-provided news verbatim.
export function localizeOfflineAlert(alert: AlertItem): AlertItem {
  if (!alert.evergreen || !mockAlerts[alert.country].some((example) => example.id === alert.id)) return alert;
  const prefix = `alerts.examples.${alert.id}`;
  return {
    ...alert,
    title: t(`${prefix}.title` as TranslationKey),
    summary: t(`${prefix}.summary` as TranslationKey),
    tag: t(`${prefix}.tag` as TranslationKey),
    source: t("alerts.examples.source"),
  };
}
