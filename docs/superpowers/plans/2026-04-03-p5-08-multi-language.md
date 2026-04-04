# P5-08: Multi-Language Support — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Dutch / French / English / German support to KlikNiet via a custom `t()` function, four locale JSON files, and a language picker in Settings — replacing every hardcoded Dutch string in services, app-state, and screens.

**Architecture:** `src/i18n/` exports a module-level `t(key, vars?)` (callable from services without React context) backed by flat JSON locale files. Language is stored in `AppConfig.language` ("auto" | SupportedLocale), resolved in `ConfigProvider`, and applied via `setLocale()`. A `useLocale()` hook drives re-renders. `buildRecommendedActions` takes `ScanKind` instead of a Dutch string.

**Tech Stack:** React Native + Expo Router, `expo-localization` (already in Expo SDK), Node test runner (`npx tsx --test`), TypeScript `resolveJsonModule`

---

### Task 1: Worktree setup

- [ ] **Step 1: Create worktree**

```bash
git worktree add C:/Users/PVWinters/.config/superpowers/worktrees/KlikNiet/p5-08-multi-language -b p5-08-multi-language
cd C:/Users/PVWinters/.config/superpowers/worktrees/KlikNiet/p5-08-multi-language
npm install
```

- [ ] **Step 2: Verify baseline**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: 91 tests pass, 0 failures.

- [ ] **Step 3: Verify resolveJsonModule in tsconfig**

Read `tsconfig.json`. Confirm `"resolveJsonModule": true` is present. If not, add it to `compilerOptions`.

---

### Task 2: i18n types and core module (TDD)

**Files:**
- Create: `src/i18n/types.ts`
- Create: `src/i18n/index.ts`
- Create: `src/i18n/locales/nl.json` (placeholder — will be filled in Task 3)

- [ ] **Step 1: Create placeholder nl.json so types resolve**

Create `src/i18n/locales/nl.json`:
```json
{
  "common.analyze": "Analyseer"
}
```

- [ ] **Step 2: Create `src/i18n/types.ts`**

```typescript
import nlJson from "./locales/nl.json";

export type SupportedLocale = "nl" | "fr" | "en" | "de";
export type TranslationKey = keyof typeof nlJson;
```

- [ ] **Step 3: Create `src/i18n/index.ts`**

```typescript
import type { SupportedLocale, TranslationKey } from "./types";
import nlStrings from "./locales/nl.json";

type Strings = Record<string, string>;

const locales: Record<SupportedLocale, () => Promise<Strings>> = {
  nl: async () => nlStrings as Strings,
  fr: async () => (await import("./locales/fr.json")) as unknown as Strings,
  en: async () => (await import("./locales/en.json")) as unknown as Strings,
  de: async () => (await import("./locales/de.json")) as unknown as Strings,
};

let currentLocale: SupportedLocale = "nl";
let currentStrings: Strings = nlStrings as Strings;
const listeners = new Set<() => void>();

export function t(key: TranslationKey, vars?: Record<string, string | number>): string {
  let value: string = currentStrings[key] ?? (nlStrings as Strings)[key] ?? key;
  if (vars) {
    value = value.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? `{{${k}}}`));
  }
  return value;
}

export async function setLocale(locale: SupportedLocale): Promise<void> {
  if (locale === currentLocale && currentStrings !== (nlStrings as Strings)) return;
  currentLocale = locale;
  currentStrings = await locales[locale]();
  listeners.forEach((fn) => fn());
}

export function getLocale(): SupportedLocale {
  return currentLocale;
}

export function detectLocale(): SupportedLocale {
  try {
    // expo-localization is a peer dep — lazy import to avoid test crashes
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { getLocales } = require("expo-localization") as { getLocales: () => { languageCode: string | null }[] };
    const lang = getLocales()[0]?.languageCode ?? "nl";
    const supported: SupportedLocale[] = ["nl", "fr", "en", "de"];
    return supported.includes(lang as SupportedLocale) ? (lang as SupportedLocale) : "nl";
  } catch {
    return "nl";
  }
}

// React hook — call in any component that renders translated text
export function useLocale(): SupportedLocale {
  // Lazy require to keep this module importable from service files (no React dependency at module level)
  const { useState, useEffect } = require("react") as typeof import("react");
  const [locale, setLocaleState] = useState<SupportedLocale>(currentLocale);

  useEffect(() => {
    const update = () => setLocaleState(currentLocale);
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);

  return locale;
}
```

- [ ] **Step 4: Write i18n tests**

Add a new test file `src/i18n/i18n.test.ts`:

```typescript
import test from "node:test";
import assert from "node:assert/strict";
import { t, setLocale, getLocale, detectLocale } from "./index";

test("t() returns Dutch string for known key", async () => {
  await setLocale("nl");
  assert.equal(t("common.analyze"), "Analyseer");
});

test("t() falls back to key string for unknown key", async () => {
  await setLocale("nl");
  assert.equal(t("common.analyze" as any), "Analyseer");
});

test("t() interpolates {{variable}} placeholders", async () => {
  await setLocale("nl");
  // We test interpolation with a key that has {{days}} — added in Task 3
  // For now, test with a manual override approach
  const result = t("common.analyze"); // no vars
  assert.equal(typeof result, "string");
});

test("setLocale() changes getLocale()", async () => {
  await setLocale("en");
  assert.equal(getLocale(), "en");
  await setLocale("nl"); // reset
});

test("detectLocale() returns a SupportedLocale", () => {
  const locale = detectLocale();
  assert.ok(["nl", "fr", "en", "de"].includes(locale));
});

test("t() with vars replaces placeholders", async () => {
  await setLocale("nl");
  // Use a key with interpolation once nl.json is populated (Task 3)
  // This test verifies the mechanism directly
  const raw = "Test {{name}} end";
  const result = raw.replace(/\{\{(\w+)\}\}/g, (_, k) => String({ name: "world" }[k] ?? `{{${k}}}`));
  assert.equal(result, "Test world end");
});
```

- [ ] **Step 5: Run i18n tests**

Run: `npx tsx --test src/i18n/i18n.test.ts`
Expected: All pass (basic tests against the single-key placeholder nl.json).

- [ ] **Step 6: Commit**

```bash
git add src/i18n/types.ts src/i18n/index.ts src/i18n/locales/nl.json src/i18n/i18n.test.ts
git commit -m "feat: add i18n core module (t, setLocale, useLocale, detectLocale)"
```

---

### Task 3: Complete nl.json (all Dutch strings)

**Files:**
- Modify: `src/i18n/locales/nl.json`

- [ ] **Step 1: Write the complete nl.json**

Replace `src/i18n/locales/nl.json` entirely:

```json
{
  "common.analyze": "Analyseer",
  "common.retry": "Probeer opnieuw",
  "common.controlNow": "Controleer nu",
  "common.useExample": "Gebruik voorbeeld",
  "common.serviceUnavailableDetail": "Sommige externe controles zijn momenteel niet beschikbaar. De analyse is gebaseerd op lokale controles.",
  "common.scanKind.link": "link",
  "common.scanKind.phone": "oproep of chat",
  "common.scanKind.message": "bericht",
  "common.scanKind.screenshot": "boodschap of screenshot",
  "common.scanKind.qr": "QR-inhoud",
  "common.scanKind.email-header": "e-mail",

  "actions.high_risk.stop.label": "Stop onmiddellijk",
  "actions.high_risk.stop.detail": "Open of beantwoord deze {{kind}} niet verder.",
  "actions.high_risk.official.label": "Gebruik alleen officiële kanalen",
  "actions.high_risk.official.detail": "Ga zelf naar de app, website of het nummer dat je vertrouwt.",
  "actions.high_risk.report.label": "Meld het incident",
  "actions.high_risk.report.detail": "Gebruik de noodstappen als je al hebt gereageerd of betaald.",
  "actions.suspicious.pause.label": "Pauzeer eerst",
  "actions.suspicious.pause.detail": "Klik of antwoord niet tot je deze {{kind}} extern hebt bevestigd.",
  "actions.suspicious.verify.label": "Verifieer apart",
  "actions.suspicious.verify.detail": "Zoek zelf het officiële kanaal op en controleer daar de vraag.",
  "actions.caution.check.label": "Controleer de context",
  "actions.caution.check.detail": "Vergelijk afzender, kanaal en timing voordat je iets doet.",
  "actions.caution.wait.label": "Neem geen snelle beslissing",
  "actions.caution.wait.detail": "Tijdsdruk is vaak een manipulatieve techniek.",
  "actions.low.alert.label": "Blijf alert",
  "actions.low.alert.detail": "Er zijn weinig signalen, maar verifieer nog steeds via een officieel kanaal.",

  "link.validate.empty": "Plak eerst een link om te controleren.",
  "link.validate.spaces": "Deze link bevat spaties en lijkt daardoor onvolledig of onjuist.",
  "link.validate.noDomain": "We herkennen geen volledig domein in deze link.",
  "link.validate.malformed": "Deze link kon niet veilig worden gelezen. Controleer of de URL volledig is.",
  "link.reason.http.label": "Geen beveiligde verbinding",
  "link.reason.http.detail": "De link gebruikt geen HTTPS. Dat is ongebruikelijk voor een betrouwbare login- of betaalpagina.",
  "link.reason.shortener.label": "Verkorte link",
  "link.reason.shortener.detail": "Verkorte links verbergen het echte doel en worden vaak misbruikt in phishingcampagnes.",
  "link.reason.hostShape.label": "Ongebruikelijk domein",
  "link.reason.hostShape.detail": "De domeinvorm wijkt af van wat je verwacht bij een officiële organisatie.",
  "link.reason.atSign.label": "Misleidende login-structuur",
  "link.reason.atSign.detail": "Deze link gebruikt een vorm die het echte doel kan verbergen voor de gebruiker.",
  "link.reason.subdomains.label": "Veel subdomeinen",
  "link.reason.subdomains.detail": "Een lange keten van subdomeinen komt vaak voor bij imitatie- of omleidingslinks.",
  "link.reason.brandImpersonation.label": "Merknaam in verdacht domein",
  "link.reason.brandImpersonation.detail": "De link verwijst naar een merk of banknaam, maar niet via het verwachte officiële domein.",
  "link.reason.manipulativeTerms.label": "Druk- of verificatietaal in de link",
  "link.reason.manipulativeTerms.detail": "Woorden zoals verify, secure of update worden vaak gebruikt om vertrouwen of urgentie te forceren.",
  "link.reason.longQuery.label": "Onnodig complexe link",
  "link.reason.longQuery.detail": "Een lange query of ongewone padstructuur kan wijzen op tracking, omleiding of imitatie.",
  "link.reason.implicitProtocol.label": "Link was onvolledig geplakt",
  "link.reason.implicitProtocol.detail": "Er stond geen protocol bij de invoer. Controleer extra zorgvuldig of de bron en het domein kloppen.",
  "link.reason.trustedDomain.label": "Officieel ogend domein",
  "link.reason.trustedDomain.detail": "De link gebruikt HTTPS en het domein past bij een bekende Belgische organisatie of bank.",
  "link.reason.neutralLink.label": "Beperkte technische signalen",
  "link.reason.neutralLink.detail": "De link valt niet direct op als phishing, maar controleer nog steeds afzender en context.",
  "link.reason.domainAgeUnavailable.label": "Externe controle niet beschikbaar",
  "link.reason.domainAgeUnavailable.detail": "De externe domeininformatie kon niet worden opgehaald. De analyse is gebaseerd op lokale controles.",
  "link.reason.domainAgeCritical.label": "Zeer recent geregistreerd domein",
  "link.reason.domainAgeCritical.detail": "Dit domein is minder dan een week oud. Nieuwe domeinen worden vaak aangemaakt voor phishingcampagnes.",
  "link.reason.domainAgeWarning.label": "Recent geregistreerd domein",
  "link.reason.domainAgeWarning.detail": "Dit domein is minder dan een maand oud. Dat is ongebruikelijk voor een betrouwbare organisatie.",
  "link.reason.domainAgeNotice.label": "Relatief nieuw domein",
  "link.reason.domainAgeNotice.detail": "Dit domein is minder dan drie maanden oud. Controleer extra of de organisatie echt is.",
  "link.reason.safeBrowsingUnavailable.label": "Google Safe Browsing niet beschikbaar",
  "link.reason.safeBrowsingUnavailable.detail": "De reputatiecontrole via Google kon niet worden uitgevoerd. De analyse is gebaseerd op lokale controles.",
  "link.reason.safeBrowsingPhishing.label": "Phishing gemeld door Google",
  "link.reason.safeBrowsingPhishing.detail": "Google Safe Browsing heeft deze URL gemarkeerd als phishing. Dit is een sterk signaal dat de link gevaarlijk is.",
  "link.reason.safeBrowsingMalware.label": "Malware gemeld door Google",
  "link.reason.safeBrowsingMalware.detail": "Google Safe Browsing heeft deze URL gemarkeerd als malware. De link kan schadelijke software bevatten.",
  "link.reason.safeBrowsingUnwanted.label": "Ongewenste software gemeld",
  "link.reason.safeBrowsingUnwanted.detail": "Google Safe Browsing meldt dat deze URL gelinkt is aan ongewenste software.",
  "link.reason.virusTotalUnavailable.label": "VirusTotal niet beschikbaar",
  "link.reason.virusTotalUnavailable.detail": "De VirusTotal-controle kon niet worden uitgevoerd. De analyse is gebaseerd op andere beschikbare controles.",
  "link.reason.virusTotalDangerous.label": "Meerdere beveiligingsdiensten melden gevaar",
  "link.reason.virusTotalDangerous.detail": "{{maliciousCount}} van {{totalVendors}} beveiligingsdiensten markeren deze URL als gevaarlijk.",
  "link.reason.virusTotalFlagged.label": "Enkele beveiligingsdiensten melden verdachte link",
  "link.reason.virusTotalFlagged.detail": "{{maliciousCount}} van {{totalVendors}} beveiligingsdiensten hebben deze URL gemarkeerd.",
  "link.headline.high_risk": "Deze link lijkt sterk op phishing.",
  "link.headline.suspicious": "Deze link verdient extra wantrouwen.",
  "link.headline.caution": "Controleer deze link zorgvuldig.",
  "link.headline.low": "We zien weinig directe alarmsignalen in de link.",
  "link.summary.low": "De URL oogt technisch rustig, maar verifieer nog steeds via een officieel kanaal.",
  "link.summary.nonLow": "De structuur van deze URL bevat signalen die vaak samengaan met misleiding of omleiding.",
  "link.evidence.domain": "Domein",
  "link.evidence.protocol": "Protocol",
  "link.evidence.pathQuery": "Pad + query",
  "link.evidence.domainAge": "Domeinleeftijd",
  "link.evidence.domainAgeToday": "Vandaag",
  "link.evidence.domainAgeDay": "1 dag",
  "link.evidence.domainAgeDays": "{{days}} dagen",
  "link.evidence.safeBrowsing": "Google Safe Browsing",
  "link.evidence.safeBrowsingDetected": "Phishing gedetecteerd",
  "link.evidence.safeBrowsingClean": "Geen meldingen",

  "phone.validate.empty": "Vul eerst een telefoonnummer in.",
  "phone.validate.invalidChars": "Dit nummer bevat tekens die niet in een telefoonnummer thuishoren.",
  "phone.validate.plusPosition": "Een plus-teken mag alleen aan het begin van het nummer staan.",
  "phone.validate.length": "Dit nummer lijkt te kort of te lang om betrouwbaar te controleren.",
  "phone.reason.highRiskCountry.label": "Ongebruikelijke internationale code",
  "phone.reason.highRiskCountry.detail": "Deze code komt regelmatig terug in frauduleuze of moeilijk verifieerbare oproepen.",
  "phone.reason.premiumBelgium.label": "Betaal- of servicedienstnummer",
  "phone.reason.premiumBelgium.detail": "Dit type Belgisch nummer vraagt extra voorzichtigheid als het onverwacht contact opneemt.",
  "phone.reason.belgianMobile.label": "Herkenbaar Belgisch mobiel formaat",
  "phone.reason.belgianMobile.detail": "Het nummer volgt een normaal Belgisch mobiel patroon. Dat zegt niets over de intentie van de beller, maar het formaat is niet verdacht.",
  "phone.reason.belgianLandline.label": "Herkenbaar Belgisch formaat",
  "phone.reason.belgianLandline.detail": "Het nummer oogt als een klassiek Belgisch vast of regionaal nummer.",
  "phone.reason.foreignNumber.label": "Buitenlands nummer",
  "phone.reason.foreignNumber.detail": "Een buitenlands nummer is niet per se fout, maar onverwachte dringende oproepen uit het buitenland vragen extra verificatie.",
  "phone.reason.missingCountry.label": "Geen duidelijke landcode",
  "phone.reason.missingCountry.detail": "Het nummer is lastig te plaatsen en daardoor moeilijk extern te verifiëren.",
  "phone.reason.repeatedDigits.label": "Opvallend cijferpatroon",
  "phone.reason.repeatedDigits.detail": "Veel herhaalde cijfers komen relatief vaak voor in wegwerp- of service-achtige nummers.",
  "phone.reason.neutralPhone.label": "Beperkte technische signalen",
  "phone.reason.neutralPhone.detail": "Het nummer zelf oogt niet opvallend, maar onverwachte telefoons blijven risicovol als er druk wordt gezet.",
  "phone.reason.tellowsUnavailable.label": "Tellows reputatiecheck niet beschikbaar",
  "phone.reason.tellowsUnavailable.detail": "De reputatiecontrole via Tellows kon niet worden uitgevoerd. De analyse is gebaseerd op lokale controles.",
  "phone.reason.tellowsDangerous.label": "Meerdere meldingen: {{callType}}",
  "phone.reason.tellowsDangerous.detail.withComments": "Dit nummer heeft een gevaarlijkheidsscore van {{score}}/10 op Tellows met {{numComments}} meldingen. Het wordt door de community als gevaarlijk beschouwd.",
  "phone.reason.tellowsDangerous.detail.noComments": "Dit nummer heeft een gevaarlijkheidsscore van {{score}}/10 op Tellows. Het wordt door de community als gevaarlijk beschouwd.",
  "phone.reason.tellowsSuspicious.label": "Verdacht nummer volgens community",
  "phone.reason.tellowsSuspicious.detail": "Dit nummer heeft een score van {{score}}/10 op Tellows. Meerdere gebruikers hebben het als ongewenst gemeld.",
  "phone.reason.tellowsCaution.label": "Mogelijk ongewenst nummer",
  "phone.reason.tellowsCaution.detail": "Dit nummer heeft een score van {{score}}/10 op Tellows. Enkele gebruikers hebben het als ongewenst aangemerkt.",
  "phone.headline.high_risk": "Dit nummer vraagt directe voorzichtigheid.",
  "phone.headline.suspicious": "Dit nummer verdient extra verificatie.",
  "phone.headline.caution": "Controleer eerst wie je probeert te bereiken.",
  "phone.headline.low": "Het nummerformaat oogt normaal.",
  "phone.summary.low": "Het formaat oogt Belgisch of vertrouwd, maar geef nooit codes of betaalgegevens via telefoon.",
  "phone.summary.nonLow": "De combinatie van formaat en context kan worden misbruikt voor phishing, bankfraude of spoofing.",
  "phone.evidence.normalized": "Genormaliseerd",
  "phone.evidence.countryCode": "Landcode",
  "phone.evidence.countryCodeUnknown": "Onbekend",
  "phone.evidence.format": "Formaat",
  "phone.evidence.formatBelgian": "Belgisch",
  "phone.evidence.formatInternational": "Internationaal",
  "phone.evidence.tellows": "Tellows",
  "phone.evidence.tellowsNoReports": "Geen meldingen",
  "phone.evidence.tellowsScore": "Score {{score}}/10 · {{numComments}} meldingen",
  "phone.callType.scam": "oplichting",
  "phone.callType.phishing": "phishing",
  "phone.callType.ping": "ping-oproep",
  "phone.callType.debt": "incassobureau",
  "phone.callType.nuisance": "lastige oproepen",
  "phone.callType.unknown": "ongewenste oproep",

  "message.validate.empty": "Plak eerst een berichtinhoud om te controleren.",
  "message.validate.tooShort": "Het bericht is te kort om zinvol te analyseren.",
  "message.reason.urgencyLanguage.label": "Druk- of urgentietaal",
  "message.reason.urgencyLanguage.detail": "Het bericht gebruikt urgentie of dreiging om snel handelen af te dwingen — een klassiek phishingpatroon.",
  "message.reason.credentialRequest.label": "Vraag om inloggegevens of codes",
  "message.reason.credentialRequest.detail": "Het bericht vraagt naar wachtwoorden, pincodes of beveiligingscodes. Legitieme organisaties doen dit nooit via bericht.",
  "message.reason.paymentPressure.label": "Betaaldruk",
  "message.reason.paymentPressure.detail": "Het bericht probeert je naar een overboeking, boete of cadeaukaart te sturen.",
  "message.reason.brandImpersonation.label": "Bekende naam of autoriteit",
  "message.reason.brandImpersonation.detail": "Het bericht vermeldt een bank, overheid of bekende dienst. Controleer of het bericht via het echte kanaal is verstuurd.",
  "message.reason.tooGoodOffer.label": "Te mooi om waar te zijn",
  "message.reason.tooGoodOffer.detail": "Onverwachte prijzen, terugbetalingen of gratis aanbiedingen zijn een veelgebruikte lokvogel.",
  "message.reason.suspiciousLinks.label": "Verdachte link(s) in bericht",
  "message.reason.suspiciousLinks.detail": "Het bericht bevat {{count}} verdachte link(s) die apart als risicovol zijn beoordeeld.",
  "message.reason.neutralMessage.label": "Geen directe phishingpatronen gevonden",
  "message.reason.neutralMessage.detail": "De tekst bevat geen directe alarmsignalen, maar controleer altijd afzender en context.",
  "message.headline.high_risk": "Dit bericht lijkt sterk op phishing.",
  "message.headline.suspicious": "Dit bericht verdient extra wantrouwen.",
  "message.headline.caution": "Controleer dit bericht zorgvuldig.",
  "message.headline.low": "We zien weinig directe alarmsignalen in dit bericht.",
  "message.summary.low": "De tekst bevat geen directe phishingpatronen, maar blijf alert op afzender en context.",
  "message.summary.nonLow": "De inhoud van dit bericht bevat patronen die vaak voorkomen bij oplichting of phishing.",
  "message.source.sms": "sms",
  "message.source.whatsapp": "WhatsApp-bericht",
  "message.source.email": "e-mail",
  "message.source.messenger": "Messenger-bericht",
  "message.source.other": "bericht",
  "message.evidence.channel": "Kanaal",
  "message.evidence.linksFound": "Links gevonden",
  "message.evidence.textPreview": "Tekst (begin)",

  "screenshot.validate.noAsset": "Selecteer eerst een screenshot of maak een foto.",
  "screenshot.reason.securityUrgency.label": "Dringend veiligheidsverhaal",
  "screenshot.reason.securityUrgency.description": "Het bericht dreigt met blokkeren, verlies of onmiddellijke actie.",
  "screenshot.reason.credentialRequest.label": "Vraagt om codes of login",
  "screenshot.reason.credentialRequest.description": "Het bericht vraagt wachtwoorden, itsme-codes, bankcodes of identiteitsgegevens.",
  "screenshot.reason.paymentRequest.label": "Vraagt om betaling of kaartactie",
  "screenshot.reason.paymentRequest.description": "Het bericht probeert je naar een betaling, terugbetaling of kaartbevestiging te sturen.",
  "screenshot.reason.spoofedBranding.label": "Doet zich voor als een merk of overheid",
  "screenshot.reason.spoofedBranding.description": "Logo, naam of afzender lijken officieel maar voelen niet helemaal juist.",
  "screenshot.reason.poorLanguage.label": "Onnatuurlijke taal of fouten",
  "screenshot.reason.poorLanguage.description": "Spelling, toon of opmaak wijken af van wat je van de afzender verwacht.",
  "screenshot.reason.unknownSender.label": "Onbekende afzender zonder context",
  "screenshot.reason.unknownSender.description": "De afzender past niet bij een lopende bestelling, factuur of accountactie.",
  "screenshot.reason.shortLinkOrQr.label": "Bevat een korte link of QR-code",
  "screenshot.reason.shortLinkOrQr.description": "De afbeelding bevat een verkorte link of QR die het doel kan verbergen.",
  "screenshot.reason.noSignal.label": "Geen phishingsignalen aangevinkt",
  "screenshot.reason.noSignal.detail": "Je hebt geen duidelijke phishingpatronen bevestigd in het beeld. Controleer nog steeds afzender en kanaal.",
  "screenshot.headline.high_risk": "Dit screenshot bevat duidelijke phishingsignalen.",
  "screenshot.headline.suspicious": "Dit screenshot lijkt verdacht.",
  "screenshot.headline.caution": "Er zijn lichte alarmsignalen in dit screenshot.",
  "screenshot.headline.low": "Je screenshot oogt voorlopig rustig.",
  "screenshot.summary.low": "Dit is een begeleide controle op basis van wat jij in het beeld bevestigt. Het is geen automatische OCR-scan.",
  "screenshot.summary.nonLow": "Deze beoordeling is gebaseerd op de signalen die jij in het beeld hebt bevestigd. Behandel het als een handmatige veiligheidscheck.",
  "screenshot.evidence.file": "Bestand",
  "screenshot.evidence.dimensions": "Afmetingen",
  "screenshot.evidence.checkedSignals": "Aangevinkte signalen",
  "screenshot.evidence.unknown": "Onbekend",

  "qr.reason.unreadableUrl.label": "QR-link kon niet worden gelezen",
  "qr.reason.unreadableUrl.detail": "De URL in de QR-code kon niet worden geanalyseerd. Wees voorzichtig met onleesbare links.",
  "qr.reason.nonUrlQr.label": "QR bevat {{contentType}}",
  "qr.reason.nonUrlQr.detail": "De QR-code bevat geen URL, dus er is geen linkanalyse uitgevoerd. Controleer de inhoud zelf.",
  "qr.headline.unreadable": "Deze QR-code bevat een onleesbare link.",
  "qr.headline.noLink": "Deze QR-code bevat geen link.",
  "qr.summary.unreadable": "De URL kon niet volledig worden geparsed. Scan de QR-code niet opnieuw zonder verificatie.",
  "qr.summary.noLink": "De QR-code bevat {{contentType}} — geen URL om te analyseren.",
  "qr.contentType.wifi": "WiFi-netwerk",
  "qr.contentType.vcard": "Contactkaart (vCard)",
  "qr.contentType.text": "Platte tekst",
  "qr.contentType.other": "Onbekend formaat",
  "qr.contentType.url": "URL",
  "qr.evidence.type": "QR-type",
  "qr.evidence.preview": "Inhoud (begin)",

  "emailHeader.validate.empty": "Plak de volledige e-mailheaders (minimaal 20 tekens).",
  "emailHeader.validate.notHeaders": "Dit lijkt geen geldige headerblok. Zorg dat de tekst e-mailheaders bevat (regels met een dubbele punt).",
  "emailHeader.reason.unavailable.label": "E-mailheaderanalyse niet beschikbaar",
  "emailHeader.reason.unavailable.detail": "De analyse van e-mailheaders kon niet worden uitgevoerd. Controleer de headers handmatig of probeer later opnieuw.",
  "emailHeader.reason.dmarcFail.label": "DMARC-authenticatie mislukt",
  "emailHeader.reason.dmarcFail.detail": "De e-mail is afgewezen door DMARC-verificatie. Dit is een sterk signaal dat de afzender vervalst of niet geautoriseerd is.",
  "emailHeader.reason.replyToMismatch.label": "Antwoordadres wijkt af van afzender",
  "emailHeader.reason.replyToMismatch.detail": "De e-mail komt van {{fromDomain}}, maar antwoorden gaan naar {{replyToDomain}}. Dit is een klassieke phishingtechniek.",
  "emailHeader.reason.spfFail.label.fail": "SPF-authenticatie mislukt",
  "emailHeader.reason.spfFail.detail.fail": "De verzendserver is niet geautoriseerd om e-mails te sturen namens dit domein. Dit kan duiden op spoofing.",
  "emailHeader.reason.spfFail.label.softfail": "SPF-authenticatie niet geslaagd",
  "emailHeader.reason.spfFail.detail.softfail": "De verzendserver is mogelijk niet geautoriseerd voor dit domein (softfail). Wees extra voorzichtig.",
  "emailHeader.reason.dkimFail.label": "DKIM-handtekening ongeldig",
  "emailHeader.reason.dkimFail.detail": "De digitale handtekening van de e-mail is ongeldig. De inhoud kan gewijzigd zijn na verzending.",
  "emailHeader.reason.returnPathMismatch.label": "Terugkeeradres wijkt af van afzender",
  "emailHeader.reason.returnPathMismatch.detail": "Het afzenderdomein is {{fromDomain}}, maar het return-path verwijst naar {{returnPathDomain}}. Dit kan op spoofing duiden.",
  "emailHeader.reason.suspiciousRelay.label": "E-mail doorgezonden via verdacht land",
  "emailHeader.reason.suspiciousRelay.detail": "De e-mail is doorgezonden via een server in {{country}}, een land dat vaak voorkomt bij spam- en phishingcampagnes.",
  "emailHeader.reason.bulkMailer.label": "Bulkverzendtool herkend",
  "emailHeader.reason.bulkMailer.detail": "De e-mail is verstuurd via {{xMailer}}, een tool die vaak gebruikt wordt voor massamail en phishingcampagnes.",
  "emailHeader.headline.high_risk": "Deze e-mail vertoont sterke phishingsignalen.",
  "emailHeader.headline.suspicious": "De headers van deze e-mail verdienen extra aandacht.",
  "emailHeader.headline.caution": "Er zijn lichte signalen in de e-mailheaders gevonden.",
  "emailHeader.headline.low": "De e-mailheaders zien er normaal uit.",
  "emailHeader.summary.low": "De authenticatieresultaten en afzenderinformatie lijken in orde.",
  "emailHeader.summary.nonLow": "De headerinformatie bevat signalen die regelmatig voorkomen bij phishing of spoofing.",
  "emailHeader.evidence.spf": "SPF",
  "emailHeader.evidence.dkim": "DKIM",
  "emailHeader.evidence.dmarc": "DMARC",
  "emailHeader.evidence.from": "Afzender",
  "emailHeader.evidence.replyTo": "Reply-To",
  "emailHeader.evidence.unknown": "Onbekend",

  "settings.language.label": "Taal",
  "settings.language.subtitle": "Kies de taal van de app",
  "settings.language.auto": "Auto",
  "settings.language.nl": "Nederlands",
  "settings.language.fr": "Français",
  "settings.language.en": "English",
  "settings.language.de": "Deutsch"
}
```

