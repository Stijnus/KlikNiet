# i18n Gap Fix — Design Spec

**Date:** 2026-05-02
**Status:** Draft

## Overview

Fix 5 categories of i18n gaps in the KlikNiet codebase:

1. 13 translation keys missing from fr/en/de (exist in nl.json, used in production code)
2. ~60 hardcoded Dutch strings across 5 files (settings, nood, profiel, risk-visuals, config, emergency repo)
3. Screens not re-rendering on language change (only settings.tsx subscribes to locale)
4. `expo-localization` not listed in `package.json` dependencies
5. `i18n.lock` out of sync with `nl.json`

Total impact: 13 backfilled keys + ~60 new keys added to all 4 locale files, ~6 source files modified, 2 new exports (useT hook), ~20 component files migrated to useT().

---

## Architecture

Four independent work units (no shared state or sequential dependency):

```
┌─────────────────────────────┐
│  Section 1: Missing Keys    │  → Append 13 keys to fr/en/de.json
│  (13 keys, 3 files)         │
├─────────────────────────────┤
│  Section 2: Hardcoded       │  → Add ~60 keys to nl.json
│  String Extraction          │    Translate to fr/en/de.json
│  (~60 keys, 7 files mod)    │    Replace raw strings in source files
├─────────────────────────────┤
│  Section 3: useT() Hook     │  → New hook in src/i18n/index.ts
│  (1 file new export,        │    Migrate all React components
│   ~20 files migrated)        │    Service files keep import { t }
├─────────────────────────────┤
│  Section 4: Minor Fixes     │  → package.json + i18n.lock
│  (2 files)                  │
└─────────────────────────────┘
```

### Files modified vs created

**Modified:**
- `src/i18n/locales/nl.json` — new keys
- `src/i18n/locales/fr.json` — backfill + new keys
- `src/i18n/locales/en.json` — backfill + new keys
- `src/i18n/locales/de.json` — backfill + new keys
- `src/i18n/index.ts` — new `useT()` export
- `src/theme/risk-visuals.ts` — labels → t() calls
- `app/(tabs)/settings.tsx` — hardcoded → t()
- `app/(tabs)/nood.tsx` — hardcoded → t()
- `app/(tabs)/profiel.tsx` — hardcoded → t()
- `src/repositories/emergency.ts` — checklist/action data → key refs
- `src/domain/config.ts` — emergency contact labels → key refs
- `package.json` — add expo-localization
- `i18n.lock` — regenerate

**Not created** — no new files needed.

---

## Section 1: Missing Key Backfill

### Keys to add to fr.json, en.json, de.json

These keys exist in `nl.json` but NOT in the other locale files. Insert at correct position matching nl.json sort order.

| Key | nl.json value |
|-----|--------------|
| `link.validate.tooLong` | Deze link is te lang om betrouwbaar op je toestel te controleren. |
| `alerts.loading.title` | Meldingen ophalen |
| `alerts.loading.body` | We halen de nieuwste waarschuwingen op bij Safeonweb. |
| `alerts.error.title` | Meldingen niet bereikbaar |
| `alerts.error.body` | De live feed kon niet worden geladen. Controleer je verbinding en probeer opnieuw. |
| `alerts.error.retry` | Opnieuw proberen |
| `alerts.fallback.body` | Live meldingen zijn tijdelijk niet bereikbaar. Je ziet lokale voorbeeldmeldingen. |
| `profile.fieldName` | Naam |
| `profile.fieldEmail` | E-mail |
| `profile.fieldPhone` | Telefoon |
| `profile.fieldNamePlaceholder` | Voeg je naam toe |
| `profile.fieldEmailPlaceholder` | Voeg je e-mailadres toe |
| `profile.fieldPhonePlaceholder` | Voeg je telefoonnummer toe |

### Translations (Google Translate NL→target)

#### fr.json additions

