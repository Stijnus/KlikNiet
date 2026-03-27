import type { AlertItem } from "../domain/scan";

const alerts: AlertItem[] = [
  {
    id: "banking-copycat",
    title: "Bankmail golf",
    summary: 'Valse "account geblokkeerd"-mails richten zich opnieuw op klanten van Belgische banken. Log nooit in via links uit een bericht.',
    tag: "Banken",
    risk: "high_risk",
    timeAgo: "2u geleden",
    source: "KlikNiet redactie",
  },
  {
    id: "phishing-calls",
    title: "Trend: phishingtelefoons",
    summary: "Automatische oproepen spelen in op stress en vragen daarna om bank- of identiteitsgegevens via telefoon of WhatsApp.",
    tag: "Telefoon",
    risk: "caution",
    timeAgo: "5u geleden",
    source: "KlikNiet redactie",
  },
  {
    id: "marketplace-payment",
    title: "Valse betaalpagina's op verkoopplatformen",
    summary: "Kopers en verkopers worden naar nep-betaalflows geleid die kaartgegevens of bankcodes onderscheppen.",
    tag: "Marketplace",
    risk: "suspicious",
    timeAgo: "1d geleden",
    source: "KlikNiet redactie",
  },
];

export function getAlerts() {
  return alerts;
}