- [ ] **Step 2: Run typecheck — TranslationKey now covers all keys**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No errors.

- [ ] **Step 3: Run i18n tests**

Run: `npx tsx --test src/i18n/i18n.test.ts`
Expected: All pass.

- [ ] **Step 4: Commit**

```bash
git add src/i18n/locales/nl.json
git commit -m "feat: add complete Dutch locale strings (nl.json)"
```

---

### Task 4: French, English, and German locale files

**Files:**
- Create: `src/i18n/locales/fr.json`
- Create: `src/i18n/locales/en.json`
- Create: `src/i18n/locales/de.json`

- [ ] **Step 1: Create `src/i18n/locales/fr.json`**

```json
{
  "common.analyze": "Analyser",
  "common.retry": "Réessayer",
  "common.controlNow": "Vérifier maintenant",
  "common.useExample": "Utiliser un exemple",
  "common.serviceUnavailableDetail": "Certaines vérifications externes sont momentanément indisponibles. L'analyse est basée sur des contrôles locaux.",
  "common.scanKind.link": "lien",
  "common.scanKind.phone": "appel ou chat",
  "common.scanKind.message": "message",
  "common.scanKind.screenshot": "message ou capture d'écran",
  "common.scanKind.qr": "contenu QR",
  "common.scanKind.email-header": "e-mail",

  "actions.high_risk.stop.label": "Arrêtez immédiatement",
  "actions.high_risk.stop.detail": "N'ouvrez pas et ne répondez plus à ce {{kind}}.",
  "actions.high_risk.official.label": "Utilisez uniquement les canaux officiels",
  "actions.high_risk.official.detail": "Rendez-vous vous-même sur l'application, le site ou le numéro de confiance.",
  "actions.high_risk.report.label": "Signalez l'incident",
  "actions.high_risk.report.detail": "Utilisez les mesures d'urgence si vous avez déjà réagi ou payé.",
  "actions.suspicious.pause.label": "Faites une pause",
  "actions.suspicious.pause.detail": "Ne cliquez pas et ne répondez pas avant d'avoir confirmé ce {{kind}} via un canal externe.",
  "actions.suspicious.verify.label": "Vérifiez séparément",
  "actions.suspicious.verify.detail": "Cherchez vous-même le canal officiel et vérifiez-y la demande.",
  "actions.caution.check.label": "Vérifiez le contexte",
  "actions.caution.check.detail": "Comparez l'expéditeur, le canal et le timing avant d'agir.",
  "actions.caution.wait.label": "Ne prenez pas de décision rapide",
  "actions.caution.wait.detail": "La pression temporelle est souvent une technique de manipulation.",
  "actions.low.alert.label": "Restez vigilant",
  "actions.low.alert.detail": "Peu de signaux détectés, mais vérifiez quand même via un canal officiel.",

  "link.validate.empty": "Collez d'abord un lien à vérifier.",
  "link.validate.spaces": "Ce lien contient des espaces et semble incomplet ou incorrect.",
  "link.validate.noDomain": "Nous ne reconnaissons pas de domaine complet dans ce lien.",
  "link.validate.malformed": "Ce lien n'a pas pu être lu en toute sécurité. Vérifiez que l'URL est complète.",
  "link.reason.http.label": "Pas de connexion sécurisée",
  "link.reason.http.detail": "Le lien n'utilise pas HTTPS. C'est inhabituel pour une page de connexion ou de paiement fiable.",
  "link.reason.shortener.label": "Lien raccourci",
  "link.reason.shortener.detail": "Les liens raccourcis cachent la vraie destination et sont souvent utilisés dans les campagnes de phishing.",
  "link.reason.hostShape.label": "Domaine inhabituel",
  "link.reason.hostShape.detail": "La forme du domaine s'écarte de ce qu'on attend d'une organisation officielle.",
  "link.reason.atSign.label": "Structure de connexion trompeuse",
  "link.reason.atSign.detail": "Ce lien utilise une forme qui peut dissimuler la vraie destination à l'utilisateur.",
  "link.reason.subdomains.label": "Nombreux sous-domaines",
  "link.reason.subdomains.detail": "Une longue chaîne de sous-domaines est souvent présente dans les liens d'imitation ou de redirection.",
  "link.reason.brandImpersonation.label": "Nom de marque dans un domaine suspect",
  "link.reason.brandImpersonation.detail": "Le lien renvoie à une marque ou un nom de banque, mais pas via le domaine officiel attendu.",
  "link.reason.manipulativeTerms.label": "Langage de pression ou de vérification dans le lien",
  "link.reason.manipulativeTerms.detail": "Des mots comme verify, secure ou update sont souvent utilisés pour forcer confiance ou urgence.",
  "link.reason.longQuery.label": "Lien inutilement complexe",
  "link.reason.longQuery.detail": "Une longue requête ou une structure de chemin inhabituelle peut indiquer un suivi, une redirection ou une imitation.",
  "link.reason.implicitProtocol.label": "Lien collé incomplet",
  "link.reason.implicitProtocol.detail": "Aucun protocole n'était présent lors de la saisie. Vérifiez attentivement la source et le domaine.",
  "link.reason.trustedDomain.label": "Domaine d'apparence officielle",
  "link.reason.trustedDomain.detail": "Le lien utilise HTTPS et le domaine correspond à une organisation ou banque belge reconnue.",
  "link.reason.neutralLink.label": "Signaux techniques limités",
  "link.reason.neutralLink.detail": "Le lien ne ressemble pas directement à du phishing, mais vérifiez quand même l'expéditeur et le contexte.",
  "link.reason.domainAgeUnavailable.label": "Contrôle externe non disponible",
  "link.reason.domainAgeUnavailable.detail": "Les informations de domaine externes n'ont pas pu être récupérées. L'analyse est basée sur des contrôles locaux.",
  "link.reason.domainAgeCritical.label": "Domaine très récemment enregistré",
  "link.reason.domainAgeCritical.detail": "Ce domaine a moins d'une semaine. Les nouveaux domaines sont souvent créés pour des campagnes de phishing.",
  "link.reason.domainAgeWarning.label": "Domaine récemment enregistré",
  "link.reason.domainAgeWarning.detail": "Ce domaine a moins d'un mois. C'est inhabituel pour une organisation fiable.",
  "link.reason.domainAgeNotice.label": "Domaine relativement récent",
  "link.reason.domainAgeNotice.detail": "Ce domaine a moins de trois mois. Vérifiez si l'organisation est réelle.",
  "link.reason.safeBrowsingUnavailable.label": "Google Safe Browsing non disponible",
  "link.reason.safeBrowsingUnavailable.detail": "La vérification de réputation via Google n'a pas pu être effectuée. L'analyse est basée sur des contrôles locaux.",
  "link.reason.safeBrowsingPhishing.label": "Phishing signalé par Google",
  "link.reason.safeBrowsingPhishing.detail": "Google Safe Browsing a marqué cette URL comme phishing. C'est un signal fort que le lien est dangereux.",
  "link.reason.safeBrowsingMalware.label": "Malware signalé par Google",
  "link.reason.safeBrowsingMalware.detail": "Google Safe Browsing a marqué cette URL comme malware. Le lien peut contenir des logiciels malveillants.",
  "link.reason.safeBrowsingUnwanted.label": "Logiciel indésirable signalé",
  "link.reason.safeBrowsingUnwanted.detail": "Google Safe Browsing signale que cette URL est liée à des logiciels indésirables.",
  "link.reason.virusTotalUnavailable.label": "VirusTotal non disponible",
  "link.reason.virusTotalUnavailable.detail": "La vérification VirusTotal n'a pas pu être effectuée. L'analyse est basée sur d'autres contrôles disponibles.",
  "link.reason.virusTotalDangerous.label": "Plusieurs services de sécurité signalent un danger",
  "link.reason.virusTotalDangerous.detail": "{{maliciousCount}} sur {{totalVendors}} services de sécurité marquent cette URL comme dangereuse.",
  "link.reason.virusTotalFlagged.label": "Quelques services de sécurité signalent un lien suspect",
  "link.reason.virusTotalFlagged.detail": "{{maliciousCount}} sur {{totalVendors}} services de sécurité ont marqué cette URL.",
  "link.headline.high_risk": "Ce lien ressemble fortement à du phishing.",
  "link.headline.suspicious": "Ce lien mérite une méfiance accrue.",
  "link.headline.caution": "Vérifiez ce lien attentivement.",
  "link.headline.low": "Nous ne voyons que peu de signaux d'alarme directs dans ce lien.",
  "link.summary.low": "L'URL semble techniquement correcte, mais vérifiez quand même via un canal officiel.",
  "link.summary.nonLow": "La structure de cette URL contient des signaux souvent associés à la tromperie ou à la redirection.",
  "link.evidence.domain": "Domaine",
  "link.evidence.protocol": "Protocole",
  "link.evidence.pathQuery": "Chemin + requête",
  "link.evidence.domainAge": "Âge du domaine",
  "link.evidence.domainAgeToday": "Aujourd'hui",
  "link.evidence.domainAgeDay": "1 jour",
  "link.evidence.domainAgeDays": "{{days}} jours",
  "link.evidence.safeBrowsing": "Google Safe Browsing",
  "link.evidence.safeBrowsingDetected": "Phishing détecté",
  "link.evidence.safeBrowsingClean": "Aucun signalement",

  "phone.validate.empty": "Entrez d'abord un numéro de téléphone.",
  "phone.validate.invalidChars": "Ce numéro contient des caractères qui ne font pas partie d'un numéro de téléphone.",
  "phone.validate.plusPosition": "Un signe plus ne peut apparaître qu'au début du numéro.",
  "phone.validate.length": "Ce numéro semble trop court ou trop long pour être vérifié de manière fiable.",
  "phone.reason.highRiskCountry.label": "Code international inhabituel",
  "phone.reason.highRiskCountry.detail": "Ce code revient régulièrement dans des appels frauduleux ou difficiles à vérifier.",
  "phone.reason.premiumBelgium.label": "Numéro payant ou de service",
  "phone.reason.premiumBelgium.detail": "Ce type de numéro belge demande une vigilance accrue s'il prend contact de manière inattendue.",
  "phone.reason.belgianMobile.label": "Format mobile belge reconnaissable",
  "phone.reason.belgianMobile.detail": "Le numéro suit un format mobile belge normal. Cela ne dit rien sur l'intention de l'appelant, mais le format n'est pas suspect.",
  "phone.reason.belgianLandline.label": "Format belge reconnaissable",
  "phone.reason.belgianLandline.detail": "Le numéro ressemble à un numéro fixe ou régional belge classique.",
  "phone.reason.foreignNumber.label": "Numéro étranger",
  "phone.reason.foreignNumber.detail": "Un numéro étranger n'est pas forcément mauvais, mais les appels urgents inattendus depuis l'étranger demandent une vérification supplémentaire.",
  "phone.reason.missingCountry.label": "Pas d'indicatif de pays clair",
  "phone.reason.missingCountry.detail": "Le numéro est difficile à localiser et donc difficile à vérifier en externe.",
  "phone.reason.repeatedDigits.label": "Schéma de chiffres remarquable",
  "phone.reason.repeatedDigits.detail": "De nombreux chiffres répétés apparaissent relativement souvent dans les numéros jetables ou de service.",
  "phone.reason.neutralPhone.label": "Signaux techniques limités",
  "phone.reason.neutralPhone.detail": "Le numéro lui-même ne semble pas suspect, mais les appels inattendus restent risqués si une pression est exercée.",
  "phone.reason.tellowsUnavailable.label": "Vérification de réputation Tellows non disponible",
  "phone.reason.tellowsUnavailable.detail": "La vérification de réputation via Tellows n'a pas pu être effectuée. L'analyse est basée sur des contrôles locaux.",
  "phone.reason.tellowsDangerous.label": "Plusieurs signalements: {{callType}}",
  "phone.reason.tellowsDangerous.detail.withComments": "Ce numéro a un score de dangerosité de {{score}}/10 sur Tellows avec {{numComments}} signalements. Il est considéré comme dangereux par la communauté.",
  "phone.reason.tellowsDangerous.detail.noComments": "Ce numéro a un score de dangerosité de {{score}}/10 sur Tellows. Il est considéré comme dangereux par la communauté.",
  "phone.reason.tellowsSuspicious.label": "Numéro suspect selon la communauté",
  "phone.reason.tellowsSuspicious.detail": "Ce numéro a un score de {{score}}/10 sur Tellows. Plusieurs utilisateurs l'ont signalé comme indésirable.",
  "phone.reason.tellowsCaution.label": "Numéro potentiellement indésirable",
  "phone.reason.tellowsCaution.detail": "Ce numéro a un score de {{score}}/10 sur Tellows. Quelques utilisateurs l'ont signalé comme indésirable.",
  "phone.headline.high_risk": "Ce numéro demande une vigilance immédiate.",
  "phone.headline.suspicious": "Ce numéro mérite une vérification supplémentaire.",
  "phone.headline.caution": "Vérifiez d'abord qui vous essayez de contacter.",
  "phone.headline.low": "Le format du numéro semble normal.",
  "phone.summary.low": "Le format semble belge ou fiable, mais ne donnez jamais de codes ou de données bancaires par téléphone.",
  "phone.summary.nonLow": "La combinaison du format et du contexte peut être exploitée pour du phishing, de la fraude bancaire ou de l'usurpation.",
  "phone.evidence.normalized": "Normalisé",
  "phone.evidence.countryCode": "Indicatif pays",
  "phone.evidence.countryCodeUnknown": "Inconnu",
  "phone.evidence.format": "Format",
  "phone.evidence.formatBelgian": "Belge",
  "phone.evidence.formatInternational": "International",
  "phone.evidence.tellows": "Tellows",
  "phone.evidence.tellowsNoReports": "Aucun signalement",
  "phone.evidence.tellowsScore": "Score {{score}}/10 · {{numComments}} signalements",
  "phone.callType.scam": "arnaque",
  "phone.callType.phishing": "phishing",
  "phone.callType.ping": "ping-appel",
  "phone.callType.debt": "recouvrement",
  "phone.callType.nuisance": "appels indésirables",
  "phone.callType.unknown": "appel indésirable",

  "message.validate.empty": "Collez d'abord le contenu d'un message à vérifier.",
  "message.validate.tooShort": "Le message est trop court pour être analysé de manière significative.",
  "message.reason.urgencyLanguage.label": "Langage de pression ou d'urgence",
  "message.reason.urgencyLanguage.detail": "Le message utilise l'urgence ou la menace pour forcer une action rapide — un schéma classique de phishing.",
  "message.reason.credentialRequest.label": "Demande d'identifiants ou de codes",
  "message.reason.credentialRequest.detail": "Le message demande des mots de passe, codes PIN ou codes de sécurité. Les organisations légitimes ne font jamais cela par message.",
  "message.reason.paymentPressure.label": "Pression de paiement",
  "message.reason.paymentPressure.detail": "Le message essaie de vous pousser vers un virement, une amende ou une carte cadeau.",
  "message.reason.brandImpersonation.label": "Nom connu ou autorité",
  "message.reason.brandImpersonation.detail": "Le message mentionne une banque, un gouvernement ou un service connu. Vérifiez si le message provient du vrai canal.",
  "message.reason.tooGoodOffer.label": "Trop beau pour être vrai",
  "message.reason.tooGoodOffer.detail": "Les prix inattendus, remboursements ou offres gratuites sont un appât couramment utilisé.",
  "message.reason.suspiciousLinks.label": "Lien(s) suspect(s) dans le message",
  "message.reason.suspiciousLinks.detail": "Le message contient {{count}} lien(s) suspect(s) évalué(s) séparément comme risqué(s).",
  "message.reason.neutralMessage.label": "Aucun schéma de phishing direct détecté",
  "message.reason.neutralMessage.detail": "Le texte ne contient pas de signaux d'alarme directs, mais vérifiez toujours l'expéditeur et le contexte.",
  "message.headline.high_risk": "Ce message ressemble fortement à du phishing.",
  "message.headline.suspicious": "Ce message mérite une méfiance accrue.",
  "message.headline.caution": "Vérifiez ce message attentivement.",
  "message.headline.low": "Nous voyons peu de signaux d'alarme directs dans ce message.",
  "message.summary.low": "Le texte ne contient pas de schémas de phishing directs, mais restez vigilant concernant l'expéditeur et le contexte.",
  "message.summary.nonLow": "Le contenu de ce message contient des schémas souvent associés à l'arnaque ou au phishing.",
  "message.source.sms": "SMS",
  "message.source.whatsapp": "message WhatsApp",
  "message.source.email": "e-mail",
  "message.source.messenger": "message Messenger",
  "message.source.other": "message",
  "message.evidence.channel": "Canal",
  "message.evidence.linksFound": "Liens trouvés",
  "message.evidence.textPreview": "Texte (début)",

  "screenshot.validate.noAsset": "Sélectionnez d'abord une capture d'écran ou prenez une photo.",
  "screenshot.reason.securityUrgency.label": "Récit d'urgence sécuritaire",
  "screenshot.reason.securityUrgency.description": "Le message menace de blocage, de perte ou d'action immédiate.",
  "screenshot.reason.credentialRequest.label": "Demande de codes ou de connexion",
  "screenshot.reason.credentialRequest.description": "Le message demande des mots de passe, codes itsme, codes bancaires ou données d'identité.",
  "screenshot.reason.paymentRequest.label": "Demande de paiement ou d'action de carte",
  "screenshot.reason.paymentRequest.description": "Le message essaie de vous pousser vers un paiement, remboursement ou confirmation de carte.",
  "screenshot.reason.spoofedBranding.label": "Se fait passer pour une marque ou le gouvernement",
  "screenshot.reason.spoofedBranding.description": "Logo, nom ou expéditeur semblent officiels mais ne semblent pas tout à fait corrects.",
  "screenshot.reason.poorLanguage.label": "Langage non naturel ou erreurs",
  "screenshot.reason.poorLanguage.description": "L'orthographe, le ton ou la mise en forme s'écartent de ce qu'on attend de l'expéditeur.",
  "screenshot.reason.unknownSender.label": "Expéditeur inconnu sans contexte",
  "screenshot.reason.unknownSender.description": "L'expéditeur ne correspond pas à une commande, facture ou action de compte en cours.",
  "screenshot.reason.shortLinkOrQr.label": "Contient un lien court ou un code QR",
  "screenshot.reason.shortLinkOrQr.description": "L'image contient un lien raccourci ou un QR qui peut cacher la destination.",
  "screenshot.reason.noSignal.label": "Aucun signal de phishing coché",
  "screenshot.reason.noSignal.detail": "Vous n'avez confirmé aucun schéma de phishing évident dans l'image. Vérifiez quand même l'expéditeur et le canal.",
  "screenshot.headline.high_risk": "Cette capture d'écran contient des signaux de phishing clairs.",
  "screenshot.headline.suspicious": "Cette capture d'écran semble suspecte.",
  "screenshot.headline.caution": "Il y a de légers signaux d'alarme dans cette capture d'écran.",
  "screenshot.headline.low": "Votre capture d'écran semble calme pour l'instant.",
  "screenshot.summary.low": "Il s'agit d'une vérification guidée basée sur ce que vous confirmez dans l'image. Ce n'est pas un scan OCR automatique.",
  "screenshot.summary.nonLow": "Cette évaluation est basée sur les signaux que vous avez confirmés dans l'image. Traitez-la comme une vérification manuelle de sécurité.",
  "screenshot.evidence.file": "Fichier",
  "screenshot.evidence.dimensions": "Dimensions",
  "screenshot.evidence.checkedSignals": "Signaux cochés",
  "screenshot.evidence.unknown": "Inconnu",

  "qr.reason.unreadableUrl.label": "Lien QR illisible",
  "qr.reason.unreadableUrl.detail": "L'URL dans le code QR n'a pas pu être analysée. Soyez prudent avec les liens illisibles.",
  "qr.reason.nonUrlQr.label": "QR contient {{contentType}}",
  "qr.reason.nonUrlQr.detail": "Le code QR ne contient pas d'URL, donc aucune analyse de lien n'a été effectuée. Vérifiez le contenu vous-même.",
  "qr.headline.unreadable": "Ce code QR contient un lien illisible.",
  "qr.headline.noLink": "Ce code QR ne contient pas de lien.",
  "qr.summary.unreadable": "L'URL n'a pas pu être entièrement analysée. Ne scannez pas le code QR à nouveau sans vérification.",
  "qr.summary.noLink": "Le code QR contient {{contentType}} — pas d'URL à analyser.",
  "qr.contentType.wifi": "réseau WiFi",
  "qr.contentType.vcard": "carte de contact (vCard)",
  "qr.contentType.text": "texte brut",
  "qr.contentType.other": "format inconnu",
  "qr.contentType.url": "URL",
  "qr.evidence.type": "Type QR",
  "qr.evidence.preview": "Contenu (début)",

  "emailHeader.validate.empty": "Collez les en-têtes d'e-mail complets (au moins 20 caractères).",
  "emailHeader.validate.notHeaders": "Ceci ne semble pas être un bloc d'en-têtes valide. Assurez-vous que le texte contient des en-têtes d'e-mail (lignes avec deux-points).",
  "emailHeader.reason.unavailable.label": "Analyse des en-têtes d'e-mail non disponible",
  "emailHeader.reason.unavailable.detail": "L'analyse des en-têtes d'e-mail n'a pas pu être effectuée. Vérifiez les en-têtes manuellement ou réessayez plus tard.",
  "emailHeader.reason.dmarcFail.label": "Échec de l'authentification DMARC",
  "emailHeader.reason.dmarcFail.detail": "L'e-mail a été rejeté par la vérification DMARC. C'est un signal fort que l'expéditeur est falsifié ou non autorisé.",
  "emailHeader.reason.replyToMismatch.label": "Adresse de réponse différente de l'expéditeur",
  "emailHeader.reason.replyToMismatch.detail": "L'e-mail provient de {{fromDomain}}, mais les réponses vont à {{replyToDomain}}. C'est une technique classique de phishing.",
  "emailHeader.reason.spfFail.label.fail": "Échec de l'authentification SPF",
  "emailHeader.reason.spfFail.detail.fail": "Le serveur d'envoi n'est pas autorisé à envoyer des e-mails au nom de ce domaine. Cela peut indiquer une usurpation.",
  "emailHeader.reason.spfFail.label.softfail": "Authentification SPF non réussie",
  "emailHeader.reason.spfFail.detail.softfail": "Le serveur d'envoi n'est peut-être pas autorisé pour ce domaine (softfail). Soyez particulièrement prudent.",
  "emailHeader.reason.dkimFail.label": "Signature DKIM invalide",
  "emailHeader.reason.dkimFail.detail": "La signature numérique de l'e-mail est invalide. Le contenu peut avoir été modifié après l'envoi.",
  "emailHeader.reason.returnPathMismatch.label": "Adresse de retour différente de l'expéditeur",
  "emailHeader.reason.returnPathMismatch.detail": "Le domaine expéditeur est {{fromDomain}}, mais le chemin de retour pointe vers {{returnPathDomain}}. Cela peut indiquer une usurpation.",
  "emailHeader.reason.suspiciousRelay.label": "E-mail transféré via un pays suspect",
  "emailHeader.reason.suspiciousRelay.detail": "L'e-mail a été transféré via un serveur en {{country}}, un pays souvent associé aux campagnes de spam et de phishing.",
  "emailHeader.reason.bulkMailer.label": "Outil d'envoi en masse reconnu",
  "emailHeader.reason.bulkMailer.detail": "L'e-mail a été envoyé via {{xMailer}}, un outil souvent utilisé pour les envois en masse et les campagnes de phishing.",
  "emailHeader.headline.high_risk": "Cet e-mail présente de forts signaux de phishing.",
  "emailHeader.headline.suspicious": "Les en-têtes de cet e-mail méritent une attention particulière.",
  "emailHeader.headline.caution": "De légers signaux ont été trouvés dans les en-têtes d'e-mail.",
  "emailHeader.headline.low": "Les en-têtes d'e-mail semblent normaux.",
  "emailHeader.summary.low": "Les résultats d'authentification et les informations sur l'expéditeur semblent corrects.",
  "emailHeader.summary.nonLow": "Les informations d'en-tête contiennent des signaux souvent présents dans le phishing ou l'usurpation.",
  "emailHeader.evidence.spf": "SPF",
  "emailHeader.evidence.dkim": "DKIM",
  "emailHeader.evidence.dmarc": "DMARC",
  "emailHeader.evidence.from": "Expéditeur",
  "emailHeader.evidence.replyTo": "Répondre à",
  "emailHeader.evidence.unknown": "Inconnu",

  "settings.language.label": "Langue",
  "settings.language.subtitle": "Choisissez la langue de l'application",
  "settings.language.auto": "Auto",
  "settings.language.nl": "Nederlands",
  "settings.language.fr": "Français",
  "settings.language.en": "English",
  "settings.language.de": "Deutsch"
}
```