```json
"link.validate.tooLong": "Ce lien est trop long pour être vérifié de manière fiable sur votre appareil.",
"alerts.loading.title": "Récupération des alertes",
"alerts.loading.body": "Nous récupérons les dernières alertes de Safeonweb.",
"alerts.error.title": "Alertes indisponibles",
"alerts.error.body": "Le flux en direct n'a pas pu être chargé. Vérifiez votre connexion et réessayez.",
"alerts.error.retry": "Réessayer",
"alerts.fallback.body": "Les alertes en direct sont temporairement indisponibles. Vous voyez des exemples locaux.",
"profile.fieldName": "Nom",
"profile.fieldEmail": "E-mail",
"profile.fieldPhone": "Téléphone",
"profile.fieldNamePlaceholder": "Ajoutez votre nom",
"profile.fieldEmailPlaceholder": "Ajoutez votre adresse e-mail",
"profile.fieldPhonePlaceholder": "Ajoutez votre numéro de téléphone"
```

#### en.json additions

```json
"link.validate.tooLong": "This link is too long to reliably verify on your device.",
"alerts.loading.title": "Fetching alerts",
"alerts.loading.body": "We are fetching the latest alerts from Safeonweb.",
"alerts.error.title": "Alerts unavailable",
"alerts.error.body": "The live feed could not be loaded. Check your connection and try again.",
"alerts.error.retry": "Try again",
"alerts.fallback.body": "Live alerts are temporarily unavailable. You are viewing local sample alerts.",
"profile.fieldName": "Name",
"profile.fieldEmail": "Email",
"profile.fieldPhone": "Phone",
"profile.fieldNamePlaceholder": "Add your name",
"profile.fieldEmailPlaceholder": "Add your email address",
"profile.fieldPhonePlaceholder": "Add your phone number"
```

#### de.json additions

```json
"link.validate.tooLong": "Dieser Link ist zu lang, um zuverlässig auf Ihrem Gerät überprüft zu werden.",
"alerts.loading.title": "Benachrichtigungen abrufen",
"alerts.loading.body": "Wir rufen die neuesten Warnungen von Safeonweb ab.",
"alerts.error.title": "Benachrichtigungen nicht erreichbar",
"alerts.error.body": "Der Live-Feed konnte nicht geladen werden. Überprüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
"alerts.error.retry": "Erneut versuchen",
"alerts.fallback.body": "Live-Benachrichtigungen sind vorübergehend nicht verfügbar. Sie sehen lokale Beispielbenachrichtigungen.",
"profile.fieldName": "Name",
"profile.fieldEmail": "E-Mail",
"profile.fieldPhone": "Telefon",
"profile.fieldNamePlaceholder": "Fügen Sie Ihren Namen hinzu",
"profile.fieldEmailPlaceholder": "Fügen Sie Ihre E-Mail-Adresse hinzu",
"profile.fieldPhonePlaceholder": "Fügen Sie Ihre Telefonnummer hinzu"
```

---

## Section 2: Hardcoded String Extraction

### 2a — `src/theme/risk-visuals.ts`

**Problem:** `label` and `shortLabel` are hardcoded Dutch in a theme constants file, used in emergency screen and result screen for risk interpolation.

**Solution:** Remove `label`/`shortLabel` fields from `RiskVisual` type. Create helper functions that resolve labels via `t()`.

**Type change:**
```ts
// Remove: label: string; shortLabel: string;
// Remove all label/shortLabel values from riskVisuals record
```

**New exports:**
```ts
import { t } from "../i18n/index";
import type { TranslationKey } from "../i18n/types";

const riskLabelKeys: Record<RiskLevel, { label: TranslationKey; shortLabel: TranslationKey }> = {
  low: { label: "risk.low.label", shortLabel: "risk.low.shortLabel" },
  caution: { label: "risk.caution.label", shortLabel: "risk.caution.shortLabel" },
  suspicious: { label: "risk.suspicious.label", shortLabel: "risk.suspicious.shortLabel" },
  high_risk: { label: "risk.highRisk.label", shortLabel: "risk.highRisk.shortLabel" },
};

export function getRiskLabel(risk: RiskLevel): string {
  return t(riskLabelKeys[risk].label);
}

export function getRiskShortLabel(risk: RiskLevel): string {
  return t(riskLabelKeys[risk].shortLabel);
}
```

