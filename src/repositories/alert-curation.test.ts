import test from "node:test";
import assert from "node:assert/strict";

import type { AlertItem } from "../domain/scan";
import {
  curateAlertFeed,
  isConsumerRelevantNews,
  normalizeAlertTitle,
  shouldKeepAlert,
} from "./alert-curation";

function alert(id: string, title: string, createdAt: string, overrides: Partial<AlertItem> = {}): AlertItem {
  return {
    id,
    title,
    summary: "Summary",
    tag: "Test",
    risk: "high_risk",
    createdAt,
    source: "Test",
    country: "BE",
    ...overrides,
  };
}

test("consumer news curation drops institutional notices and keeps practical warnings", () => {
  const excluded = [
    ["Wat als een deel van het licht morgen uitgaat? Nationale cybercrisisoefening ‘SPARK 2026’ test samenwerking", "De oefening vond plaats."],
    ["Hack the Government 2026: recorddeelname voor de derde editie", "CCB News"],
    ["De GBA past haar klachtenprocedure aan naar aanleiding van de nieuwe organieke wet", "De procedure werd herzien."],
    ["Consumentenbescherming: Temu verbindt zich ertoe zijn handelspraktijken aan te passen", "Na overleg met de Europese Commissie."],
    ["De rekruteringscampagne voor de Geïntegreerde Politie is gestart: ‘Onverwacht geschikt’", "Onderzoekers werken aan cyber- en financiële criminaliteit."],
    ["Geen toegang voor cybercriminelen: vandaag is het Gesloten Bedrijvendag", "Voor bedrijven."],
    ["AI versnelt en vergroot cyberdreiging: versterk basisbeveiliging nu", "AI maakt cyberaanvallen mogelijk."],
    ["Nepnieuws en vijandige inhoud: Belgen worden vaker blootgesteld", "Fake news blijft een uitdaging."],
    ["Politiemensen en burgers beter beschermen: de politie rust zich uit met bodycams", "Bij interventies met het oog op privacy."],
    ["Sigarettensmokkel van Oost-Europa via België", "Onderzoek naar valse identiteitsdocumenten."],
    ["Het Centrum voor Cybersecurity België viert vijf jaar BE-CYBER", "Een evenement voor cybersecurity."],
    ["Versterkte samenwerking om phishing te bestrijden", "Samenwerking met de politie."],
    ["Wolphaartsdijk - Politie start onderzoek naar mogelijke nepagent en aanrander", "Politieonderzoek."],
  ];
  for (const [title, summary] of excluded) {
    assert.equal(isConsumerRelevantNews(title, summary), false, title);
  }

  const included = [
    ["Phishingmails vragen voorschot voor reservatie in restaurant", "Kreeg je een e-mail met een link?"],
    ["Opgelet: Oplichters sturen valse WhatsApp-berichten over je hotelreservatie", "Stop en controleer."],
    ["Datalek bij Orange: beschermende maatregel", "Orange stuurt een sms."],
    ["Hoe shop je online zonder verrassingen?", "De FOD Economie lanceert de campagne Online shoppen zonder verrassingen."],
    ["Nederland - Cyberincident bij politieleverancier", "Een leverancier is geraakt door een datalek."],
    ["Onder de loep: Hoe gemakkelijk is het kraken van een gehasht Rijksregisternummer?", "Analyse van een risico."],
  ];
  for (const [title, summary] of included) {
    assert.equal(isConsumerRelevantNews(title, summary), true, title);
  }
});

test("curation only applies the relevance filter to noisy general-news sources", () => {
  const event = alert("event", "Hack the Government 2026: recorddeelname", "2026-12-01T00:00:00.000Z", { source: "CCB" });
  assert.equal(shouldKeepAlert(event), false);

  const editorial = { ...event, id: "editorial", source: "KlikNiet redactie" };
  assert.equal(shouldKeepAlert(editorial), true);

  const unknown = { ...event, id: "other", source: "Local partner" };
  assert.equal(shouldKeepAlert(unknown), true);
});

test("normalized titles ignore case, accents, punctuation and leading warning words", () => {
  assert.equal(
    normalizeAlertTitle("Opgelet: Oplichters sturen valse WhatsApp-berichten over je hôtelréservatie!"),
    normalizeAlertTitle("oplichters sturen valse whatsapp berichten over je hotelreservatie"),
  );
});

test("curation deduplicates links and matching titles, keeps the freshest copy, sorts and bounds", () => {
  const curated = curateAlertFeed([
    alert("old-link", "Oude link", "2026-12-01T00:00:00.000Z", { sourceUrl: "https://example.test/story" }),
    alert("new-link", "Nieuwe link", "2026-12-03T00:00:00.000Z", { sourceUrl: "https://example.test/story" }),
    alert("old-title", "Phishing waarschuwing", "2026-12-02T00:00:00.000Z", { source: "CCB" }),
    alert("new-title", "Phishing waarschuwing!", "2026-12-04T00:00:00.000Z", { source: "Safeonweb" }),
    alert("irrelevant", "Hack the Government 2026: recorddeelname", "2026-12-05T00:00:00.000Z", { source: "CCB" }),
  ]);

  assert.deepEqual(curated.map((entry) => entry.id), ["new-title", "new-link"]);

  const many = Array.from({ length: 70 }, (_, index) =>
    alert(`item-${index}`, `Unieke waarschuwing ${index}`, `2026-11-${String((index % 28) + 1).padStart(2, "0")}T00:00:00.000Z`),
  );
  assert.equal(curateAlertFeed(many).length, 60);
});