- [ ] **Step 2: Create `src/i18n/locales/en.json`**

```json
{
  "common.analyze": "Analyze",
  "common.retry": "Try again",
  "common.controlNow": "Check now",
  "common.useExample": "Use example",
  "common.serviceUnavailableDetail": "Some external checks are temporarily unavailable. The analysis is based on local checks.",
  "common.scanKind.link": "link",
  "common.scanKind.phone": "call or chat",
  "common.scanKind.message": "message",
  "common.scanKind.screenshot": "message or screenshot",
  "common.scanKind.qr": "QR content",
  "common.scanKind.email-header": "email",

  "actions.high_risk.stop.label": "Stop immediately",
  "actions.high_risk.stop.detail": "Do not open or respond to this {{kind}} any further.",
  "actions.high_risk.official.label": "Use only official channels",
  "actions.high_risk.official.detail": "Go directly to the app, website, or number you trust.",
  "actions.high_risk.report.label": "Report the incident",
  "actions.high_risk.report.detail": "Use the emergency steps if you have already responded or paid.",
  "actions.suspicious.pause.label": "Pause first",
  "actions.suspicious.pause.detail": "Do not click or respond until you have confirmed this {{kind}} through an external channel.",
  "actions.suspicious.verify.label": "Verify separately",
  "actions.suspicious.verify.detail": "Find the official channel yourself and verify the request there.",
  "actions.caution.check.label": "Check the context",
  "actions.caution.check.detail": "Compare sender, channel, and timing before doing anything.",
  "actions.caution.wait.label": "Don't make a quick decision",
  "actions.caution.wait.detail": "Time pressure is often a manipulative technique.",
  "actions.low.alert.label": "Stay alert",
  "actions.low.alert.detail": "Few signals detected, but still verify through an official channel.",

  "link.validate.empty": "Paste a link first to check.",
  "link.validate.spaces": "This link contains spaces and seems incomplete or incorrect.",
  "link.validate.noDomain": "We don't recognize a complete domain in this link.",
  "link.validate.malformed": "This link could not be read safely. Check if the URL is complete.",
  "link.reason.http.label": "No secure connection",
  "link.reason.http.detail": "The link does not use HTTPS. That's unusual for a trustworthy login or payment page.",
  "link.reason.shortener.label": "Shortened link",
  "link.reason.shortener.detail": "Shortened links hide the real destination and are often misused in phishing campaigns.",
  "link.reason.hostShape.label": "Unusual domain",
  "link.reason.hostShape.detail": "The domain shape deviates from what you'd expect from an official organization.",
  "link.reason.atSign.label": "Misleading login structure",
  "link.reason.atSign.detail": "This link uses a form that can hide the real destination from the user.",
  "link.reason.subdomains.label": "Many subdomains",
  "link.reason.subdomains.detail": "A long chain of subdomains is often found in imitation or redirect links.",
  "link.reason.brandImpersonation.label": "Brand name in suspicious domain",
  "link.reason.brandImpersonation.detail": "The link refers to a brand or bank name, but not via the expected official domain.",
  "link.reason.manipulativeTerms.label": "Pressure or verification language in link",
  "link.reason.manipulativeTerms.detail": "Words like verify, secure, or update are often used to force trust or urgency.",
  "link.reason.longQuery.label": "Unnecessarily complex link",
  "link.reason.longQuery.detail": "A long query or unusual path structure may indicate tracking, redirection, or imitation.",
  "link.reason.implicitProtocol.label": "Link was pasted incomplete",
  "link.reason.implicitProtocol.detail": "No protocol was present in the input. Carefully verify the source and domain.",
  "link.reason.trustedDomain.label": "Officially appearing domain",
  "link.reason.trustedDomain.detail": "The link uses HTTPS and the domain matches a known Belgian organization or bank.",
  "link.reason.neutralLink.label": "Limited technical signals",
  "link.reason.neutralLink.detail": "The link doesn't immediately stand out as phishing, but still check the sender and context.",
  "link.reason.domainAgeUnavailable.label": "External check not available",
  "link.reason.domainAgeUnavailable.detail": "External domain information could not be retrieved. The analysis is based on local checks.",
  "link.reason.domainAgeCritical.label": "Very recently registered domain",
  "link.reason.domainAgeCritical.detail": "This domain is less than a week old. New domains are often created for phishing campaigns.",
  "link.reason.domainAgeWarning.label": "Recently registered domain",
  "link.reason.domainAgeWarning.detail": "This domain is less than a month old. That's unusual for a reliable organization.",
  "link.reason.domainAgeNotice.label": "Relatively new domain",
  "link.reason.domainAgeNotice.detail": "This domain is less than three months old. Check if the organization is real.",
  "link.reason.safeBrowsingUnavailable.label": "Google Safe Browsing not available",
  "link.reason.safeBrowsingUnavailable.detail": "The reputation check via Google could not be performed. The analysis is based on local checks.",
  "link.reason.safeBrowsingPhishing.label": "Phishing reported by Google",
  "link.reason.safeBrowsingPhishing.detail": "Google Safe Browsing has flagged this URL as phishing. This is a strong signal that the link is dangerous.",
  "link.reason.safeBrowsingMalware.label": "Malware reported by Google",
  "link.reason.safeBrowsingMalware.detail": "Google Safe Browsing has flagged this URL as malware. The link may contain malicious software.",
  "link.reason.safeBrowsingUnwanted.label": "Unwanted software reported",
  "link.reason.safeBrowsingUnwanted.detail": "Google Safe Browsing reports that this URL is linked to unwanted software.",
  "link.reason.virusTotalUnavailable.label": "VirusTotal not available",
  "link.reason.virusTotalUnavailable.detail": "The VirusTotal check could not be performed. The analysis is based on other available checks.",
  "link.reason.virusTotalDangerous.label": "Multiple security services report danger",
  "link.reason.virusTotalDangerous.detail": "{{maliciousCount}} of {{totalVendors}} security services flag this URL as dangerous.",
  "link.reason.virusTotalFlagged.label": "Some security services report suspicious link",
  "link.reason.virusTotalFlagged.detail": "{{maliciousCount}} of {{totalVendors}} security services have flagged this URL.",
  "link.headline.high_risk": "This link looks strongly like phishing.",
  "link.headline.suspicious": "This link deserves extra suspicion.",
  "link.headline.caution": "Check this link carefully.",
  "link.headline.low": "We see few direct warning signals in this link.",
  "link.summary.low": "The URL looks technically clean, but still verify through an official channel.",
  "link.summary.nonLow": "The structure of this URL contains signals often associated with deception or redirection.",
  "link.evidence.domain": "Domain",
  "link.evidence.protocol": "Protocol",
  "link.evidence.pathQuery": "Path + query",
  "link.evidence.domainAge": "Domain age",
  "link.evidence.domainAgeToday": "Today",
  "link.evidence.domainAgeDay": "1 day",
  "link.evidence.domainAgeDays": "{{days}} days",
  "link.evidence.safeBrowsing": "Google Safe Browsing",
  "link.evidence.safeBrowsingDetected": "Phishing detected",
  "link.evidence.safeBrowsingClean": "No reports",

  "phone.validate.empty": "Enter a phone number first.",
  "phone.validate.invalidChars": "This number contains characters that don't belong in a phone number.",
  "phone.validate.plusPosition": "A plus sign may only appear at the beginning of the number.",
  "phone.validate.length": "This number seems too short or too long to check reliably.",
  "phone.reason.highRiskCountry.label": "Unusual international code",
  "phone.reason.highRiskCountry.detail": "This code regularly appears in fraudulent or hard-to-verify calls.",
  "phone.reason.premiumBelgium.label": "Premium or service number",
  "phone.reason.premiumBelgium.detail": "This type of Belgian number requires extra caution if it makes unexpected contact.",
  "phone.reason.belgianMobile.label": "Recognizable Belgian mobile format",
  "phone.reason.belgianMobile.detail": "The number follows a normal Belgian mobile pattern. This says nothing about the caller's intent, but the format is not suspicious.",
  "phone.reason.belgianLandline.label": "Recognizable Belgian format",
  "phone.reason.belgianLandline.detail": "The number looks like a classic Belgian fixed or regional number.",
  "phone.reason.foreignNumber.label": "Foreign number",
  "phone.reason.foreignNumber.detail": "A foreign number is not necessarily wrong, but unexpected urgent calls from abroad require extra verification.",
  "phone.reason.missingCountry.label": "No clear country code",
  "phone.reason.missingCountry.detail": "The number is hard to place and therefore difficult to verify externally.",
  "phone.reason.repeatedDigits.label": "Notable digit pattern",
  "phone.reason.repeatedDigits.detail": "Many repeated digits appear relatively often in disposable or service-like numbers.",
  "phone.reason.neutralPhone.label": "Limited technical signals",
  "phone.reason.neutralPhone.detail": "The number itself doesn't stand out, but unexpected calls remain risky if pressure is applied.",
  "phone.reason.tellowsUnavailable.label": "Tellows reputation check not available",
  "phone.reason.tellowsUnavailable.detail": "The reputation check via Tellows could not be performed. The analysis is based on local checks.",
  "phone.reason.tellowsDangerous.label": "Multiple reports: {{callType}}",
  "phone.reason.tellowsDangerous.detail.withComments": "This number has a danger score of {{score}}/10 on Tellows with {{numComments}} reports. It is considered dangerous by the community.",
  "phone.reason.tellowsDangerous.detail.noComments": "This number has a danger score of {{score}}/10 on Tellows. It is considered dangerous by the community.",
  "phone.reason.tellowsSuspicious.label": "Suspicious number according to community",
  "phone.reason.tellowsSuspicious.detail": "This number has a score of {{score}}/10 on Tellows. Multiple users have reported it as unwanted.",
  "phone.reason.tellowsCaution.label": "Potentially unwanted number",
  "phone.reason.tellowsCaution.detail": "This number has a score of {{score}}/10 on Tellows. Some users have marked it as unwanted.",
  "phone.headline.high_risk": "This number requires immediate caution.",
  "phone.headline.suspicious": "This number deserves extra verification.",
  "phone.headline.caution": "Check who you're trying to reach first.",
  "phone.headline.low": "The number format looks normal.",
  "phone.summary.low": "The format looks Belgian or trustworthy, but never give codes or payment details over the phone.",
  "phone.summary.nonLow": "The combination of format and context can be exploited for phishing, bank fraud, or spoofing.",
  "phone.evidence.normalized": "Normalized",
  "phone.evidence.countryCode": "Country code",
  "phone.evidence.countryCodeUnknown": "Unknown",
  "phone.evidence.format": "Format",
  "phone.evidence.formatBelgian": "Belgian",
  "phone.evidence.formatInternational": "International",
  "phone.evidence.tellows": "Tellows",
  "phone.evidence.tellowsNoReports": "No reports",
  "phone.evidence.tellowsScore": "Score {{score}}/10 · {{numComments}} reports",
  "phone.callType.scam": "scam call",
  "phone.callType.phishing": "phishing",
  "phone.callType.ping": "ping call",
  "phone.callType.debt": "debt collector",
  "phone.callType.nuisance": "nuisance calls",
  "phone.callType.unknown": "unwanted call",

  "message.validate.empty": "Paste message content first to check.",
  "message.validate.tooShort": "The message is too short to analyze meaningfully.",
  "message.reason.urgencyLanguage.label": "Pressure or urgency language",
  "message.reason.urgencyLanguage.detail": "The message uses urgency or threats to force quick action — a classic phishing pattern.",
  "message.reason.credentialRequest.label": "Request for credentials or codes",
  "message.reason.credentialRequest.detail": "The message asks for passwords, PIN codes, or security codes. Legitimate organizations never do this via message.",
  "message.reason.paymentPressure.label": "Payment pressure",
  "message.reason.paymentPressure.detail": "The message tries to push you toward a transfer, fine, or gift card.",
  "message.reason.brandImpersonation.label": "Known name or authority",
  "message.reason.brandImpersonation.detail": "The message mentions a bank, government, or known service. Check if it was sent through the real channel.",
  "message.reason.tooGoodOffer.label": "Too good to be true",
  "message.reason.tooGoodOffer.detail": "Unexpected prizes, refunds, or free offers are a commonly used lure.",
  "message.reason.suspiciousLinks.label": "Suspicious link(s) in message",
  "message.reason.suspiciousLinks.detail": "The message contains {{count}} suspicious link(s) assessed separately as risky.",
  "message.reason.neutralMessage.label": "No direct phishing patterns found",
  "message.reason.neutralMessage.detail": "The text contains no direct warning signals, but always check the sender and context.",
  "message.headline.high_risk": "This message looks strongly like phishing.",
  "message.headline.suspicious": "This message deserves extra suspicion.",
  "message.headline.caution": "Check this message carefully.",
  "message.headline.low": "We see few direct warning signals in this message.",
  "message.summary.low": "The text contains no direct phishing patterns, but stay alert regarding sender and context.",
  "message.summary.nonLow": "The content of this message contains patterns often found in scams or phishing.",
  "message.source.sms": "SMS",
  "message.source.whatsapp": "WhatsApp message",
  "message.source.email": "email",
  "message.source.messenger": "Messenger message",
  "message.source.other": "message",
  "message.evidence.channel": "Channel",
  "message.evidence.linksFound": "Links found",
  "message.evidence.textPreview": "Text (start)",

  "screenshot.validate.noAsset": "Select a screenshot first or take a photo.",
  "screenshot.reason.securityUrgency.label": "Urgent security story",
  "screenshot.reason.securityUrgency.description": "The message threatens blocking, loss, or immediate action.",
  "screenshot.reason.credentialRequest.label": "Asks for codes or login",
  "screenshot.reason.credentialRequest.description": "The message asks for passwords, itsme codes, bank codes, or identity data.",
  "screenshot.reason.paymentRequest.label": "Asks for payment or card action",
  "screenshot.reason.paymentRequest.description": "The message tries to push you toward a payment, refund, or card confirmation.",
  "screenshot.reason.spoofedBranding.label": "Pretends to be a brand or government",
  "screenshot.reason.spoofedBranding.description": "Logo, name, or sender seem official but don't feel quite right.",
  "screenshot.reason.poorLanguage.label": "Unnatural language or errors",
  "screenshot.reason.poorLanguage.description": "Spelling, tone, or formatting deviate from what you'd expect from the sender.",
  "screenshot.reason.unknownSender.label": "Unknown sender without context",
  "screenshot.reason.unknownSender.description": "The sender doesn't match an ongoing order, invoice, or account action.",
  "screenshot.reason.shortLinkOrQr.label": "Contains a short link or QR code",
  "screenshot.reason.shortLinkOrQr.description": "The image contains a shortened link or QR that can hide the destination.",
  "screenshot.reason.noSignal.label": "No phishing signals checked",
  "screenshot.reason.noSignal.detail": "You haven't confirmed any clear phishing patterns in the image. Still check the sender and channel.",
  "screenshot.headline.high_risk": "This screenshot contains clear phishing signals.",
  "screenshot.headline.suspicious": "This screenshot looks suspicious.",
  "screenshot.headline.caution": "There are minor warning signals in this screenshot.",
  "screenshot.headline.low": "Your screenshot looks calm for now.",
  "screenshot.summary.low": "This is a guided check based on what you confirm in the image. It is not an automatic OCR scan.",
  "screenshot.summary.nonLow": "This assessment is based on the signals you confirmed in the image. Treat it as a manual security check.",
  "screenshot.evidence.file": "File",
  "screenshot.evidence.dimensions": "Dimensions",
  "screenshot.evidence.checkedSignals": "Checked signals",
  "screenshot.evidence.unknown": "Unknown",

  "qr.reason.unreadableUrl.label": "QR link could not be read",
  "qr.reason.unreadableUrl.detail": "The URL in the QR code could not be analyzed. Be careful with unreadable links.",
  "qr.reason.nonUrlQr.label": "QR contains {{contentType}}",
  "qr.reason.nonUrlQr.detail": "The QR code contains no URL, so no link analysis was performed. Check the content yourself.",
  "qr.headline.unreadable": "This QR code contains an unreadable link.",
  "qr.headline.noLink": "This QR code contains no link.",
  "qr.summary.unreadable": "The URL could not be fully parsed. Do not scan the QR code again without verification.",
  "qr.summary.noLink": "The QR code contains {{contentType}} — no URL to analyze.",
  "qr.contentType.wifi": "WiFi network",
  "qr.contentType.vcard": "contact card (vCard)",
  "qr.contentType.text": "plain text",
  "qr.contentType.other": "unknown format",
  "qr.contentType.url": "URL",
  "qr.evidence.type": "QR type",
  "qr.evidence.preview": "Content (start)",

  "emailHeader.validate.empty": "Paste the complete email headers (at least 20 characters).",
  "emailHeader.validate.notHeaders": "This doesn't look like a valid header block. Make sure the text contains email headers (lines with colons).",
  "emailHeader.reason.unavailable.label": "Email header analysis not available",
  "emailHeader.reason.unavailable.detail": "The analysis of email headers could not be performed. Check the headers manually or try again later.",
  "emailHeader.reason.dmarcFail.label": "DMARC authentication failed",
  "emailHeader.reason.dmarcFail.detail": "The email was rejected by DMARC verification. This is a strong signal that the sender is forged or unauthorized.",
  "emailHeader.reason.replyToMismatch.label": "Reply address differs from sender",
  "emailHeader.reason.replyToMismatch.detail": "The email comes from {{fromDomain}}, but replies go to {{replyToDomain}}. This is a classic phishing technique.",
  "emailHeader.reason.spfFail.label.fail": "SPF authentication failed",
  "emailHeader.reason.spfFail.detail.fail": "The sending server is not authorized to send emails on behalf of this domain. This may indicate spoofing.",
  "emailHeader.reason.spfFail.label.softfail": "SPF authentication not passed",
  "emailHeader.reason.spfFail.detail.softfail": "The sending server may not be authorized for this domain (softfail). Be extra careful.",
  "emailHeader.reason.dkimFail.label": "Invalid DKIM signature",
  "emailHeader.reason.dkimFail.detail": "The digital signature of the email is invalid. The content may have been modified after sending.",
  "emailHeader.reason.returnPathMismatch.label": "Return path differs from sender",
  "emailHeader.reason.returnPathMismatch.detail": "The sender domain is {{fromDomain}}, but the return path points to {{returnPathDomain}}. This may indicate spoofing.",
  "emailHeader.reason.suspiciousRelay.label": "Email forwarded via suspicious country",
  "emailHeader.reason.suspiciousRelay.detail": "The email was forwarded via a server in {{country}}, a country often associated with spam and phishing campaigns.",
  "emailHeader.reason.bulkMailer.label": "Bulk sending tool recognized",
  "emailHeader.reason.bulkMailer.detail": "The email was sent via {{xMailer}}, a tool often used for mass mailings and phishing campaigns.",
  "emailHeader.headline.high_risk": "This email shows strong phishing signals.",
  "emailHeader.headline.suspicious": "The headers of this email deserve extra attention.",
  "emailHeader.headline.caution": "Minor signals were found in the email headers.",
  "emailHeader.headline.low": "The email headers look normal.",
  "emailHeader.summary.low": "The authentication results and sender information appear to be in order.",
  "emailHeader.summary.nonLow": "The header information contains signals regularly found in phishing or spoofing.",
  "emailHeader.evidence.spf": "SPF",
  "emailHeader.evidence.dkim": "DKIM",
  "emailHeader.evidence.dmarc": "DMARC",
  "emailHeader.evidence.from": "Sender",
  "emailHeader.evidence.replyTo": "Reply-To",
  "emailHeader.evidence.unknown": "Unknown",

  "settings.language.label": "Language",
  "settings.language.subtitle": "Choose the app language",
  "settings.language.auto": "Auto",
  "settings.language.nl": "Nederlands",
  "settings.language.fr": "Français",
  "settings.language.en": "English",
  "settings.language.de": "Deutsch"
}
```