**New i18n keys (nl.json):**
```json
"risk.low.label": "Laag risico",
"risk.low.shortLabel": "Veilig",
"risk.caution.label": "Controle nodig",
"risk.caution.shortLabel": "Controle",
"risk.suspicious.label": "Verdacht",
"risk.suspicious.shortLabel": "Verdacht",
"risk.highRisk.label": "Hoog risico",
"risk.highRisk.shortLabel": "Hoog risico"
```

**Impact check:** Code that accesses `riskVisuals[risk].label` or `.shortLabel` must be changed to `getRiskLabel(risk)` / `getRiskShortLabel(risk)`. Search scope: result screen, emergency screen, and any component using riskVisuals.

### 2b — `app/(tabs)/settings.tsx`

**Problem:** ~22 hardcoded Dutch strings in UI labels, segmented controls, alert dialogs, settings rows.

**New i18n keys (nl.json):**

```json
"settings.theme.label": "Weergave",
"settings.theme.subtitleSystem": "Volgt systeem",
"settings.theme.subtitleFixed": "Kies een vaste appweergave",
"settings.theme.system": "Systeem",
"settings.theme.light": "Licht",
"settings.theme.dark": "Donker",

"settings.haptics.label": "Haptische feedback",
"settings.haptics.subtitleOn": "Trillingen bij risicowaarschuwingen",
"settings.haptics.subtitleOff": "Geen trillingen",
"settings.haptics.on": "Aan",
"settings.haptics.off": "Uit",

"settings.row.history": "Mijn controles",
"settings.row.historySubtitle": "Bekijk je scangeschiedenis",
"settings.row.faq": "Veelgestelde vragen",
"settings.row.faqSubtitle": "Antwoorden op veelgestelde vragen",
"settings.row.clearHistory": "Wis geschiedenis",
"settings.row.clearHistorySubtitle": "Verwijder alle opgeslagen scanresultaten",
"settings.row.sentryTest": "Sentry test",
"settings.row.sentryTestSubtitle": "Verzend een testfout naar Sentry",
"settings.row.logout": "Uitloggen",

"settings.alert.clearHistory.title": "Geschiedenis wissen",
"settings.alert.clearHistory.body": "Alle opgeslagen scanresultaten worden permanent verwijderd. Dit kan niet ongedaan worden gemaakt.",
"settings.alert.clearHistory.cancel": "Annuleren",
"settings.alert.clearHistory.confirm": "Wissen",

"settings.alert.sentry.inactive": "Sentry niet actief",
"settings.alert.sentry.inactiveBody": "Geen ID.\n\nProject: {{projectId}}\nOmgeving: {{environment}}",
"settings.alert.sentry.sent": "Sentry test verzonden",
"settings.alert.sentry.sentBody": "Event ID: {{eventId}}\nTest ID: {{testId}}\nFlush: {{flushStatus}}",
"settings.alert.sentry.flushOk": "ok",
"settings.alert.sentry.flushNotConfirmed": "niet bevestigd"
```

**Code changes in settings.tsx:**
- THEME_OPTIONS array: replace `label: "Systeem"` etc. with `labelKey` and resolve via `t()` at render time
- All headings/subtitles: replace with `t()` calls
- `handleClearHistory` Alert.alert: replace strings with `t()` calls
- `handleSentrySmokeTest` Alert.alert: replace with `t()` calls using interpolation
- All SettingsRow title/subtitle props: replace with `t()` calls

### 2c — `app/(tabs)/nood.tsx` + `src/repositories/emergency.ts`

**Problem:** Emergency screen has hardcoded Dutch headings, tips, checklist items, and action labels.

**New i18n keys (nl.json):**

