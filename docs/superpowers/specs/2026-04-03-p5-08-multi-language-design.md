# P5-08: Multi-Language Support — Design Spec

**Date:** 2026-04-03  
**Status:** Approved

## Overview

Add Dutch / French / English / German language support to KlikNiet. All UI strings, validation errors, reason labels, reason details, and recommended actions are translated. The app auto-detects the device locale and allows a manual override in Settings.

## Supported Locales

| Code | Language | Notes |
|------|----------|-------|
| `nl` | Nederlands | Default and fallback for all missing keys |
| `fr` | Français | Required for Belgian French speakers |
| `en` | English | International fallback |
| `de` | Deutsch | Belgian German community |

## Architecture

### i18n Module — `src/i18n/`

```
src/i18n/
  index.ts          — setLocale(), t(), useLocale(), detectLocale()
  types.ts          — SupportedLocale, TranslationKey
  locales/
    nl.json         — Dutch (canonical source of truth)
    fr.json         — French
    en.json         — English
    de.json         — German
```

**`t(key, vars?)`** is a plain module-level function, not a React hook, so service files can call it directly. It reads from a module-level `currentLocale` variable. Missing keys fall back to the Dutch value from `nl.json`. If the key is missing in Dutch too, the key string itself is returned (safe degradation).

**Interpolation** uses `{{variable}}` placeholders:
```json
"emailHeader.reason.replytoMismatch.detail": "De e-mail komt van {{fromDomain}}, maar antwoorden gaan naar {{replyToDomain}}."
```
```typescript
t("emailHeader.reason.replytoMismatch.detail", { fromDomain, replyToDomain })
```

**`setLocale(locale: SupportedLocale)`** updates the module-level state and notifies all `useLocale()` subscribers.

**`useLocale()`** is a React hook that subscribes to locale changes via a simple event emitter. Components that render translated text call this hook so they re-render when the language changes. Components that only render static structure do not need it.

**`detectLocale()`** is a pure function: reads `Localization.locale` from `expo-localization`, extracts the language prefix (`"fr-BE"` → `"fr"`), maps to `SupportedLocale`. Unmapped locales fall back to `"nl"`.

### TranslationKey Type

`TranslationKey` is a union type derived from the flat keys in `nl.json`. TypeScript enforces that `t()` is only called with valid keys — typos become compile errors.

```typescript
export type TranslationKey = keyof typeof import("./locales/nl.json");
```

## Language Storage & Detection

`AppConfig` gains one new field:

```typescript
language: "auto" | SupportedLocale  // default: "auto"
```

**Resolution in `ConfigProvider`:**
1. Config loads from storage (or uses `defaultConfig`)
2. If `language === "auto"` → call `detectLocale()` to read device locale
3. Otherwise use `config.language` directly
4. Call `setLocale(resolved)` — all components re-render

When the user manually changes the language in Settings, `configRepo.saveConfig()` is called. `ConfigProvider` re-runs the resolution logic and calls `setLocale()` again.

## String Key Namespaces

All keys live in flat dot-namespaced JSON files. `nl.json` is the canonical source — every key that exists in `nl.json` must exist in all other locale files.

| Namespace | Contents |
|-----------|----------|
| `common.*` | Shared UI: buttons, retry, example, back, "Analyseer", risk badge labels |
| `risk.*` | Risk level labels and descriptions (low/caution/suspicious/high_risk) |
| `home.*` | Home tab: tagline, tile labels, hero card text |
| `result.*` | Result screen: headlines, summaries, share message, service banner |
| `link.*` | Link check: screen UI, validation errors, all reason labels/details |
| `phone.*` | Phone check: screen UI, validation errors, all reason labels/details |
| `message.*` | Message check: screen UI, validation errors, all reason labels/details |
| `screenshot.*` | Screenshot check: screen UI, signal labels and descriptions |
| `qr.*` | QR check: screen UI, validation errors, all reason labels/details |
| `emailHeader.*` | Email header check: screen UI, validation errors, all reason labels/details |
| `emergency.*` | Nood tab: checklist items per ScanKind, action labels |
| `alerts.*` | Alerts tab: UI strings, tag labels |
| `settings.*` | Profiel tab: section labels, language picker options, version string |

### Example key structure

```json
{
  "link.screen.title": "Controleer een link",
  "link.screen.description": "Plak een URL…",
  "link.validate.empty": "Plak eerst een link om te controleren.",
  "link.validate.spaces": "Deze link bevat spaties en lijkt daardoor onvolledig of onjuist.",
  "link.reason.shortener.label": "Linkverkortingsdienst herkend",
  "link.reason.shortener.detail": "De link gebruikt {{host}}, een dienst die de echte bestemming verbergt.",
  "common.analyze": "Analyseer",
  "common.retry": "Probeer opnieuw",
  "common.scanKind.link": "link",
  "common.scanKind.phone": "oproep of chat",
  "common.scanKind.email-header": "e-mail",
  "risk.high_risk.label": "Hoog risico",
  "settings.language.auto": "Auto",
  "settings.language.nl": "Nederlands",
  "settings.language.fr": "Français",
  "settings.language.en": "English",
  "settings.language.de": "Deutsch"
}
```

## Service Layer Changes

Every service function that currently returns hardcoded Dutch strings is updated to call `t()`:

- `prepare*Input()` validation error strings → `t("*.validate.*")`
- `build*Reasons()` label and detail strings → `t("*.reason.*.label")` / `t("*.reason.*.detail", vars?)`
- `buildRecommendedActions(risk, kind)` — **signature change**: second argument changes from `kindLabel: string` (Dutch) to `kind: ScanKind`. The function calls `t("common.scanKind.${kind}")` internally for any interpolated text.

## Settings UI

Language picker added to `app/(tabs)/profiel.tsx` as a new `Surface` section above the existing rows. Uses the same pill/chip pattern as the message source selector in `message-check.tsx`:

```
[ Auto (Nederlands) ]  [ Nederlands ]  [ Français ]  [ English ]  [ Deutsch ]
```

"Auto" shows the currently detected locale in parentheses so users understand what was detected.

Selecting a language calls:
```typescript
configRepo.saveConfig({ ...config, language: picked })
```

## Testing

Existing tests assert on `reason.id` and `risk` — not on translated string content — so they are already language-agnostic. A single `setLocale("nl")` call at the top of `analysis.test.ts` ensures deterministic Dutch output for any tests that do check string values. No other test changes are required.

## Migration Notes

- `defaultConfig.language` defaults to `"auto"` — existing users get auto-detection on first load after update, no action required
- All Dutch strings currently in service files move to `nl.json` — no user-visible change for Dutch users
- `buildRecommendedActions` call sites in `app-state.tsx` change from passing a Dutch string (`"oproep of chat"`) to passing the `ScanKind` value (`"phone"`)