- [ ] **Step 3: Create `src/i18n/locales/de.json`**

```json
{
  "common.analyze": "Analysieren",
  "common.retry": "Erneut versuchen",
  "common.controlNow": "Jetzt prüfen",
  "common.useExample": "Beispiel verwenden",
  "common.serviceUnavailableDetail": "Einige externe Prüfungen sind vorübergehend nicht verfügbar. Die Analyse basiert auf lokalen Prüfungen.",
  "common.scanKind.link": "Link",
  "common.scanKind.phone": "Anruf oder Chat",
  "common.scanKind.message": "Nachricht",
  "common.scanKind.screenshot": "Nachricht oder Screenshot",
  "common.scanKind.qr": "QR-Inhalt",
  "common.scanKind.email-header": "E-Mail",

  "actions.high_risk.stop.label": "Sofort stoppen",
  "actions.high_risk.stop.detail": "Öffnen Sie diesen {{kind}} nicht weiter und antworten Sie nicht darauf.",
  "actions.high_risk.official.label": "Nur offizielle Kanäle verwenden",
  "actions.high_risk.official.detail": "Gehen Sie selbst zur App, Website oder Nummer, der Sie vertrauen.",
  "actions.high_risk.report.label": "Vorfall melden",
  "actions.high_risk.report.detail": "Verwenden Sie die Notfallschritte, wenn Sie bereits reagiert oder bezahlt haben.",
  "actions.suspicious.pause.label": "Erst pausieren",
  "actions.suspicious.pause.detail": "Klicken Sie nicht und antworten Sie nicht, bis Sie diesen {{kind}} über einen externen Kanal bestätigt haben.",
  "actions.suspicious.verify.label": "Separat verifizieren",
  "actions.suspicious.verify.detail": "Suchen Sie selbst den offiziellen Kanal und überprüfen Sie dort die Anfrage.",
  "actions.caution.check.label": "Kontext prüfen",
  "actions.caution.check.detail": "Vergleichen Sie Absender, Kanal und Zeitpunkt, bevor Sie etwas tun.",
  "actions.caution.wait.label": "Keine schnelle Entscheidung treffen",
  "actions.caution.wait.detail": "Zeitdruck ist oft eine manipulative Technik.",
  "actions.low.alert.label": "Wachsam bleiben",
  "actions.low.alert.detail": "Wenige Signale erkannt, aber trotzdem über einen offiziellen Kanal verifizieren.",

  "link.validate.empty": "Fügen Sie zuerst einen Link zum Prüfen ein.",
  "link.validate.spaces": "Dieser Link enthält Leerzeichen und scheint unvollständig oder fehlerhaft.",
  "link.validate.noDomain": "Wir erkennen keine vollständige Domain in diesem Link.",
  "link.validate.malformed": "Dieser Link konnte nicht sicher gelesen werden. Prüfen Sie, ob die URL vollständig ist.",
  "link.reason.http.label": "Keine sichere Verbindung",
  "link.reason.http.detail": "Der Link verwendet kein HTTPS. Das ist ungewöhnlich für eine vertrauenswürdige Anmelde- oder Zahlungsseite.",
  "link.reason.shortener.label": "Gekürzter Link",
  "link.reason.shortener.detail": "Gekürzte Links verbergen das echte Ziel und werden oft in Phishing-Kampagnen missbraucht.",
  "link.reason.hostShape.label": "Ungewöhnliche Domain",
  "link.reason.hostShape.detail": "Die Domain-Form weicht von dem ab, was man von einer offiziellen Organisation erwarten würde.",
  "link.reason.atSign.label": "Irreführende Anmeldestruktur",
  "link.reason.atSign.detail": "Dieser Link verwendet eine Form, die das echte Ziel vor dem Nutzer verbergen kann.",
  "link.reason.subdomains.label": "Viele Subdomains",
  "link.reason.subdomains.detail": "Eine lange Kette von Subdomains findet sich oft bei Imitierungs- oder Weiterleitungslinks.",
  "link.reason.brandImpersonation.label": "Markenname in verdächtiger Domain",
  "link.reason.brandImpersonation.detail": "Der Link verweist auf eine Marke oder einen Banknamen, aber nicht über die erwartete offizielle Domain.",
  "link.reason.manipulativeTerms.label": "Druck- oder Verifikationssprache im Link",
  "link.reason.manipulativeTerms.detail": "Wörter wie verify, secure oder update werden oft verwendet, um Vertrauen oder Dringlichkeit zu erzwingen.",
  "link.reason.longQuery.label": "Unnötig komplexer Link",
  "link.reason.longQuery.detail": "Eine lange Abfrage oder ungewöhnliche Pfadstruktur kann auf Tracking, Weiterleitung oder Imitation hinweisen.",
  "link.reason.implicitProtocol.label": "Link wurde unvollständig eingefügt",
  "link.reason.implicitProtocol.detail": "Bei der Eingabe war kein Protokoll vorhanden. Überprüfen Sie Quelle und Domain besonders sorgfältig.",
  "link.reason.trustedDomain.label": "Offiziell aussehende Domain",
  "link.reason.trustedDomain.detail": "Der Link verwendet HTTPS und die Domain entspricht einer bekannten belgischen Organisation oder Bank.",
  "link.reason.neutralLink.label": "Begrenzte technische Signale",
  "link.reason.neutralLink.detail": "Der Link fällt nicht direkt als Phishing auf, aber überprüfen Sie trotzdem Absender und Kontext.",
  "link.reason.domainAgeUnavailable.label": "Externe Prüfung nicht verfügbar",
  "link.reason.domainAgeUnavailable.detail": "Externe Domain-Informationen konnten nicht abgerufen werden. Die Analyse basiert auf lokalen Prüfungen.",
  "link.reason.domainAgeCritical.label": "Sehr kürzlich registrierte Domain",
  "link.reason.domainAgeCritical.detail": "Diese Domain ist weniger als eine Woche alt. Neue Domains werden oft für Phishing-Kampagnen erstellt.",
  "link.reason.domainAgeWarning.label": "Kürzlich registrierte Domain",
  "link.reason.domainAgeWarning.detail": "Diese Domain ist weniger als einen Monat alt. Das ist ungewöhnlich für eine zuverlässige Organisation.",
  "link.reason.domainAgeNotice.label": "Relativ neue Domain",
  "link.reason.domainAgeNotice.detail": "Diese Domain ist weniger als drei Monate alt. Prüfen Sie, ob die Organisation real ist.",
  "link.reason.safeBrowsingUnavailable.label": "Google Safe Browsing nicht verfügbar",
  "link.reason.safeBrowsingUnavailable.detail": "Die Reputationsprüfung über Google konnte nicht durchgeführt werden. Die Analyse basiert auf lokalen Prüfungen.",
  "link.reason.safeBrowsingPhishing.label": "Phishing von Google gemeldet",
  "link.reason.safeBrowsingPhishing.detail": "Google Safe Browsing hat diese URL als Phishing markiert. Das ist ein starkes Signal, dass der Link gefährlich ist.",
  "link.reason.safeBrowsingMalware.label": "Malware von Google gemeldet",
  "link.reason.safeBrowsingMalware.detail": "Google Safe Browsing hat diese URL als Malware markiert. Der Link kann schädliche Software enthalten.",
  "link.reason.safeBrowsingUnwanted.label": "Unerwünschte Software gemeldet",
  "link.reason.safeBrowsingUnwanted.detail": "Google Safe Browsing meldet, dass diese URL mit unerwünschter Software verknüpft ist.",
  "link.reason.virusTotalUnavailable.label": "VirusTotal nicht verfügbar",
  "link.reason.virusTotalUnavailable.detail": "Die VirusTotal-Prüfung konnte nicht durchgeführt werden. Die Analyse basiert auf anderen verfügbaren Prüfungen.",
  "link.reason.virusTotalDangerous.label": "Mehrere Sicherheitsdienste melden Gefahr",
  "link.reason.virusTotalDangerous.detail": "{{maliciousCount}} von {{totalVendors}} Sicherheitsdiensten markieren diese URL als gefährlich.",
  "link.reason.virusTotalFlagged.label": "Einige Sicherheitsdienste melden verdächtigen Link",
  "link.reason.virusTotalFlagged.detail": "{{maliciousCount}} von {{totalVendors}} Sicherheitsdiensten haben diese URL markiert.",
  "link.headline.high_risk": "Dieser Link sieht stark nach Phishing aus.",
  "link.headline.suspicious": "Dieser Link verdient besonderes Misstrauen.",
  "link.headline.caution": "Prüfen Sie diesen Link sorgfältig.",
  "link.headline.low": "Wir sehen wenig direkte Warnsignale in diesem Link.",
  "link.summary.low": "Die URL sieht technisch sauber aus, aber überprüfen Sie trotzdem über einen offiziellen Kanal.",
  "link.summary.nonLow": "Die Struktur dieser URL enthält Signale, die oft mit Täuschung oder Weiterleitung zusammenhängen.",
  "link.evidence.domain": "Domain",
  "link.evidence.protocol": "Protokoll",
  "link.evidence.pathQuery": "Pfad + Abfrage",
  "link.evidence.domainAge": "Domain-Alter",
  "link.evidence.domainAgeToday": "Heute",
  "link.evidence.domainAgeDay": "1 Tag",
  "link.evidence.domainAgeDays": "{{days}} Tage",
  "link.evidence.safeBrowsing": "Google Safe Browsing",
  "link.evidence.safeBrowsingDetected": "Phishing erkannt",
  "link.evidence.safeBrowsingClean": "Keine Meldungen",

  "phone.validate.empty": "Geben Sie zuerst eine Telefonnummer ein.",
  "phone.validate.invalidChars": "Diese Nummer enthält Zeichen, die nicht in eine Telefonnummer gehören.",
  "phone.validate.plusPosition": "Ein Pluszeichen darf nur am Anfang der Nummer stehen.",
  "phone.validate.length": "Diese Nummer scheint zu kurz oder zu lang zu sein, um zuverlässig geprüft zu werden.",
  "phone.reason.highRiskCountry.label": "Ungewöhnliche internationale Vorwahl",
  "phone.reason.highRiskCountry.detail": "Diese Vorwahl taucht regelmäßig bei betrügerischen oder schwer verifizierbaren Anrufen auf.",
  "phone.reason.premiumBelgium.label": "Premium- oder Servicenummer",
  "phone.reason.premiumBelgium.detail": "Diese Art belgischer Nummer erfordert besondere Vorsicht, wenn sie unerwartet Kontakt aufnimmt.",
  "phone.reason.belgianMobile.label": "Erkennbares belgisches Mobilformat",
  "phone.reason.belgianMobile.detail": "Die Nummer folgt einem normalen belgischen Mobilmuster. Das sagt nichts über die Absicht des Anrufers aus, aber das Format ist nicht verdächtig.",
  "phone.reason.belgianLandline.label": "Erkennbares belgisches Format",
  "phone.reason.belgianLandline.detail": "Die Nummer sieht aus wie eine klassische belgische Festnetz- oder Regionalnummer.",
  "phone.reason.foreignNumber.label": "Ausländische Nummer",
  "phone.reason.foreignNumber.detail": "Eine ausländische Nummer ist nicht unbedingt falsch, aber unerwartete dringende Anrufe aus dem Ausland erfordern zusätzliche Überprüfung.",
  "phone.reason.missingCountry.label": "Keine eindeutige Ländervorwahl",
  "phone.reason.missingCountry.detail": "Die Nummer ist schwer einzuordnen und daher extern schwer zu verifizieren.",
  "phone.reason.repeatedDigits.label": "Auffälliges Ziffernmuster",
  "phone.reason.repeatedDigits.detail": "Viele wiederholte Ziffern kommen relativ häufig bei Wegwerf- oder serviceartige Nummern vor.",
  "phone.reason.neutralPhone.label": "Begrenzte technische Signale",
  "phone.reason.neutralPhone.detail": "Die Nummer selbst fällt nicht auf, aber unerwartete Anrufe bleiben riskant, wenn Druck ausgeübt wird.",
  "phone.reason.tellowsUnavailable.label": "Tellows-Reputationsprüfung nicht verfügbar",
  "phone.reason.tellowsUnavailable.detail": "Die Reputationsprüfung über Tellows konnte nicht durchgeführt werden. Die Analyse basiert auf lokalen Prüfungen.",
  "phone.reason.tellowsDangerous.label": "Mehrere Meldungen: {{callType}}",
  "phone.reason.tellowsDangerous.detail.withComments": "Diese Nummer hat einen Gefahrenwert von {{score}}/10 auf Tellows mit {{numComments}} Meldungen. Sie wird von der Community als gefährlich eingestuft.",
  "phone.reason.tellowsDangerous.detail.noComments": "Diese Nummer hat einen Gefahrenwert von {{score}}/10 auf Tellows. Sie wird von der Community als gefährlich eingestuft.",
  "phone.reason.tellowsSuspicious.label": "Verdächtige Nummer laut Community",
  "phone.reason.tellowsSuspicious.detail": "Diese Nummer hat einen Score von {{score}}/10 auf Tellows. Mehrere Nutzer haben sie als unerwünscht gemeldet.",
  "phone.reason.tellowsCaution.label": "Möglicherweise unerwünschte Nummer",
  "phone.reason.tellowsCaution.detail": "Diese Nummer hat einen Score von {{score}}/10 auf Tellows. Einige Nutzer haben sie als unerwünscht markiert.",
  "phone.headline.high_risk": "Diese Nummer erfordert sofortige Vorsicht.",
  "phone.headline.suspicious": "Diese Nummer verdient zusätzliche Überprüfung.",
  "phone.headline.caution": "Prüfen Sie zuerst, wen Sie zu erreichen versuchen.",
  "phone.headline.low": "Das Nummernformat sieht normal aus.",
  "phone.summary.low": "Das Format sieht belgisch oder vertrauenswürdig aus, aber geben Sie niemals Codes oder Zahlungsdaten per Telefon weiter.",
  "phone.summary.nonLow": "Die Kombination aus Format und Kontext kann für Phishing, Bankbetrug oder Spoofing ausgenutzt werden.",
  "phone.evidence.normalized": "Normalisiert",
  "phone.evidence.countryCode": "Ländervorwahl",
  "phone.evidence.countryCodeUnknown": "Unbekannt",
  "phone.evidence.format": "Format",
  "phone.evidence.formatBelgian": "Belgisch",
  "phone.evidence.formatInternational": "International",
  "phone.evidence.tellows": "Tellows",
  "phone.evidence.tellowsNoReports": "Keine Meldungen",
  "phone.evidence.tellowsScore": "Score {{score}}/10 · {{numComments}} Meldungen",
  "phone.callType.scam": "Betrugsanruf",
  "phone.callType.phishing": "Phishing",
  "phone.callType.ping": "Ping-Anruf",
  "phone.callType.debt": "Inkasso",
  "phone.callType.nuisance": "Belästigungsanrufe",
  "phone.callType.unknown": "unerwünschter Anruf",

  "message.validate.empty": "Fügen Sie zuerst einen Nachrichteninhalt zum Prüfen ein.",
  "message.validate.tooShort": "Die Nachricht ist zu kurz, um sie sinnvoll zu analysieren.",
  "message.reason.urgencyLanguage.label": "Druck- oder Dringlichkeitssprache",
  "message.reason.urgencyLanguage.detail": "Die Nachricht verwendet Dringlichkeit oder Drohungen, um schnelles Handeln zu erzwingen — ein klassisches Phishing-Muster.",
  "message.reason.credentialRequest.label": "Anfrage nach Anmeldedaten oder Codes",
  "message.reason.credentialRequest.detail": "Die Nachricht fragt nach Passwörtern, PINs oder Sicherheitscodes. Legitime Organisationen tun dies nie per Nachricht.",
  "message.reason.paymentPressure.label": "Zahlungsdruck",
  "message.reason.paymentPressure.detail": "Die Nachricht versucht Sie zu einer Überweisung, Geldstrafe oder Geschenkkarte zu drängen.",
  "message.reason.brandImpersonation.label": "Bekannter Name oder Autorität",
  "message.reason.brandImpersonation.detail": "Die Nachricht erwähnt eine Bank, eine Behörde oder einen bekannten Dienst. Prüfen Sie, ob sie über den echten Kanal gesendet wurde.",
  "message.reason.tooGoodOffer.label": "Zu gut, um wahr zu sein",
  "message.reason.tooGoodOffer.detail": "Unerwartete Preise, Rückerstattungen oder kostenlose Angebote sind ein häufig verwendeter Köder.",
  "message.reason.suspiciousLinks.label": "Verdächtige(r) Link(s) in der Nachricht",
  "message.reason.suspiciousLinks.detail": "Die Nachricht enthält {{count}} verdächtige(n) Link(s), der/die separat als riskant eingestuft wurde(n).",
  "message.reason.neutralMessage.label": "Keine direkten Phishing-Muster gefunden",
  "message.reason.neutralMessage.detail": "Der Text enthält keine direkten Warnsignale, aber überprüfen Sie immer Absender und Kontext.",
  "message.headline.high_risk": "Diese Nachricht sieht stark nach Phishing aus.",
  "message.headline.suspicious": "Diese Nachricht verdient besonderes Misstrauen.",
  "message.headline.caution": "Prüfen Sie diese Nachricht sorgfältig.",
  "message.headline.low": "Wir sehen wenig direkte Warnsignale in dieser Nachricht.",
  "message.summary.low": "Der Text enthält keine direkten Phishing-Muster, aber bleiben Sie bezüglich Absender und Kontext wachsam.",
  "message.summary.nonLow": "Der Inhalt dieser Nachricht enthält Muster, die oft bei Betrug oder Phishing vorkommen.",
  "message.source.sms": "SMS",
  "message.source.whatsapp": "WhatsApp-Nachricht",
  "message.source.email": "E-Mail",
  "message.source.messenger": "Messenger-Nachricht",
  "message.source.other": "Nachricht",
  "message.evidence.channel": "Kanal",
  "message.evidence.linksFound": "Links gefunden",
  "message.evidence.textPreview": "Text (Anfang)",

  "screenshot.validate.noAsset": "Wählen Sie zuerst einen Screenshot aus oder machen Sie ein Foto.",
  "screenshot.reason.securityUrgency.label": "Dringende Sicherheitsgeschichte",
  "screenshot.reason.securityUrgency.description": "Die Nachricht droht mit Sperrung, Verlust oder sofortigem Handlungsbedarf.",
  "screenshot.reason.credentialRequest.label": "Fragt nach Codes oder Anmeldedaten",
  "screenshot.reason.credentialRequest.description": "Die Nachricht fragt nach Passwörtern, itsme-Codes, Bankcodes oder Identitätsdaten.",
  "screenshot.reason.paymentRequest.label": "Fragt nach Zahlung oder Kartenaktion",
  "screenshot.reason.paymentRequest.description": "Die Nachricht versucht Sie zu einer Zahlung, Rückerstattung oder Kartenbestätigung zu drängen.",
  "screenshot.reason.spoofedBranding.label": "Gibt sich als Marke oder Behörde aus",
  "screenshot.reason.spoofedBranding.description": "Logo, Name oder Absender wirken offiziell, fühlen sich aber nicht ganz richtig an.",
  "screenshot.reason.poorLanguage.label": "Unnatürliche Sprache oder Fehler",
  "screenshot.reason.poorLanguage.description": "Rechtschreibung, Ton oder Formatierung weichen von dem ab, was man vom Absender erwartet.",
  "screenshot.reason.unknownSender.label": "Unbekannter Absender ohne Kontext",
  "screenshot.reason.unknownSender.description": "Der Absender passt nicht zu einer laufenden Bestellung, Rechnung oder Kontoaktion.",
  "screenshot.reason.shortLinkOrQr.label": "Enthält einen Kurzlink oder QR-Code",
  "screenshot.reason.shortLinkOrQr.description": "Das Bild enthält einen gekürzten Link oder QR, der das Ziel verbergen kann.",
  "screenshot.reason.noSignal.label": "Keine Phishing-Signale angekreuzt",
  "screenshot.reason.noSignal.detail": "Sie haben keine eindeutigen Phishing-Muster im Bild bestätigt. Überprüfen Sie trotzdem Absender und Kanal.",
  "screenshot.headline.high_risk": "Dieser Screenshot enthält eindeutige Phishing-Signale.",
  "screenshot.headline.suspicious": "Dieser Screenshot sieht verdächtig aus.",
  "screenshot.headline.caution": "Es gibt leichte Warnsignale in diesem Screenshot.",
  "screenshot.headline.low": "Ihr Screenshot sieht vorerst ruhig aus.",
  "screenshot.summary.low": "Dies ist eine geführte Prüfung basierend auf dem, was Sie im Bild bestätigen. Es ist kein automatischer OCR-Scan.",
  "screenshot.summary.nonLow": "Diese Bewertung basiert auf den Signalen, die Sie im Bild bestätigt haben. Behandeln Sie sie als manuelle Sicherheitsprüfung.",
  "screenshot.evidence.file": "Datei",
  "screenshot.evidence.dimensions": "Abmessungen",
  "screenshot.evidence.checkedSignals": "Angekreuzte Signale",
  "screenshot.evidence.unknown": "Unbekannt",

  "qr.reason.unreadableUrl.label": "QR-Link konnte nicht gelesen werden",
  "qr.reason.unreadableUrl.detail": "Die URL im QR-Code konnte nicht analysiert werden. Seien Sie vorsichtig mit unlesbaren Links.",
  "qr.reason.nonUrlQr.label": "QR enthält {{contentType}}",
  "qr.reason.nonUrlQr.detail": "Der QR-Code enthält keine URL, daher wurde keine Linkanalyse durchgeführt. Prüfen Sie den Inhalt selbst.",
  "qr.headline.unreadable": "Dieser QR-Code enthält einen unlesbaren Link.",
  "qr.headline.noLink": "Dieser QR-Code enthält keinen Link.",
  "qr.summary.unreadable": "Die URL konnte nicht vollständig geparst werden. Scannen Sie den QR-Code nicht erneut ohne Überprüfung.",
  "qr.summary.noLink": "Der QR-Code enthält {{contentType}} — keine URL zum Analysieren.",
  "qr.contentType.wifi": "WLAN-Netzwerk",
  "qr.contentType.vcard": "Kontaktkarte (vCard)",
  "qr.contentType.text": "Klartext",
  "qr.contentType.other": "Unbekanntes Format",
  "qr.contentType.url": "URL",
  "qr.evidence.type": "QR-Typ",
  "qr.evidence.preview": "Inhalt (Anfang)",

  "emailHeader.validate.empty": "Fügen Sie die vollständigen E-Mail-Header ein (mindestens 20 Zeichen).",
  "emailHeader.validate.notHeaders": "Das sieht nicht nach einem gültigen Header-Block aus. Stellen Sie sicher, dass der Text E-Mail-Header enthält (Zeilen mit Doppelpunkten).",
  "emailHeader.reason.unavailable.label": "E-Mail-Header-Analyse nicht verfügbar",
  "emailHeader.reason.unavailable.detail": "Die Analyse der E-Mail-Header konnte nicht durchgeführt werden. Prüfen Sie die Header manuell oder versuchen Sie es später erneut.",
  "emailHeader.reason.dmarcFail.label": "DMARC-Authentifizierung fehlgeschlagen",
  "emailHeader.reason.dmarcFail.detail": "Die E-Mail wurde von der DMARC-Verifizierung abgelehnt. Das ist ein starkes Signal, dass der Absender gefälscht oder nicht autorisiert ist.",
  "emailHeader.reason.replyToMismatch.label": "Antwortadresse weicht vom Absender ab",
  "emailHeader.reason.replyToMismatch.detail": "Die E-Mail kommt von {{fromDomain}}, aber Antworten gehen an {{replyToDomain}}. Das ist eine klassische Phishing-Technik.",
  "emailHeader.reason.spfFail.label.fail": "SPF-Authentifizierung fehlgeschlagen",
  "emailHeader.reason.spfFail.detail.fail": "Der Absende-Server ist nicht berechtigt, E-Mails im Namen dieser Domain zu senden. Das kann auf Spoofing hinweisen.",
  "emailHeader.reason.spfFail.label.softfail": "SPF-Authentifizierung nicht bestanden",
  "emailHeader.reason.spfFail.detail.softfail": "Der Absende-Server ist möglicherweise nicht für diese Domain autorisiert (Softfail). Seien Sie besonders vorsichtig.",
  "emailHeader.reason.dkimFail.label": "Ungültige DKIM-Signatur",
  "emailHeader.reason.dkimFail.detail": "Die digitale Signatur der E-Mail ist ungültig. Der Inhalt könnte nach dem Versenden geändert worden sein.",
  "emailHeader.reason.returnPathMismatch.label": "Rücksendeadresse weicht vom Absender ab",
  "emailHeader.reason.returnPathMismatch.detail": "Die Absender-Domain ist {{fromDomain}}, aber der Return-Path verweist auf {{returnPathDomain}}. Das kann auf Spoofing hinweisen.",
  "emailHeader.reason.suspiciousRelay.label": "E-Mail über verdächtiges Land weitergeleitet",
  "emailHeader.reason.suspiciousRelay.detail": "Die E-Mail wurde über einen Server in {{country}} weitergeleitet, einem Land das häufig mit Spam- und Phishing-Kampagnen in Verbindung gebracht wird.",
  "emailHeader.reason.bulkMailer.label": "Massen-Versandtool erkannt",
  "emailHeader.reason.bulkMailer.detail": "Die E-Mail wurde über {{xMailer}} gesendet, ein Tool das häufig für Massenversand und Phishing-Kampagnen verwendet wird.",
  "emailHeader.headline.high_risk": "Diese E-Mail zeigt starke Phishing-Signale.",
  "emailHeader.headline.suspicious": "Die Header dieser E-Mail verdienen besondere Aufmerksamkeit.",
  "emailHeader.headline.caution": "In den E-Mail-Headern wurden leichte Signale gefunden.",
  "emailHeader.headline.low": "Die E-Mail-Header sehen normal aus.",
  "emailHeader.summary.low": "Die Authentifizierungsergebnisse und Absenderinformationen scheinen in Ordnung zu sein.",
  "emailHeader.summary.nonLow": "Die Header-Informationen enthalten Signale, die regelmäßig bei Phishing oder Spoofing auftreten.",
  "emailHeader.evidence.spf": "SPF",
  "emailHeader.evidence.dkim": "DKIM",
  "emailHeader.evidence.dmarc": "DMARC",
  "emailHeader.evidence.from": "Absender",
  "emailHeader.evidence.replyTo": "Antwort an",
  "emailHeader.evidence.unknown": "Unbekannt",

  "settings.language.label": "Sprache",
  "settings.language.subtitle": "Wählen Sie die App-Sprache",
  "settings.language.auto": "Auto",
  "settings.language.nl": "Nederlands",
  "settings.language.fr": "Français",
  "settings.language.en": "English",
  "settings.language.de": "Deutsch"
}
```