```json
"emergency.official.title": "Officiële hulpkanalen",

"emergency.tips.safeChannels.title": "Gebruik alleen kanalen die je zelf opent",
"emergency.tips.safeChannels.subtitle": "Typ adressen of nummers zelf in via een officiële website, app of kaart.",
"emergency.tips.verify.title": "Controleer meldingen op misbruik",
"emergency.tips.verify.subtitle": "Kijk in je bankapp, mailbox en accountbeveiliging of er onverwachte acties zijn.",

"emergency.checklist.link.1": "Open de link niet opnieuw en sluit het bericht.",
"emergency.checklist.link.2": "Ga zelf naar de officiële website of app van de organisatie.",
"emergency.checklist.link.3": "Wijzig wachtwoorden als je toch al gegevens hebt ingevuld.",
"emergency.checklist.link.4": "Controleer je bank- en accountmeldingen op misbruik.",

"emergency.checklist.phone.1": "Stop het gesprek of antwoord niet meer op het bericht.",
"emergency.checklist.phone.2": "Deel geen codes, betaalgegevens of identiteitsinformatie.",
"emergency.checklist.phone.3": "Bel de organisatie terug via een officieel nummer dat je zelf opzoekt.",
"emergency.checklist.phone.4": "Blokkeer het nummer als het gesprek manipulatief of herhaald is.",

"emergency.checklist.screenshot.1": "Klik nergens op vanuit het bericht of de afgebeelde pagina.",
"emergency.checklist.screenshot.2": "Controleer afzender, kanaal en timing via officiële kanalen.",
"emergency.checklist.screenshot.3": "Verwijder het bericht pas nadat je het veilig hebt gemeld.",
"emergency.checklist.screenshot.4": "Waarschuw huisgenoten of collega's als het om een lopende campagne lijkt te gaan.",

"emergency.checklist.message.1": "Open links in het bericht niet opnieuw en verwijder het bericht.",
"emergency.checklist.message.2": "Ga zelf naar de officiële website of app van de organisatie.",
"emergency.checklist.message.3": "Wijzig wachtwoorden als je toch al gegevens hebt ingevuld.",
"emergency.checklist.message.4": "Controleer je bank- en accountmeldingen op misbruik.",

"emergency.checklist.qr.1": "Scan de QR-code niet opnieuw en verwijder het bericht.",
"emergency.checklist.qr.2": "Ga zelf naar de officiële website of app van de organisatie.",
"emergency.checklist.qr.3": "Wijzig wachtwoorden als je toch al gegevens hebt ingevuld.",
"emergency.checklist.qr.4": "Controleer je bank- en accountmeldingen op misbruik.",

"emergency.checklist.emailHeader.1": "Open geen links of bijlagen in de verdachte e-mail.",
"emergency.checklist.emailHeader.2": "Rapporteer de e-mail als phishing via je e-mailclient.",
"emergency.checklist.emailHeader.3": "Wijzig wachtwoorden als je toch al gegevens hebt ingevuld.",
"emergency.checklist.emailHeader.4": "Controleer je bank- en accountmeldingen op misbruik.",

"emergency.contact.bankApp.label": "Controleer je bankapp",
"emergency.contact.bankApp.description": "Open alleen de officiële app of website om te controleren of er acties nodig zijn."
```

**Code changes:**

1. **`src/repositories/emergency.ts`:**
   - Change `defaultChecklist` type from `Record<ScanKind, string[]>` to `Record<ScanKind, TranslationKey[]>`
   - Replace inline Dutch strings with TranslationKey values (the `emergency.checklist.*` keys above)
   - Change `bankAppAction.label`/`description` to use key strings:
     ```ts
     label: "emergency.contact.bankApp.label" as TranslationKey,
     description: "emergency.contact.bankApp.description" as TranslationKey,
     ```
   - Update `getEmergencyChecklist` return type to `TranslationKey[]`

