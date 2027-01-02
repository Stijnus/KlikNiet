import type { AlertItem } from "../domain/scan";

const CONSUMER_FRAUD_PATTERN = new RegExp(
  [
    "phishing",
    "phising",
    "hameconnage",
    "fraud",
    "oplicht",
    "arnaque",
    "escroquerie",
    "betrug",
    "fahnd",
    "malafide",
    "\\bscam",
    "smishing",
    "vishing",
    "spoofing",
    "telecomfraude",
    "nummermisbruik",
    "nepagent",
    "nepbank",
    "bankhelpdesk",
    "vals(?:e)? (?:website|webshop|webwinkel|e-?mail|mail|sms|bericht|app|pakket|factuur|bank|aanbieding|promo|account|site|levering)",
    "faux (?:message|e-?mail|mail|sms|site|colis|livraison|compte|appel|profil|article)",
    "fausse (?:site|page|application|facture|livraison|offre|information)",
    "fake (?:message|e-?mail|mail|sms|website|site|delivery|parcel|bank|account|app|profile|shop|invoice)",
    "usurpation",
    "identiteitsdiefstal",
    "datalek",
    "gegevenslek",
    "data breach",
    "fuite de donne",
    "datenleck",
    "gehackt",
    "piratage",
    "ransomware",
    "cyberincident",
    "cyberaanval",
    "cyberattaque",
    "cyberattack",
    "recovery room",
    "boiler ?room",
    "romance scam",
    "sextortion",
    "sextorsion",
    "chantage",
    "whatsapp-?fraude",
    "itsme",
    "digid",
    "mijnoverheid",
    "e-herkenning",
    "rijksregisternummer",
    "gegevens.{0,30}gestolen",
    "donnees.{0,30}volees",
    "accountverificatie",
    "verificatie vereist",
    "bevestig uw gegevens",
  ].join("|"),
  "i",
);

const CONSUMER_GUIDANCE_PATTERN = new RegExp(
  [
    "online (?:shoppen|winkelen|kopen)",
    "shop (?:je )?online",
    "veilig(?:er)? online",
    "online veilig",
    "achats? en ligne",
    "securite en ligne",
    "wachtwoord",
    "mot de passe",
    "tweestapsverificatie",
    "two-factor",
    "double authentification",
    "\\b2fa\\b",
    "cadeaubon",
    "cheque-cadeau",
    "gift card",
    "deepfake",
    "stem van je baas",
    "imiter la voix",
    "speelgoed",
    "toys connectes",
    "jouet connecte",
    "identiteitsfraude",
    "usurpation d'identite",
    "phishingtest",
  ].join("|"),
  "i",
);