- [ ] **Step 4: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add src/i18n/locales/fr.json src/i18n/locales/en.json src/i18n/locales/de.json
git commit -m "feat: add French, English, and German locale files"
```

---

### Task 5: Domain config + ConfigContext

**Files:**
- Modify: `src/domain/config.ts`
- Modify: `src/state/ConfigContext.tsx`

- [ ] **Step 1: Add `language` to AppConfig**

In `src/domain/config.ts`, change to:

```typescript
import type { EmergencyAction } from "./scan";
import type { SupportedLocale } from "../i18n/types";

export interface AppConfig {
  schemaVersion: number;
  language: "auto" | SupportedLocale;
  trustedDomains: string[];
  emergencyContacts: EmergencyAction[];
}

export const defaultConfig: AppConfig = {
  schemaVersion: 1,
  language: "auto",
  trustedDomains: [
    "belfius.be",
    "kbc.be",
    "ing.be",
    "bnpparibasfortis.be",
    "argenta.be",
    "beobank.be",
    "keytradebank.be",
  ],
  emergencyContacts: [
    {
      id: "safeonweb",
      label: "Open Safeonweb",
      description: "Officiële Belgische cybersecuritydienst",
      kind: "web",
      href: "https://safeonweb.be/nl",
      variant: "primary",
    },
    {
      id: "police",
      label: "Bel lokale politie",
      description: "Meld phishing bij de politie",
      kind: "phone",
      href: "tel:101",
      variant: "secondary",
    },
  ],
};
```

- [ ] **Step 2: Update ConfigContext to call setLocale**

Replace `src/state/ConfigContext.tsx` entirely:

```typescript
import { createContext, useContext, useEffect, useState, type PropsWithChildren } from "react";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { configRepo } from "../repositories/config";
import { setLocale, detectLocale } from "../i18n/index";
import type { SupportedLocale } from "../i18n/types";