2. **`app/(tabs)/nood.tsx`:**
   - Change checklist rendering from `{step}` to `{t(step as TranslationKey)}`
   - Change action button text from `{action.label}` to `{t(action.label as TranslationKey)}`
   - Replace hardcoded "Officiële hulpkanalen" heading with `{t("emergency.official.title")}`
   - Replace hardcoded Cell title/subtitle strings with `t()` calls

### 2d — `app/(tabs)/profiel.tsx`

**Problem:** Photo change labels, changelog "current" badge, version history heading, footer text are hardcoded Dutch.

**New i18n keys (nl.json):**

```json
"profile.photoA11y": "Profielfoto wijzigen",
"profile.changePhoto": "Foto wijzigen",
"profile.addPhoto": "Foto toevoegen",
"profile.changelog.current": "Huidig",
"profile.versionHistory": "Versiegeschiedenis",
"profile.footer.version": "KlikNiet versie {{version}}",
"profile.footer.tagline": "Bescherm jezelf. Bescherm anderen."
```

**Note:** The `CHANGELOG` array (version dates like "Mei 2026" and bullet point descriptions like "Officiële eerste release") stays as-is — these are historical data in Dutch, not UI strings that need real-time language switching.

**Code changes:**
- Replace accessibility label string with `t("profile.photoA11y")`
- Replace avatar hint text with conditional `t("profile.changePhoto")` / `t("profile.addPhoto")`
- Replace "Huidig" badge with `t("profile.changelog.current")`
- Replace "Versiegeschiedenis" heading with `t("profile.versionHistory")`
- Replace footer "KlikNiet versie X" with `t("profile.footer.version", { version: APP_VERSION })`
- Replace footer tagline with `t("profile.footer.tagline")`
- Change `import { t }` to `import { useT }` in the component

### 2e — `src/domain/config.ts` emergency contacts

**Problem:** Emergency contact labels and descriptions in `defaultConfig` are hardcoded Dutch, used as-is in nood screen button text.

**Existing keys to add:**
```json
"emergency.contact.safeonweb.label": "Open Safeonweb",
"emergency.contact.safeonweb.description": "Officiële Belgische cybersecuritydienst",
"emergency.contact.police.label": "Bel lokale politie",
"emergency.contact.police.description": "Meld phishing bij de politie"
```

**Code changes in `config.ts`:**
- Change emergency contact `label`/`description` values FROM raw Dutch TO translation key strings:
  ```ts
  label: "emergency.contact.safeonweb.label",
  description: "emergency.contact.safeonweb.description",
  ```
  ```ts
  label: "emergency.contact.police.label",
  description: "emergency.contact.police.description",
  ```

**Code changes in `app/(tabs)/nood.tsx`:**
- In the actions render loop, change `{action.label}` to `{t(action.label as TranslationKey)}`
- (Same as already noted in 2c)

---

## Section 3: `useT()` Hook

### Problem

When locale changes via `setLocale()`, the event listeners fire and `currentStrings` updates — but only `settings.tsx` subscribes via `useLocale()`. All other screens using raw `import { t }` have no way to know the locale changed, so they show stale translations until the user navigates away and back.

### Solution: New `useT()` export

Add to `src/i18n/index.ts`:

```ts
export function useT(): typeof t {
  const { useState, useEffect } = require("react") as typeof import("react");
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    const update = () => forceUpdate((n) => n + 1);
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);
  return t;
}
```

`t()` reads from module-level `currentStrings`, so after `setLocale()` updates it and fires listeners, the re-rendered component calls `t()` again with the new strings.

### Migration scope

**Files that MUST migrate from `import { t }` to `import { useT }`** (React components):

All screens and components in `app/` and `src/components/` that import `t()`:
- `app/(tabs)/_layout.tsx`
- `app/(tabs)/index.tsx` (home)
- `app/(tabs)/nood.tsx`
- `app/(tabs)/profiel.tsx`
- `app/(tabs)/settings.tsx`
- `app/(tabs)/alerts.tsx`
- `app/link-check.tsx`
- `app/number-check.tsx`
- `app/screenshot-check.tsx`
- `app/result.tsx`
- `app/faq.tsx`
- `app/history.tsx`
- `app/privacy.tsx`
- `src/components/RiskPanel.tsx`
- `src/components/RiskBadge.tsx`
- `src/components/ScanInput.tsx` (if it uses t())
- Any other component with `import { t } from`

