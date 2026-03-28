import type { AlertItem } from "../domain/scan";

const now = Date.now();

const alerts: AlertItem[] = [
  {
    id: "banking-copycat",
    title: "Golf van bankmails",
    summary: 'Valse "account geblokkeerd"-berichten richten zich opnieuw op klanten van Belgische banken. Log nooit in via een link uit een bericht.',
    tag: "Banken",
    risk: "high_risk",
    createdAt: new Date(now - 2 * 3_600_000).toISOString(),
    source: "KlikNiet redactie",
  },
  {
    id: "phishing-calls",
    title: "Trend: phishingtelefoons",
    summary: "Automatische oproepen spelen in op stress en vragen daarna om bank- of identiteitsgegevens via telefoon of WhatsApp.",
    tag: "Telefoon",
    risk: "caution",
    createdAt: new Date(now - 5 * 3_600_000).toISOString(),
    source: "KlikNiet redactie",
  },
  {
    id: "marketplace-payment",
    title: "Valse betaalpagina's op verkoopplatformen",
    summary: "Kopers en verkopers worden naar nep-betaalflows geleid die kaartgegevens of bankcodes onderscheppen.",
    tag: "Marketplace",
    risk: "suspicious",
    createdAt: new Date(now - 24 * 3_600_000).toISOString(),
    source: "KlikNiet redactie",
  },
];

export function getAlerts() {
  return alerts;
}