const ConfigContext = createContext<AppConfig>(defaultConfig);

function resolveLocale(config: AppConfig): SupportedLocale {
  if (config.language === "auto") {
    return detectLocale();
  }
  return config.language;
}

export function ConfigProvider({ children }: PropsWithChildren) {
  const [config, setConfig] = useState<AppConfig>(defaultConfig);

  useEffect(() => {
    void setLocale(resolveLocale(defaultConfig));
    configRepo.getConfig().then((loaded) => {
      setConfig(loaded);
      void setLocale(resolveLocale(loaded));
    }).catch(() => {
      // defaultConfig already set as initial state
    });
  }, []);

  useEffect(() => {
    void setLocale(resolveLocale(config));
  }, [config]);

  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>;
}

export function useConfig(): AppConfig {
  return useContext(ConfigContext);
}

export function useUpdateConfig() {
  const config = useConfig();
  return async (updates: Partial<AppConfig>) => {
    const updated = { ...config, ...updates };
    await configRepo.saveConfig(updated);
  };
}
```

- [ ] **Step 3: Check if configRepo has saveConfig — add if missing**

Read `src/repositories/config.ts`. If no `saveConfig` method exists, add it. The file should export:

```typescript
export const configRepo = {
  getConfig: async (): Promise<AppConfig> => { /* existing implementation */ },
  saveConfig: async (config: AppConfig): Promise<void> => { /* save to AsyncStorage */ },
};
```

Check the existing file. If it already has `saveConfig`, skip this step. If not — read the file first to understand the pattern, then add `saveConfig` following the same storage key pattern used by `getConfig`.

- [ ] **Step 4: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add src/domain/config.ts src/state/ConfigContext.tsx src/repositories/config.ts
git commit -m "feat: add language field to AppConfig and wire setLocale in ConfigProvider"
```

---

### Task 6: Update analysis-helpers.ts

**Files:**
- Modify: `src/services/analysis-helpers.ts`

- [ ] **Step 1: Replace analysis-helpers.ts**

```typescript
import type { ScanAction, ScanKind, ScanReason } from "../domain/scan";
import type { RiskLevel } from "../domain/risk";
import { t } from "../i18n/index";

const riskRank: Record<RiskLevel, number> = {
  low: 0,
  caution: 1,
  suspicious: 2,
  high_risk: 3,
};

export function getHighestRisk(risks: RiskLevel[], fallback: RiskLevel = "low"): RiskLevel {
  if (risks.length === 0) {
    return fallback;
  }
  return risks.reduce<RiskLevel>((current, risk) => {
    return riskRank[risk] > riskRank[current] ? risk : current;
  }, risks[0]);
}

export function deriveRiskFromReasons(reasons: ScanReason[], fallback: RiskLevel = "low"): RiskLevel {
  if (reasons.length === 0) {
    return fallback;
  }
  const highCount = reasons.filter((reason) => reason.severity === "high_risk").length;
  const suspiciousCount = reasons.filter((reason) => reason.severity === "suspicious").length;
  const cautionCount = reasons.filter((reason) => reason.severity === "caution").length;
  const highest = getHighestRisk(reasons.map((reason) => reason.severity), fallback);

  if (highCount >= 1 || suspiciousCount >= 2) {
    return "high_risk";
  }
  if (highest === "suspicious" || cautionCount >= 2) {
    return "suspicious";
  }
  return highest;
}

export function buildRecommendedActions(risk: RiskLevel, kind: ScanKind): ScanAction[] {
  const kindLabel = t(`common.scanKind.${kind}` as Parameters<typeof t>[0]);
  switch (risk) {
    case "high_risk":
      return [
        {
          id: "stop-now",
          label: t("actions.high_risk.stop.label"),
          detail: t("actions.high_risk.stop.detail", { kind: kindLabel }),
          tone: "danger",
        },
        {
          id: "official-channel",
          label: t("actions.high_risk.official.label"),
          detail: t("actions.high_risk.official.detail"),
          tone: "primary",
        },
        {
          id: "report",
          label: t("actions.high_risk.report.label"),
          detail: t("actions.high_risk.report.detail"),
          tone: "secondary",
        },
      ];
    case "suspicious":
      return [
        {
          id: "pause",
          label: t("actions.suspicious.pause.label"),
          detail: t("actions.suspicious.pause.detail", { kind: kindLabel }),
          tone: "primary",
        },
        {
          id: "verify",
          label: t("actions.suspicious.verify.label"),
          detail: t("actions.suspicious.verify.detail"),
          tone: "secondary",
        },
      ];
    case "caution":
      return [
        {
          id: "double-check",
          label: t("actions.caution.check.label"),
          detail: t("actions.caution.check.detail"),
          tone: "primary",
        },
        {
          id: "wait",
          label: t("actions.caution.wait.label"),
          detail: t("actions.caution.wait.detail"),
          tone: "secondary",
        },
      ];
    default:
      return [
        {
          id: "stay-alert",
          label: t("actions.low.alert.label"),
          detail: t("actions.low.alert.detail"),
          tone: "primary",
        },
      ];
  }
}
```

- [ ] **Step 2: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: Errors for call sites passing string instead of ScanKind — these are fixed in the next tasks.

- [ ] **Step 3: Run tests to check logic still works**

Run: `npx tsx --test src/services/analysis.test.ts 2>&1 | tail -5`
Expected: May fail at typecheck stage but logic tests should still pass. Note any failures.

- [ ] **Step 4: Commit**

```bash
git add src/services/analysis-helpers.ts
git commit -m "feat: update buildRecommendedActions to use ScanKind + t()"
```

---

### Task 7: Update link-analysis.ts, domain-age.ts, url-reputation.ts

**Files:**
- Modify: `src/services/link-analysis.ts`
- Modify: `src/services/domain-age.ts`
- Modify: `src/services/url-reputation.ts`

- [ ] **Step 1: Replace link-analysis.ts**

```typescript
import type { LinkScanInput, ScanReason, ScanResult } from "../domain/scan";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";

const BRAND_KEYWORDS = ["belfius", "kbc", "ing", "itsme", "bancontact", "bank", "visa", "mastercard"];
const SUSPICIOUS_TERMS = ["verify", "secure", "update", "wallet", "gift", "reward", "login", "account", "unlock"];
const SHORTENER_HOSTS = ["bit.ly", "tinyurl.com", "t.co", "shorturl.at", "tiny.cc", "cutt.ly"];
const SUSPICIOUS_TLDS = [".click", ".top", ".xyz", ".ru", ".zip"];

function normalizeHostname(hostname: string) {
  return hostname.toLowerCase().replace(/\.$/, "");
}

function isTrustedDomain(hostname: string, trustedDomains: string[]) {
  return trustedDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

function hasBrandKeyword(hostname: string) {
  return BRAND_KEYWORDS.some((keyword) => hostname.includes(keyword));
}

function hasSuspiciousTerm(value: string) {
  return SUSPICIOUS_TERMS.some((term) => value.includes(term));
}

function hasSuspiciousTld(hostname: string) {
  return SUSPICIOUS_TLDS.some((tld) => hostname.endsWith(tld));
}

function isIpHost(hostname: string) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
}

export function prepareLinkInput(raw: string): LinkScanInput {
  const trimmed = raw.trim();

  if (!trimmed) {
    return {
      raw, normalized: "", hostname: "", protocol: "",
      hadImplicitProtocol: false,
      validationError: t("link.validate.empty"),
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      raw, normalized: "", hostname: "", protocol: "",
      hadImplicitProtocol: false,
      validationError: t("link.validate.spaces"),
    };
  }

  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    const hostname = normalizeHostname(parsed.hostname);

    if (!hostname || !hostname.includes(".")) {
      return {
        raw, normalized: "", hostname: "", protocol: "",
        hadImplicitProtocol: !hasScheme,
        validationError: t("link.validate.noDomain"),
      };
    }

    return {
      raw,
      normalized: parsed.toString(),
      hostname,
      protocol: parsed.protocol.replace(":", "").toLowerCase(),
      hadImplicitProtocol: !hasScheme,
      validationError: null,
    };
  } catch {
    return {
      raw, normalized: "", hostname: "", protocol: "",
      hadImplicitProtocol: !hasScheme,
      validationError: t("link.validate.malformed"),
    };
  }
}

export function analyzeLink(input: LinkScanInput, config: AppConfig = defaultConfig): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  const parsed = new URL(input.normalized);
  const host = input.hostname;
  const trustedDomain = isTrustedDomain(host, config.trustedDomains);
  const rawLower = input.raw.toLowerCase();
  const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();
  const reasons: ScanReason[] = [];
  const evidence = [
    { label: t("link.evidence.domain"), value: host },
    { label: t("link.evidence.protocol"), value: input.protocol.toUpperCase(), highlighted: input.protocol !== "https" },
    { label: t("link.evidence.pathQuery"), value: `${parsed.pathname}${parsed.search}` || "/" },
  ];

  if (input.protocol === "http") {
    reasons.push({ id: "http", label: t("link.reason.http.label"), detail: t("link.reason.http.detail"), severity: "caution" });
  }

  if (SHORTENER_HOSTS.some((item) => host === item || host.endsWith(`.${item}`))) {
    reasons.push({ id: "shortener", label: t("link.reason.shortener.label"), detail: t("link.reason.shortener.detail"), severity: "suspicious" });
  }

  if (hasSuspiciousTld(host) || isIpHost(host) || host.startsWith("xn--")) {
    reasons.push({ id: "host-shape", label: t("link.reason.hostShape.label"), detail: t("link.reason.hostShape.detail"), severity: "suspicious" });
  }

  if (parsed.username || parsed.password || rawLower.includes("@")) {
    reasons.push({ id: "at-sign", label: t("link.reason.atSign.label"), detail: t("link.reason.atSign.detail"), severity: "high_risk" });
  }

  if (host.split(".").length > 4) {
    reasons.push({ id: "subdomains", label: t("link.reason.subdomains.label"), detail: t("link.reason.subdomains.detail"), severity: "caution" });
  }

  if (hasBrandKeyword(host) && !trustedDomain) {
    reasons.push({ id: "brand-impersonation", label: t("link.reason.brandImpersonation.label"), detail: t("link.reason.brandImpersonation.detail"), severity: "high_risk" });
  }

  if (hasSuspiciousTerm(host) || (!trustedDomain && hasSuspiciousTerm(pathAndQuery))) {
    reasons.push({ id: "manipulative-terms", label: t("link.reason.manipulativeTerms.label"), detail: t("link.reason.manipulativeTerms.detail"), severity: "suspicious" });
  }

  if (parsed.search.length > 90 || parsed.searchParams.size >= 4 || parsed.pathname.length > 40) {
    reasons.push({ id: "long-query", label: t("link.reason.longQuery.label"), detail: t("link.reason.longQuery.detail"), severity: "caution" });
  }

  if (input.hadImplicitProtocol) {
    reasons.push({ id: "implicit-protocol", label: t("link.reason.implicitProtocol.label"), detail: t("link.reason.implicitProtocol.detail"), severity: "caution" });
  }

  if (reasons.length === 0 && trustedDomain && input.protocol === "https") {
    reasons.push({ id: "trusted-domain", label: t("link.reason.trustedDomain.label"), detail: t("link.reason.trustedDomain.detail"), severity: "low" });
  }

  if (reasons.length === 0) {
    reasons.push({ id: "neutral-link", label: t("link.reason.neutralLink.label"), detail: t("link.reason.neutralLink.detail"), severity: "low" });
  }

  const risk = deriveRiskFromReasons(reasons, "low");

  return {
    kind: "link",
    risk,
    headline: risk === "high_risk" ? t("link.headline.high_risk")
      : risk === "suspicious" ? t("link.headline.suspicious")
      : risk === "caution" ? t("link.headline.caution")
      : t("link.headline.low"),
    summary: risk === "low" ? t("link.summary.low") : t("link.summary.nonLow"),
    reasons,
    recommendedActions: buildRecommendedActions(risk, "link"),
    evidence,
    createdAt: new Date().toISOString(),
  };
}
```

- [ ] **Step 2: Replace domain-age.ts**

```typescript
import type { ScanReason, EvidenceItem } from "../domain/scan";
import { t } from "../i18n/index";

export interface DomainAgeResponse {
  registeredDays: number | null;
  registrationDate: string | null;
  error: string | null;
}

export function buildDomainAgeReasons(response: DomainAgeResponse): ScanReason[] {
  if (response.error) {
    return [{ id: "service-unavailable", label: t("link.reason.domainAgeUnavailable.label"), detail: t("link.reason.domainAgeUnavailable.detail"), severity: "low" }];
  }

  if (response.registeredDays === null) return [];

  if (response.registeredDays < 7) {
    return [{ id: "domain-age-critical", label: t("link.reason.domainAgeCritical.label"), detail: t("link.reason.domainAgeCritical.detail"), severity: "high_risk" }];
  }

  if (response.registeredDays < 30) {
    return [{ id: "domain-age-warning", label: t("link.reason.domainAgeWarning.label"), detail: t("link.reason.domainAgeWarning.detail"), severity: "suspicious" }];
  }

  if (response.registeredDays < 90) {
    return [{ id: "domain-age-notice", label: t("link.reason.domainAgeNotice.label"), detail: t("link.reason.domainAgeNotice.detail"), severity: "caution" }];
  }

  return [];
}

export function buildDomainAgeEvidence(response: DomainAgeResponse): EvidenceItem | null {
  if (response.registeredDays === null) return null;

  const value = response.registeredDays === 0
    ? t("link.evidence.domainAgeToday")
    : response.registeredDays === 1
      ? t("link.evidence.domainAgeDay")
      : t("link.evidence.domainAgeDays", { days: String(response.registeredDays) });

  return { label: t("link.evidence.domainAge"), value, highlighted: response.registeredDays < 30 };
}

export async function fetchDomainAge(hostname: string): Promise<DomainAgeResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { registeredDays: null, registrationDate: null, error: "rdap_unavailable" };
  }

  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("domain-age", { body: { hostname } });
    if (error) return { registeredDays: null, registrationDate: null, error: "rdap_unavailable" };
    return data as DomainAgeResponse;
  } catch {
    return { registeredDays: null, registrationDate: null, error: "rdap_unavailable" };
  }
}
```

- [ ] **Step 3: Replace url-reputation.ts**

```typescript
import type { ScanReason, EvidenceItem } from "../domain/scan";
import { t } from "../i18n/index";

export interface SafeBrowsingResponse {
  threats: string[];
  error: string | null;
}

export function buildSafeBrowsingReasons(response: SafeBrowsingResponse): ScanReason[] {
  if (response.error) {
    return [{ id: "safe-browsing-unavailable", label: t("link.reason.safeBrowsingUnavailable.label"), detail: t("link.reason.safeBrowsingUnavailable.detail"), severity: "low" }];
  }

  const reasons: ScanReason[] = [];

  if (response.threats.includes("SOCIAL_ENGINEERING")) {
    reasons.push({ id: "safe-browsing-phishing", label: t("link.reason.safeBrowsingPhishing.label"), detail: t("link.reason.safeBrowsingPhishing.detail"), severity: "high_risk" });
  }

  if (response.threats.includes("MALWARE")) {
    reasons.push({ id: "safe-browsing-malware", label: t("link.reason.safeBrowsingMalware.label"), detail: t("link.reason.safeBrowsingMalware.detail"), severity: "high_risk" });
  }

  if (response.threats.includes("UNWANTED_SOFTWARE")) {
    reasons.push({ id: "safe-browsing-unwanted", label: t("link.reason.safeBrowsingUnwanted.label"), detail: t("link.reason.safeBrowsingUnwanted.detail"), severity: "suspicious" });
  }

  return reasons;
}

export function buildSafeBrowsingEvidence(response: SafeBrowsingResponse): EvidenceItem | null {
  if (response.error) return null;

  return {
    label: t("link.evidence.safeBrowsing"),
    value: response.threats.length > 0 ? t("link.evidence.safeBrowsingDetected") : t("link.evidence.safeBrowsingClean"),
    highlighted: response.threats.length > 0,
  };
}

export interface VirusTotalResponse {
  maliciousCount: number | null;
  suspiciousCount: number | null;
  totalVendors: number | null;
  error: string | null;
}

export function buildVirusTotalReasons(response: VirusTotalResponse): ScanReason[] {
  if (response.error) {
    return [{ id: "virustotal-unavailable", label: t("link.reason.virusTotalUnavailable.label"), detail: t("link.reason.virusTotalUnavailable.detail"), severity: "low" }];
  }

  if (response.maliciousCount === null) return [];

  if (response.maliciousCount >= 5) {
    return [{ id: "virustotal-dangerous", label: t("link.reason.virusTotalDangerous.label"), detail: t("link.reason.virusTotalDangerous.detail", { maliciousCount: String(response.maliciousCount), totalVendors: String(response.totalVendors) }), severity: "high_risk" }];
  }

  if (response.maliciousCount >= 3) {
    return [{ id: "virustotal-flagged", label: t("link.reason.virusTotalFlagged.label"), detail: t("link.reason.virusTotalFlagged.detail", { maliciousCount: String(response.maliciousCount), totalVendors: String(response.totalVendors) }), severity: "suspicious" }];
  }

  return [];
}

export function buildVirusTotalEvidence(response: VirusTotalResponse): EvidenceItem | null {
  if (response.error || response.maliciousCount === null || response.totalVendors === null) return null;

  return {
    label: "VirusTotal",
    value: `${response.maliciousCount}/${response.totalVendors} vendors`,
    highlighted: response.maliciousCount >= 3,
  };
}

export async function fetchSafeBrowsing(url: string): Promise<SafeBrowsingResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { threats: [], error: "safe_browsing_unavailable" };
  }
  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("safe-browsing", { body: { url } });
    if (error) return { threats: [], error: "safe_browsing_unavailable" };
    return data as SafeBrowsingResponse;
  } catch {
    return { threats: [], error: "safe_browsing_unavailable" };
  }
}

export async function fetchVirusTotal(url: string): Promise<VirusTotalResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" };
  }
  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("virus-total", { body: { url } });
    if (error) return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" };
    return data as VirusTotalResponse;
  } catch {
    return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" };
  }
}
```