**Files that KEEP `import { t }`** (service/module files — no React, no re-render needed):

- `src/services/link-analysis.ts`
- `src/services/phone-analysis.ts`
- `src/services/screenshot-analysis.ts`
- `src/services/analysis-helpers.ts`
- `src/state/app-state.tsx` (uses t() for building actions — check if this is a component/hook that needs it)
- `src/theme/risk-visuals.ts` (uses t() after 2a changes — is imported by components, so needs useT() there instead; the getRiskLabel functions will be called from within component render, so they use the CURRENT strings via t() and the component's useT() subscription handles re-render)

**Pattern for migration:**
```tsx
// Before:
import { t } from "../../src/i18n/index";
// t("some.key") used throughout

// After:
import { useT } from "../../src/i18n/index";
const t = useT();
// t("some.key") used throughout — no other changes needed
```

### `useLocale()` preserved

`useLocale()` is kept for components that need the raw locale value (e.g., `settings.tsx` uses it for the auto-label display).

---

## Section 4: Minor Fixes

### `expo-localization` in `package.json`

Add to dependencies:
```json
"expo-localization": "~16.0.0"
```
(Version matching the Expo SDK version used in the project)

### `i18n.lock` regeneration

Run the Lingo.dev sync command (or manually update the lockfile) to include all new and backfilled keys:

```bash
npx lingo-dev sync
```

If no Lingo.dev CLI is available, manually update `i18n.lock` to reflect the new key set from nl.json.

---

## Translation Values for fr/en/de (all new keys)

For each of the ~60 new keys in Section 2, Google Translate NL→FR, NL→EN, NL→DE will be used. The translations will be generated during implementation and inserted into the respective locale files matching nl.json key ordering.

### Special cases

- `settings.alert.sentry.flushOk` / `settings.alert.sentry.flushNotConfirmed`: these are debug-only strings (Sentry test is hidden in production), keep NL values in all locales as-is OR translate literally
- `emergency.checklist.*` keys: many share identical translated values across scan kinds in fr/en/de (e.g., "Wijzig wachtwoorden..." appears in link.3, message.3, qr.3, emailHeader.3). This is intentional — nl.json defines the canonical mapping, other locales follow.

---

## Testing

### Existing tests to verify

```bash
npm test   # Runs src/i18n/i18n.test.ts (9 unit tests)
```

### New test coverage needed

1. `useT()` hook: verify it returns a callable `t` function, verify subscription triggers re-render
2. `getRiskLabel()` / `getRiskShortLabel()`: verify correct label returned for each RiskLevel
3. Verify all new keys exist in all 4 locale files after implementation
4. Spot-check: render settings screen in FR, verify no raw Dutch key strings appear as fallback

### Type safety

Since `TranslationKey = keyof typeof nl.json`, adding new keys to `nl.json` automatically provides type safety. Code using non-existent keys will fail `npm run typecheck`.

---

## Edge Cases

- **Existing AsyncStorage user data**: Users who previously saved config with raw Dutch emergency contact labels will now get translation keys stored. The config migration (schemaVersion bump) is NOT needed because labels are resolved at render time via `t()` — the stored string is the key, not the display value.
- **Sentry alert `flushStatus`**: dynamic string "ok" / "niet bevestigd" — translate these in the Sentry alert context since they're tech-speak that users see. Use `settings.alert.sentry.flushOk` / `settings.alert.sentry.flushNotConfirmed`.
- **risk-visuals.ts import cycle**: `getRiskLabel()` imports `t` from `../i18n/index`. risk-visuals.ts is imported by components that use `useT()`. The `t` function reads module-level `currentStrings` which is fine — no cycle. Components re-render via `useT()`, the risk label functions resolve correctly.