// General news feeds also carry events, consultations, recruitment and policy.
// Those are excluded by title so practical consumer warnings survive even when
// their summaries mention cybercrime or fraud in a broader context.
const INSTITUTIONAL_TITLE_PATTERN = new RegExp(
  [
    "hack the government",
    "hackathon",
    "capture the flag",
    "cyber security challenge",
    "cybersecurity challenge",
    "europees kampioenschap",
    "european championship",
    "belgian red daemons",
    "bodycam",
    "sigarettensmokkel",
    "trafic de cigarettes",
    "start onderzoek",
    "onderzoek naar",
    "aanrander",
    "aanranding",
    "zedenfeiten",
    "samenwerking",
    "collaboration",
    "partenariat",
    "cybercrisisrespons",
    "cybernoodplan",
    "nepnieuws",
    "fake news",
    "desinformation",
    "desinformatie",
    "vijandige inhoud",
    "hostile content",
    "enquete",
    "input gevraagd",
    "spark\\s*20\\d\\d",
    "cybercrisisoefening",
    "cyber ?crisis ?(?:exercise|oefening)",
    "exercice (?:national )?de crise",
    "crisis ?oefening",
    "tabletop",
    "open call",
    "appel (?:a|aux?) (?:projets?|candidatures)",
    "call for (?:projects|proposals)",
    "projectoproep",
    "recorddeelname",
    "record de participation",
    "record participation",
    "klachtenprocedure",
    "procedure de plainte",
    "organieke wet",
    "loi organique",
    "rekruteringscampagne",
    "campagne de recrutement",
    "recruitment campaign",
    "vacature",
    "we zoeken",
    "nous recrutons",
    "we're hiring",
    "marktonderzoek",
    "etude de marche",
    "market (?:study|research)",
    "strategisch plan",
    "plan strategique",
    "beheersplan",
    "plan de gestion",
    "jaarverslag",
    "rapport annuel",
    "annual report",
    "nieuwsbrief",
    "newsletter",
    "save the date",
    "dpa/dpo",
    "portaal",
    "portail",
    "eindejaarssluiting",
    "fermeture",
    "gesloten bedrijvendag",
    "portes fermees",
    "ethische hackers",
    "hackers ethiques",
    "ethical hackers",
    "cyberdreiging",
    "cybermenace",
    "threat landscape",
    "leiders testen",
    "dirigeants evaluent",
    "secteur belge",
    "basisbeveiliging",
    "ondernemingen",
    "entreprises",
    "bedrijven",
    "\\bkmo\\b",
    "\\bpme\\b",
    "\\bsme\\b",
    "pratiques commerciales",
    "handelspraktijken",
    "verbindt zich ertoe",
    "s'engage a",
    "impulsieve online aankoop",
    "een weg terug",
    "droit de retractation",
    "herroepingsrecht",
  ].join("|"),
  "i",
);

const NOISY_GENERAL_SOURCE_PATTERN = /(ccb|gba|bipt|ibpt|politie|police|economie)/i;

function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function normalizeAlertTitle(title: string): string {
  return foldText(title)
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(?:opgelet|attention|warning|waarschuwing|alerte|achtung)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isConsumerRelevantNews(title: string, summary: string): boolean {
  const normalizedTitle = foldText(title);
  if (!normalizedTitle.trim()) return false;
  if (INSTITUTIONAL_TITLE_PATTERN.test(normalizedTitle)) return false;

  const text = `${normalizedTitle} ${foldText(summary)}`;
  return CONSUMER_FRAUD_PATTERN.test(text) || CONSUMER_GUIDANCE_PATTERN.test(text);
}

export function isNoisyGeneralSource(source: string): boolean {
  return NOISY_GENERAL_SOURCE_PATTERN.test(foldText(source));
}

export function shouldKeepAlert(
  alert: Pick<AlertItem, "title" | "summary" | "source">,
): boolean {
  if (!isNoisyGeneralSource(alert.source)) return true;
  return isConsumerRelevantNews(alert.title, alert.summary);
}

/**
 * Keeps the freshest copy of each story, removes source and title duplicates,
 * and bounds the merged feed. On equal timestamps the later source wins, which
 * preserves the existing repository priority for partial-success feeds.
 */
export function curateAlertFeed(alerts: AlertItem[], maxAlerts = 60): AlertItem[] {
  const ranked = alerts
    .map((alert, index) => ({
      alert,
      index,
      published: Date.parse(alert.createdAt) || 0,
    }))
    .sort((a, b) => b.published - a.published || b.index - a.index);

  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const curated: AlertItem[] = [];

  for (const { alert } of ranked) {
    if (!shouldKeepAlert(alert)) continue;
    const urlKey = alert.sourceUrl?.trim();
    const titleKey = normalizeAlertTitle(alert.title);
    if (urlKey && seenUrls.has(urlKey)) continue;
    if (titleKey && seenTitles.has(titleKey)) continue;
    if (urlKey) seenUrls.add(urlKey);
    if (titleKey) seenTitles.add(titleKey);
    curated.push(alert);
    if (curated.length >= maxAlerts) break;
  }

  return curated;
}