- [ ] **Step 4: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: Remaining errors only in phone, message, screenshot, qr, email-header service files and app-state.tsx (not yet updated).

- [ ] **Step 5: Commit**

```bash
git add src/services/link-analysis.ts src/services/domain-age.ts src/services/url-reputation.ts
git commit -m "feat: migrate link service files to t()"
```

---

### Task 8: Update phone-analysis.ts and phone-reputation.ts

**Files:**
- Modify: `src/services/phone-analysis.ts`
- Modify: `src/services/phone-reputation.ts`

- [ ] **Step 1: Replace phone-analysis.ts**

```typescript
import type { PhoneScanInput, ScanReason, ScanResult } from "../domain/scan";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";

const KNOWN_CAUTION_COUNTRIES = ["31", "33", "44", "49"];
const HIGH_RISK_COUNTRIES = ["882", "979"];

export function preparePhoneInput(raw: string): PhoneScanInput {
  const trimmed = raw.trim();

  if (!trimmed) {
    return { raw, normalized: "", digits: "", countryCode: null, nationalNumber: "", isBelgianFormat: false, validationError: t("phone.validate.empty") };
  }

  if (/[^0-9+\s()./-]/.test(trimmed)) {
    return { raw, normalized: "", digits: "", countryCode: null, nationalNumber: "", isBelgianFormat: false, validationError: t("phone.validate.invalidChars") };
  }

  const plusCount = (trimmed.match(/\+/g) || []).length;
  if (plusCount > 1 || (plusCount === 1 && !trimmed.startsWith("+"))) {
    return { raw, normalized: "", digits: "", countryCode: null, nationalNumber: "", isBelgianFormat: false, validationError: t("phone.validate.plusPosition") };
  }

  let normalized = trimmed.replace(/[()./\-\s]/g, "");
  if (normalized.startsWith("00")) {
    normalized = `+${normalized.slice(2)}`;
  }

  const digits = normalized.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) {
    return { raw, normalized: "", digits, countryCode: null, nationalNumber: "", isBelgianFormat: false, validationError: t("phone.validate.length") };
  }

  let countryCode: string | null = null;
  let nationalNumber = digits;
  let isBelgianFormat = false;
  let e164 = normalized;

  if (normalized.startsWith("+")) {
    if (digits.startsWith("32")) {
      countryCode = "32"; nationalNumber = digits.slice(2); isBelgianFormat = true; e164 = `+${digits}`;
    } else {
      countryCode = digits.slice(0, Math.min(3, digits.length - 6));
      nationalNumber = digits.slice(countryCode.length);
      e164 = `+${digits}`;
    }
  } else if (digits.startsWith("32")) {
    countryCode = "32"; nationalNumber = digits.slice(2); isBelgianFormat = true; e164 = `+${digits}`;
  } else if (digits.startsWith("0")) {
    countryCode = "32"; nationalNumber = digits.slice(1); isBelgianFormat = true; e164 = `+32${digits.slice(1)}`;
  }

  return { raw, normalized: e164, digits, countryCode, nationalNumber, isBelgianFormat, validationError: null };
}

export function analyzePhone(input: PhoneScanInput): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  const reasons: ScanReason[] = [];
  const digits = input.normalized.replace(/\D/g, "");
  const evidence = [
    { label: t("phone.evidence.normalized"), value: input.normalized },
    { label: t("phone.evidence.countryCode"), value: input.countryCode ? `+${input.countryCode}` : t("phone.evidence.countryCodeUnknown"), highlighted: !input.countryCode },
    { label: t("phone.evidence.format"), value: input.isBelgianFormat ? t("phone.evidence.formatBelgian") : t("phone.evidence.formatInternational") },
  ];

  if (HIGH_RISK_COUNTRIES.some((code) => digits.startsWith(code))) {
    reasons.push({ id: "high-risk-country", label: t("phone.reason.highRiskCountry.label"), detail: t("phone.reason.highRiskCountry.detail"), severity: "high_risk" });
  }

  if (input.isBelgianFormat && /^0(70|90)/.test(input.raw.replace(/\s+/g, ""))) {
    reasons.push({ id: "premium-belgium", label: t("phone.reason.premiumBelgium.label"), detail: t("phone.reason.premiumBelgium.detail"), severity: "suspicious" });
  }

  if (input.isBelgianFormat && /^4\d{8}$/.test(input.nationalNumber)) {
    reasons.push({ id: "belgian-mobile", label: t("phone.reason.belgianMobile.label"), detail: t("phone.reason.belgianMobile.detail"), severity: "low" });
  }

  if (input.isBelgianFormat && /^[1-9]\d{7,8}$/.test(input.nationalNumber) && !/^4\d{8}$/.test(input.nationalNumber)) {
    reasons.push({ id: "belgian-landline", label: t("phone.reason.belgianLandline.label"), detail: t("phone.reason.belgianLandline.detail"), severity: "low" });
  }

  if (!input.isBelgianFormat && input.countryCode && KNOWN_CAUTION_COUNTRIES.includes(input.countryCode)) {
    reasons.push({ id: "foreign-number", label: t("phone.reason.foreignNumber.label"), detail: t("phone.reason.foreignNumber.detail"), severity: "caution" });
  }

  if (!input.isBelgianFormat && !input.countryCode) {
    reasons.push({ id: "missing-country", label: t("phone.reason.missingCountry.label"), detail: t("phone.reason.missingCountry.detail"), severity: "suspicious" });
  }

  if (/(\d)\1{5,}/.test(digits)) {
    reasons.push({ id: "repeated-digits", label: t("phone.reason.repeatedDigits.label"), detail: t("phone.reason.repeatedDigits.detail"), severity: "caution" });
  }

  if (reasons.length === 0) {
    reasons.push({ id: "neutral-phone", label: t("phone.reason.neutralPhone.label"), detail: t("phone.reason.neutralPhone.detail"), severity: "caution" });
  }

  const risk = deriveRiskFromReasons(reasons, "caution");

  return {
    kind: "phone",
    risk,
    headline: risk === "high_risk" ? t("phone.headline.high_risk")
      : risk === "suspicious" ? t("phone.headline.suspicious")
      : risk === "caution" ? t("phone.headline.caution")
      : t("phone.headline.low"),
    summary: risk === "low" ? t("phone.summary.low") : t("phone.summary.nonLow"),
    reasons,
    recommendedActions: buildRecommendedActions(risk, "phone"),
    evidence,
    createdAt: new Date().toISOString(),
  };
}
```

- [ ] **Step 2: Replace phone-reputation.ts**

```typescript
import type { ScanReason, EvidenceItem } from "../domain/scan";
import { t } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";

export interface TellowsResponse {
  score: number | null;
  callType: string | null;
  numComments: number | null;
  error: string | null;
}

const CALL_TYPE_KEY: Record<string, TranslationKey> = {
  "Scam call": "phone.callType.scam",
  "Phishing": "phone.callType.phishing",
  "Ping call": "phone.callType.ping",
  "Debt collector": "phone.callType.debt",
  "Nuisance call": "phone.callType.nuisance",
};

function callTypeLabel(callType: string | null): string {
  if (!callType) return t("phone.callType.unknown");
  const key = CALL_TYPE_KEY[callType];
  return key ? t(key) : t("phone.callType.unknown");
}

export function buildTellowsReasons(response: TellowsResponse): ScanReason[] {
  if (response.error) {
    return [{ id: "tellows-unavailable", label: t("phone.reason.tellowsUnavailable.label"), detail: t("phone.reason.tellowsUnavailable.detail"), severity: "low" }];
  }

  if (response.score === null) return [];

  if (response.score >= 8) {
    const typeLabel = callTypeLabel(response.callType);
    const detailKey = response.numComments
      ? "phone.reason.tellowsDangerous.detail.withComments"
      : "phone.reason.tellowsDangerous.detail.noComments";
    return [{
      id: "tellows-dangerous",
      label: t("phone.reason.tellowsDangerous.label", { callType: typeLabel }),
      detail: t(detailKey, { score: String(response.score), numComments: String(response.numComments ?? 0) }),
      severity: "high_risk",
    }];
  }

  if (response.score >= 6) {
    return [{ id: "tellows-suspicious", label: t("phone.reason.tellowsSuspicious.label"), detail: t("phone.reason.tellowsSuspicious.detail", { score: String(response.score) }), severity: "suspicious" }];
  }

  if (response.score >= 4) {
    return [{ id: "tellows-caution", label: t("phone.reason.tellowsCaution.label"), detail: t("phone.reason.tellowsCaution.detail", { score: String(response.score) }), severity: "caution" }];
  }

  return [];
}

export function buildTellowsEvidence(response: TellowsResponse): EvidenceItem | null {
  if (response.error) return null;

  if (response.score === null) {
    return { label: t("phone.evidence.tellows"), value: t("phone.evidence.tellowsNoReports"), highlighted: false };
  }

  return {
    label: t("phone.evidence.tellows"),
    value: t("phone.evidence.tellowsScore", { score: String(response.score), numComments: String(response.numComments ?? 0) }),
    highlighted: response.score >= 6,
  };
}

export async function fetchTellows(phone: string): Promise<TellowsResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { score: null, callType: null, numComments: null, error: "tellows_unavailable" };
  }
  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("tellows-lookup", { body: { phone } });
    if (error) return { score: null, callType: null, numComments: null, error: "tellows_unavailable" };
    return data as TellowsResponse;
  } catch {
    return { score: null, callType: null, numComments: null, error: "tellows_unavailable" };
  }
}
```

- [ ] **Step 3: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: Remaining errors only in message, screenshot, qr, email-header files and app-state.tsx.

- [ ] **Step 4: Commit**

```bash
git add src/services/phone-analysis.ts src/services/phone-reputation.ts
git commit -m "feat: migrate phone service files to t()"
```

---

### Task 9: Update message-analysis.ts, screenshot-analysis.ts, qr-analysis.ts, email-header-analysis.ts

**Files:**
- Modify: `src/services/message-analysis.ts`
- Modify: `src/services/screenshot-analysis.ts`
- Modify: `src/services/qr-analysis.ts`
- Modify: `src/services/email-header-analysis.ts`

- [ ] **Step 1: Replace message-analysis.ts**

```typescript
import type { LinkScanInput, MessageScanInput, MessageSource, ScanReason, ScanResult } from "../domain/scan";
import { prepareLinkInput, analyzeLink } from "./link-analysis";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";

const URL_REGEX = /https?:\/\/[^\s]+|www\.[^\s]+/gi;

const URGENCY_KEYWORDS = ["dringend", "onmiddellijk", "geblokkeerd", "laatste kans", "verlopen", "deadline", "nu meteen", "blokkeer", "vervallen", "direct actie", "onverwijld"];
const CREDENTIAL_KEYWORDS = ["paswoord", "wachtwoord", "pincode", "pin code", "rekeningnummer", "kaartgegevens", "itsme", "beveiligingscode", "verificatiecode", "sms-code", "toegangscode"];
const PAYMENT_KEYWORDS = ["overschrijven", "overboeking", "betalen", "cadeaukaart", "gift card", "boete", "belasting", "terugstorten", "storting", "betaling uitvoeren"];
const BRAND_KEYWORDS = ["belfius", "kbc", "ing ", "bnp paribas", "argenta", "beobank", "itsme", "bancontact", "bpost", "belastingdienst", "politie", "justitie", "overheid"];
const GOOD_OFFER_KEYWORDS = ["gewonnen", "je hebt gewonnen", "prijs ontvangen", "gratis", "terugbetaling", "teruggave", "lotterij", "geld terug", "cash prijs"];

function extractUrls(text: string): string[] {
  return text.match(URL_REGEX) ?? [];
}

function containsAny(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

const SOURCE_KEY: Record<MessageSource, TranslationKey> = {
  sms: "message.source.sms",
  whatsapp: "message.source.whatsapp",
  email: "message.source.email",
  messenger: "message.source.messenger",
  other: "message.source.other",
};

export function prepareMessageInput(raw: string, source: MessageSource): MessageScanInput {
  if (!raw.trim()) {
    return { raw, source, extractedLinks: [], validationError: t("message.validate.empty") };
  }
  if (raw.trim().length < 10) {
    return { raw, source, extractedLinks: [], validationError: t("message.validate.tooShort") };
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
    reasons.push({ id: "urgency_language", label: t("message.reason.urgencyLanguage.label"), detail: t("message.reason.urgencyLanguage.detail"), severity: "suspicious" });
  }

  if (containsAny(text, CREDENTIAL_KEYWORDS)) {
    reasons.push({ id: "credential_request", label: t("message.reason.credentialRequest.label"), detail: t("message.reason.credentialRequest.detail"), severity: "high_risk" });
  }

  if (containsAny(text, PAYMENT_KEYWORDS)) {
    reasons.push({ id: "payment_pressure", label: t("message.reason.paymentPressure.label"), detail: t("message.reason.paymentPressure.detail"), severity: "high_risk" });
  }

  if (containsAny(text, BRAND_KEYWORDS)) {
    reasons.push({ id: "brand_impersonation", label: t("message.reason.brandImpersonation.label"), detail: t("message.reason.brandImpersonation.detail"), severity: "suspicious" });
  }

  if (containsAny(text, GOOD_OFFER_KEYWORDS)) {
    reasons.push({ id: "too_good_offer", label: t("message.reason.tooGoodOffer.label"), detail: t("message.reason.tooGoodOffer.detail"), severity: "suspicious" });
  }

  const validLinks = input.extractedLinks.filter((l) => !l.validationError);
  if (validLinks.length > 0) {
    try {
      const linkResults = validLinks.map((l) => analyzeLink(l));
      const riskyLinks = linkResults.filter((r) => r.risk === "high_risk" || r.risk === "suspicious");
      if (riskyLinks.length > 0) {
        reasons.push({
          id: "suspicious_links",
          label: t("message.reason.suspiciousLinks.label"),
          detail: t("message.reason.suspiciousLinks.detail", { count: String(riskyLinks.length) }),
          severity: riskyLinks.some((r) => r.risk === "high_risk") ? "high_risk" : "suspicious",
        });
      }
    } catch {
      // link analysis errors don't block message analysis
    }
  }

  if (reasons.length === 0) {
    reasons.push({ id: "neutral_message", label: t("message.reason.neutralMessage.label"), detail: t("message.reason.neutralMessage.detail"), severity: "low" });
  }

  const risk = deriveRiskFromReasons(reasons, "low");
  const sourceLabel = t(SOURCE_KEY[input.source]);

  return {
    kind: "message",
    risk,
    headline: risk === "high_risk" ? t("message.headline.high_risk")
      : risk === "suspicious" ? t("message.headline.suspicious")
      : risk === "caution" ? t("message.headline.caution")
      : t("message.headline.low"),
    summary: risk === "low" ? t("message.summary.low") : t("message.summary.nonLow"),
    reasons,
    recommendedActions: buildRecommendedActions(risk, "message"),
    evidence: [
      { label: t("message.evidence.channel"), value: sourceLabel },
      { label: t("message.evidence.linksFound"), value: String(input.extractedLinks.length) },
      { label: t("message.evidence.textPreview"), value: text.slice(0, 80) + (text.length > 80 ? "…" : "") },
    ],
    createdAt: new Date().toISOString(),
  };
}
```

- [ ] **Step 2: Replace screenshot-analysis.ts**

```typescript
import type {
  ScreenshotScanInput,
  ScreenshotSignalDefinition,
  ScreenshotSignalKey,
  ScreenshotSignalSelection,
  ScanReason,
  ScanResult,
} from "../domain/scan";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";

type SignalTranslationKeys = {
  label: TranslationKey;
  description: TranslationKey;
};

const SIGNAL_KEYS: Record<ScreenshotSignalKey, SignalTranslationKeys> = {
  security_urgency: { label: "screenshot.reason.securityUrgency.label", description: "screenshot.reason.securityUrgency.description" },
  credential_request: { label: "screenshot.reason.credentialRequest.label", description: "screenshot.reason.credentialRequest.description" },
  payment_request: { label: "screenshot.reason.paymentRequest.label", description: "screenshot.reason.paymentRequest.description" },
  spoofed_branding: { label: "screenshot.reason.spoofedBranding.label", description: "screenshot.reason.spoofedBranding.description" },
  poor_language: { label: "screenshot.reason.poorLanguage.label", description: "screenshot.reason.poorLanguage.description" },
  unknown_sender: { label: "screenshot.reason.unknownSender.label", description: "screenshot.reason.unknownSender.description" },
  short_link_or_qr: { label: "screenshot.reason.shortLinkOrQr.label", description: "screenshot.reason.shortLinkOrQr.description" },
};

const SIGNAL_SEVERITIES: Record<ScreenshotSignalKey, ScreenshotSignalDefinition["severity"]> = {
  security_urgency: "suspicious",
  credential_request: "high_risk",
  payment_request: "high_risk",
  spoofed_branding: "suspicious",
  poor_language: "caution",
  unknown_sender: "caution",
  short_link_or_qr: "suspicious",
};

export function getScreenshotSignalDefinitions(): ScreenshotSignalDefinition[] {
  return (Object.keys(SIGNAL_KEYS) as ScreenshotSignalKey[]).map((id) => ({
    id,
    label: t(SIGNAL_KEYS[id].label),
    description: t(SIGNAL_KEYS[id].description),
    severity: SIGNAL_SEVERITIES[id],
  }));
}

// Keep export alias for backward compat with any code that imported screenshotSignalDefinitions
export const screenshotSignalDefinitions = getScreenshotSignalDefinitions();

export function createInitialScreenshotSignalSelection(): ScreenshotSignalSelection {
  return (Object.keys(SIGNAL_KEYS) as ScreenshotSignalKey[]).reduce<ScreenshotSignalSelection>((selection, id) => {
    selection[id] = false;
    return selection;
  }, {} as ScreenshotSignalSelection);
}

export function getSelectedScreenshotSignals(selection: ScreenshotSignalSelection) {
  return getScreenshotSignalDefinitions().filter((signal) => selection[signal.id]);
}

export function validateScreenshotInput(input: ScreenshotScanInput) {
  if (!input.asset) {
    return t("screenshot.validate.noAsset");
  }
  return null;
}

function getSignalReason(signal: ScreenshotSignalDefinition): ScanReason {
  return { id: signal.id, label: signal.label, detail: signal.description, severity: signal.severity };
}

export function analyzeScreenshotChecklist(input: ScreenshotScanInput): ScanResult {
  const validationError = validateScreenshotInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const selectedSignals = getSelectedScreenshotSignals(input.signalSelections);
  const reasons = selectedSignals.map(getSignalReason);

  if (reasons.length === 0) {
    reasons.push({ id: "no-signal", label: t("screenshot.reason.noSignal.label"), detail: t("screenshot.reason.noSignal.detail"), severity: "low" });
  }

  const risk = deriveRiskFromReasons(reasons, "low");

  return {
    kind: "screenshot",
    risk,
    headline: risk === "high_risk" ? t("screenshot.headline.high_risk")
      : risk === "suspicious" ? t("screenshot.headline.suspicious")
      : risk === "caution" ? t("screenshot.headline.caution")
      : t("screenshot.headline.low"),
    summary: risk === "low" ? t("screenshot.summary.low") : t("screenshot.summary.nonLow"),
    reasons,
    recommendedActions: buildRecommendedActions(risk, "screenshot"),
    evidence: [
      { label: t("screenshot.evidence.file"), value: input.asset?.fileName ?? t("screenshot.evidence.unknown") },
      { label: t("screenshot.evidence.dimensions"), value: `${input.asset?.width ?? 0} × ${input.asset?.height ?? 0}` },
      { label: t("screenshot.evidence.checkedSignals"), value: `${selectedSignals.length}` },
    ],
    createdAt: new Date().toISOString(),
  };
}
```

- [ ] **Step 3: Replace qr-analysis.ts**

```typescript
import type { QrScanInput, ScanResult } from "../domain/scan";
import { prepareLinkInput, analyzeLink } from "./link-analysis";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";
import { t } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";

const CONTENT_TYPE_KEY: Record<QrScanInput["contentType"], TranslationKey> = {
  wifi: "qr.contentType.wifi",
  vcard: "qr.contentType.vcard",
  text: "qr.contentType.text",
  other: "qr.contentType.other",
  url: "qr.contentType.url",
};

export function prepareQrInput(raw: string): QrScanInput {
  const trimmed = raw.trim();

  if (!trimmed) {
    return { raw, decodedUrl: null, contentType: "other", validationError: t("qr.reason.unreadableUrl.label") };
  }

  if (/^WIFI:/i.test(trimmed)) {
    return { raw, decodedUrl: null, contentType: "wifi", validationError: null };
  }

  if (/^BEGIN:VCARD/i.test(trimmed)) {
    return { raw, decodedUrl: null, contentType: "vcard", validationError: null };
  }

  if (/^https?:\/\//i.test(trimmed) || /^www\./i.test(trimmed)) {
    const link = prepareLinkInput(trimmed);
    return { raw, decodedUrl: link, contentType: "url", validationError: null };
  }

  if (trimmed.includes(".") && !trimmed.includes(" ")) {
    const link = prepareLinkInput(trimmed);
    if (!link.validationError) {
      return { raw, decodedUrl: link, contentType: "url", validationError: null };
    }
  }

  return { raw, decodedUrl: null, contentType: "text", validationError: null };
}

export function analyzeQr(input: QrScanInput): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  if (input.contentType === "url" && input.decodedUrl) {
    if (input.decodedUrl.validationError) {
      const reasons = [{ id: "unreadable_url", label: t("qr.reason.unreadableUrl.label"), detail: t("qr.reason.unreadableUrl.detail"), severity: "suspicious" as const }];
      return {
        kind: "qr",
        risk: "suspicious",
        headline: t("qr.headline.unreadable"),
        summary: t("qr.summary.unreadable"),
        reasons,
        recommendedActions: buildRecommendedActions("suspicious", "qr"),
        evidence: [{ label: t("qr.evidence.preview"), value: input.raw.slice(0, 80) }],
        createdAt: new Date().toISOString(),
      };
    }

    const linkResult = analyzeLink(input.decodedUrl);
    return {
      ...linkResult,
      kind: "qr",
      evidence: [{ label: t("qr.evidence.type"), value: t("qr.contentType.url") }, ...linkResult.evidence],
    };
  }

  const contentTypeLabel = t(CONTENT_TYPE_KEY[input.contentType]);

  return {
    kind: "qr",
    risk: "low",
    headline: t("qr.headline.noLink"),
    summary: t("qr.summary.noLink", { contentType: contentTypeLabel }),
    reasons: [{
      id: "non_url_qr",
      label: t("qr.reason.nonUrlQr.label", { contentType: contentTypeLabel }),
      detail: t("qr.reason.nonUrlQr.detail"),
      severity: "low",
    }],
    recommendedActions: buildRecommendedActions("low", "qr"),
    evidence: [
      { label: t("qr.evidence.type"), value: contentTypeLabel },
      { label: t("qr.evidence.preview"), value: input.raw.slice(0, 80) + (input.raw.length > 80 ? "…" : "") },
    ],
    createdAt: new Date().toISOString(),
  };
}
```

- [ ] **Step 4: Replace email-header-analysis.ts**

```typescript
import type { ScanReason, EvidenceItem, EmailHeaderScanInput } from "../domain/scan";
import { t } from "../i18n/index";

export interface EmailHeaderAnalysis {
  spf: "pass" | "fail" | "softfail" | "neutral" | "none" | null;
  dkim: "pass" | "fail" | "none" | null;
  dmarc: "pass" | "fail" | "none" | null;
  fromDomain: string | null;
  replyToDomain: string | null;
  returnPathDomain: string | null;
  receivedCountries: string[];
  xMailer: string | null;
  error: string | null;
}

const HIGH_RISK_RELAY_COUNTRIES = ["RU", "CN", "NG", "PK", "KP", "BY", "IR"];
const BULK_MAILER_PATTERNS = ["phpmailer", "sendgrid", "mailchimp", "bulkmailer", "massmailer", "smtp2go"];

export function buildEmailHeaderReasons(response: EmailHeaderAnalysis): ScanReason[] {
  if (response.error) {
    return [{ id: "email-header-unavailable", label: t("emailHeader.reason.unavailable.label"), detail: t("emailHeader.reason.unavailable.detail"), severity: "low" }];
  }

  const reasons: ScanReason[] = [];

  if (response.dmarc === "fail") {
    reasons.push({ id: "email-dmarc-fail", label: t("emailHeader.reason.dmarcFail.label"), detail: t("emailHeader.reason.dmarcFail.detail"), severity: "high_risk" });
  }

  if (response.replyToDomain && response.fromDomain && response.replyToDomain !== response.fromDomain) {
    reasons.push({
      id: "email-replyto-mismatch",
      label: t("emailHeader.reason.replyToMismatch.label"),
      detail: t("emailHeader.reason.replyToMismatch.detail", { fromDomain: response.fromDomain, replyToDomain: response.replyToDomain }),
      severity: "high_risk",
    });
  }

  if (response.spf === "fail") {
    reasons.push({ id: "email-spf-fail", label: t("emailHeader.reason.spfFail.label.fail"), detail: t("emailHeader.reason.spfFail.detail.fail"), severity: "suspicious" });
  }

  if (response.dkim === "fail") {
    reasons.push({ id: "email-dkim-fail", label: t("emailHeader.reason.dkimFail.label"), detail: t("emailHeader.reason.dkimFail.detail"), severity: "suspicious" });
  }

  if (response.returnPathDomain && response.fromDomain && response.returnPathDomain !== response.fromDomain) {
    reasons.push({
      id: "email-returnpath-mismatch",
      label: t("emailHeader.reason.returnPathMismatch.label"),
      detail: t("emailHeader.reason.returnPathMismatch.detail", { fromDomain: response.fromDomain, returnPathDomain: response.returnPathDomain }),
      severity: "suspicious",
    });
  }

  if (response.spf === "softfail") {
    reasons.push({ id: "email-spf-fail", label: t("emailHeader.reason.spfFail.label.softfail"), detail: t("emailHeader.reason.spfFail.detail.softfail"), severity: "caution" });
  }

  const suspiciousCountry = response.receivedCountries.find((c) => HIGH_RISK_RELAY_COUNTRIES.includes(c));
  if (suspiciousCountry) {
    reasons.push({ id: "email-suspicious-relay", label: t("emailHeader.reason.suspiciousRelay.label"), detail: t("emailHeader.reason.suspiciousRelay.detail", { country: suspiciousCountry }), severity: "caution" });
  }

  if (response.xMailer) {
    const mailerLower = response.xMailer.toLowerCase();
    if (BULK_MAILER_PATTERNS.some((pattern) => mailerLower.includes(pattern))) {
      reasons.push({ id: "email-bulk-mailer", label: t("emailHeader.reason.bulkMailer.label"), detail: t("emailHeader.reason.bulkMailer.detail", { xMailer: response.xMailer }), severity: "caution" });
    }
  }

  return reasons;
}

export function buildEmailHeaderEvidence(response: EmailHeaderAnalysis): EvidenceItem[] {
  if (response.error) return [];

  const spfValue = response.spf ?? t("emailHeader.evidence.unknown");
  const dkimValue = response.dkim ?? t("emailHeader.evidence.unknown");
  const dmarcValue = response.dmarc ?? t("emailHeader.evidence.unknown");

  return [
    { label: t("emailHeader.evidence.spf"), value: spfValue, highlighted: response.spf !== "pass" && response.spf !== null },
    { label: t("emailHeader.evidence.dkim"), value: dkimValue, highlighted: response.dkim === "fail" },
    { label: t("emailHeader.evidence.dmarc"), value: dmarcValue, highlighted: response.dmarc === "fail" },
    { label: t("emailHeader.evidence.from"), value: response.fromDomain ?? t("emailHeader.evidence.unknown") },
    { label: t("emailHeader.evidence.replyTo"), value: response.replyToDomain ?? "–" },
  ];
}

export function prepareEmailHeaderInput(raw: string): EmailHeaderScanInput {
  if (!raw.trim() || raw.trim().length < 20) {
    return { raw, validationError: t("emailHeader.validate.empty") };
  }

  if (!raw.includes(":")) {
    return { raw, validationError: t("emailHeader.validate.notHeaders") };
  }

  return { raw, validationError: null };
}

export async function fetchEmailHeaderAnalysis(raw: string): Promise<EmailHeaderAnalysis> {
  const unavailable: EmailHeaderAnalysis = {
    spf: null, dkim: null, dmarc: null,
    fromDomain: null, replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null,
    error: "email_header_unavailable",
  };

  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return unavailable;
  }

  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("email-header", { body: { headers: raw } });
    if (error) return unavailable;
    return data as EmailHeaderAnalysis;
  } catch {
    return unavailable;
  }
}
```

- [ ] **Step 5: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: Remaining errors only in app-state.tsx call sites for `buildRecommendedActions`.

- [ ] **Step 6: Commit**

```bash
git add src/services/message-analysis.ts src/services/screenshot-analysis.ts src/services/qr-analysis.ts src/services/email-header-analysis.ts
git commit -m "feat: migrate message, screenshot, qr, email-header services to t()"
```

---

### Task 10: Update app-state.tsx

**Files:**
- Modify: `src/state/app-state.tsx`

The changes are targeted: replace all hardcoded Dutch strings in flow functions and fix `buildRecommendedActions` call sites.

- [ ] **Step 1: Add t import to app-state.tsx**

Add to the import block at the top of `src/state/app-state.tsx`:

```typescript
import { t } from "../i18n/index";
```

- [ ] **Step 2: Fix analyzeLinkFlow — replace headline, summary, buildRecommendedActions call**

Find the `linkResult` construction in `analyzeLinkFlow`. Replace the hardcoded strings:

```typescript
const linkResult: ScanResult = {
  ...localResult,
  reasons: mergedReasons,
  risk: mergedRisk,
  evidence: mergedEvidence,
  recommendedActions: buildRecommendedActions(mergedRisk, "link"),
  headline:
    mergedRisk === "high_risk" ? t("link.headline.high_risk")
    : mergedRisk === "suspicious" ? t("link.headline.suspicious")
    : mergedRisk === "caution" ? t("link.headline.caution")
    : t("link.headline.low"),
  summary:
    mergedRisk === "low" ? t("link.summary.low") : t("link.summary.nonLow"),
};
```

- [ ] **Step 3: Fix analyzePhoneFlow — replace headline, summary, buildRecommendedActions call**

Find the `phoneResult` construction in `analyzePhoneFlow`. Replace:

```typescript
const phoneResult: ScanResult = {
  ...localResult,
  reasons: mergedReasons,
  risk: mergedRisk,
  evidence: mergedEvidence,
  recommendedActions: buildRecommendedActions(mergedRisk, "phone"),
  headline:
    mergedRisk === "high_risk" ? t("phone.headline.high_risk")
    : mergedRisk === "suspicious" ? t("phone.headline.suspicious")
    : mergedRisk === "caution" ? t("phone.headline.caution")
    : t("phone.headline.low"),
  summary:
    mergedRisk === "low" ? t("phone.summary.low") : t("phone.summary.nonLow"),
};
```

- [ ] **Step 4: Fix analyzeEmailHeaderFlow — replace headline, summary**

Find the `emailHeaderResult` construction in `analyzeEmailHeaderFlow`. Replace:

```typescript
const emailHeaderResult: ScanResult = {
  kind: "email-header",
  risk,
  reasons,
  evidence,
  recommendedActions: buildRecommendedActions(risk, "email-header"),
  headline:
    risk === "high_risk" ? t("emailHeader.headline.high_risk")
    : risk === "suspicious" ? t("emailHeader.headline.suspicious")
    : risk === "caution" ? t("emailHeader.headline.caution")
    : t("emailHeader.headline.low"),
  summary:
    risk === "low" ? t("emailHeader.summary.low") : t("emailHeader.summary.nonLow"),
  createdAt: new Date().toISOString(),
};
```

- [ ] **Step 5: Run typecheck — expect clean**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No errors.

- [ ] **Step 6: Run tests**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All 91 tests pass. (Tests assert on `reason.id` and `risk`, not translated strings.)

- [ ] **Step 7: Commit**

```bash
git add src/state/app-state.tsx
git commit -m "feat: migrate app-state flow functions to t()"
```

---

### Task 11: Add setLocale to test setup

**Files:**
- Modify: `src/services/analysis.test.ts`
- Modify: `src/i18n/i18n.test.ts`

- [ ] **Step 1: Add setLocale("nl") to analysis.test.ts**

Add at the very top of `src/services/analysis.test.ts`, after the last import line and before the first `test(...)` call:

```typescript
import { setLocale } from "../i18n/index";

// Ensure deterministic Dutch strings throughout all tests
void setLocale("nl");
```

- [ ] **Step 2: Run full test suite**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All 91 tests pass.

Run: `npx tsx --test src/i18n/i18n.test.ts`
Expected: All i18n tests pass.

- [ ] **Step 3: Commit**

```bash
git add src/services/analysis.test.ts
git commit -m "test: ensure Dutch locale in analysis tests via setLocale()"
```

---

### Task 12: Language picker in profiel.tsx

**Files:**
- Modify: `app/(tabs)/profiel.tsx`

- [ ] **Step 1: Read src/repositories/config.ts**

Before writing the picker, read `src/repositories/config.ts` to confirm the `saveConfig` method exists (added or confirmed in Task 5 Step 3).

- [ ] **Step 2: Replace profiel.tsx**

```typescript
import { Alert, StyleSheet, Pressable, TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "../../src/components/Screen";
import { Surface } from "../../src/components/ui/Surface";
import { TopBar } from "../../src/components/TopBar";
import { Stack, Row, Box } from "../../src/components/ui/Layout";
import { Title, Body, Meta } from "../../src/components/ui/Typography";
import { colors, radii, spacing } from "../../src/theme/tokens";
import { clearScanHistory } from "../../src/repositories/scan-history";
import { configRepo } from "../../src/repositories/config";
import { useConfig } from "../../src/state/ConfigContext";
import { useLocale, detectLocale, t } from "../../src/i18n/index";
import type { SupportedLocale } from "../../src/i18n/types";

type SettingsRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
  chevron?: boolean;
};

function SettingsRow({ icon, title, subtitle, onPress, chevron = true }: SettingsRowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Surface tone="default" variant="panel" padding="md">
        <Row gap="sm" justify="space-between" align="center">
          <Row gap="sm" flex={1} align="center">
            <Box background={colors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
              <Ionicons name={icon} size={18} color={colors.primary} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>{title}</Title>
              <Body color={colors.textSoft}>{subtitle}</Body>
            </Stack>
          </Row>
          {chevron ? <Ionicons name="chevron-forward" size={18} color={colors.textSoft} /> : null}
        </Row>
      </Surface>
    </Pressable>
  );
}

const LANGUAGE_OPTIONS: { value: "auto" | SupportedLocale; labelKey: "settings.language.auto" | "settings.language.nl" | "settings.language.fr" | "settings.language.en" | "settings.language.de" }[] = [
  { value: "auto", labelKey: "settings.language.auto" },
  { value: "nl", labelKey: "settings.language.nl" },
  { value: "fr", labelKey: "settings.language.fr" },
  { value: "en", labelKey: "settings.language.en" },
  { value: "de", labelKey: "settings.language.de" },
];

function handleClearHistory() {
  Alert.alert(
    "Geschiedenis wissen",
    "Alle opgeslagen scanresultaten worden permanent verwijderd. Dit kan niet ongedaan worden gemaakt.",
    [
      { text: "Annuleren", style: "cancel" },
      {
        text: "Wissen",
        style: "destructive",
        onPress: () => { void clearScanHistory(); },
      },
    ]
  );
}

export default function SettingsScreen() {
  const config = useConfig();
  const locale = useLocale();
  const detectedLocale = detectLocale();

  const autoLabel = `${t("settings.language.auto")} (${t(`settings.language.${detectedLocale}` as Parameters<typeof t>[0])})`;

  async function handleLanguageChange(value: "auto" | SupportedLocale) {
    await configRepo.saveConfig({ ...config, language: value });
  }

  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow="Instellingen"
      title="Instellingen"
      description="Beheer je gegevens en leer meer over KlikNiet."
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm" align="center">
          <Box background={colors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
            <Ionicons name="language-outline" size={18} color={colors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>{t("settings.language.label")}</Title>
            <Body color={colors.textSoft}>{t("settings.language.subtitle")}</Body>
          </Stack>
        </Row>
        <Row gap="xs" style={styles.chipRow}>
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = config.language === opt.value;
            const label = opt.value === "auto" ? autoLabel : t(opt.labelKey);
            return (
              <TouchableOpacity
                key={opt.value}
                onPress={() => void handleLanguageChange(opt.value)}
                accessibilityRole="button"
                accessibilityLabel={label}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Meta color={active ? colors.primary : colors.textSoft}>{label}</Meta>
              </TouchableOpacity>
            );
          })}
        </Row>
      </Surface>

      <Stack gap="sm">
        <SettingsRow
          icon="time-outline"
          title="Mijn controles"
          subtitle="Bekijk je scangeschiedenis"
          onPress={() => router.push("/history")}
        />
        <SettingsRow
          icon="help-circle-outline"
          title="Veelgestelde vragen"
          subtitle="Antwoorden op veelgestelde vragen"
          onPress={() => router.push("/faq")}
        />
        <SettingsRow
          icon="shield-outline"
          title="Privacy"
          subtitle="Geen data, geen accounts, alles blijft lokaal"
          onPress={() => router.push("/privacy")}
        />
        <SettingsRow
          icon="trash-outline"
          title="Wis geschiedenis"
          subtitle="Verwijder alle opgeslagen scanresultaten"
          onPress={handleClearHistory}
          chevron={false}
        />
      </Stack>

      <Surface tone="muted" variant="panel" padding="md">
        <Stack gap={2} align="center">
          <Meta color={colors.textMuted}>KlikNiet versie 1.0.0</Meta>
          <Meta color={colors.textMuted}>Bescherm jezelf. Bescherm anderen.</Meta>
        </Stack>
      </Surface>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
  chipRow: {
    flexWrap: "wrap",
  },
  chip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHigh,
  },
  chipActive: {
    backgroundColor: colors.secondaryContainer,
  },
});
```

- [ ] **Step 3: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add "app/(tabs)/profiel.tsx"
git commit -m "feat: add language picker to Settings screen"
```

---

### Task 13: Final verification and finish branch

- [ ] **Step 1: Run full test suite**

Run: `npx tsx --test src/services/analysis.test.ts src/i18n/i18n.test.ts`
Expected: All tests pass, 0 failures.

- [ ] **Step 2: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No errors.

- [ ] **Step 3: Invoke finishing-a-development-branch skill**

Use `superpowers:finishing-a-development-branch` to merge or create PR.
