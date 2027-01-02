<p align="center">
  <img src="docs/brand/hero.png" alt="KlikNiet — Check first, then click." width="100%">
</p>

<p align="center">
  <b>Check first, then click.</b><br>
  A Dutch-first Benelux anti-phishing app built with Expo, React Native, and TypeScript:<br>
  check links, messages, phone numbers, email headers, QR codes, and screenshots before acting.
</p>

<p align="center">
  <a href="#demo">
    <img src="https://img.shields.io/badge/Watch-Demo-0A6B4B?style=for-the-badge&logo=expo&logoColor=white" alt="Watch the KlikNiet walkthrough demo">
  </a>
  <a href="#run-locally">
    <img src="https://img.shields.io/badge/Run-Locally-06231F?style=for-the-badge&logo=react&logoColor=white" alt="Run KlikNiet locally">
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/platforms-iOS%20%C2%B7%20Android%20%C2%B7%20Web-0A6B4B?style=flat-square" alt="iOS, Android, and Web">
  <img src="https://img.shields.io/badge/Expo%2054-React%20Native%200.81-06231F?style=flat-square&logo=expo&logoColor=white" alt="Expo 54 and React Native 0.81">
  <img src="https://img.shields.io/badge/languages-NL%20%C2%B7%20FR%20%C2%B7%20EN%20%C2%B7%20DE-0A6B4B?style=flat-square" alt="Dutch, French, English, and German">
  <img src="https://img.shields.io/badge/license-MIT-06231F?style=flat-square" alt="MIT license">
  <img src="https://img.shields.io/badge/accounts-none-0A6B4B?style=flat-square" alt="No accounts required">
</p>

<p align="center">
  <sub>Core analysis runs on-device with no account and no cloud history sync.<br>
  Optional Supabase-backed enrichment (Safe Browsing, VirusTotal, RDAP, Tellows, IP reputation, email headers)<br>
  can be disabled with <code>EXPO_PUBLIC_USE_REMOTE=false</code>. Crash diagnostics are off by default.</sub>
</p>

---

## Contents

[Demo](#demo) · [Screens](#screens) · [What's inside](#whats-inside) ·
[Scan channels](#scan-channels) · [Proactive & native protection](#proactive--native-protection) ·
[Benelux alerts & emergency help](#benelux-alerts--emergency-help) ·
[Privacy & safety model](#privacy--safety-model) · [Run locally](#run-locally) ·
[Tests](#tests) · [Limitations](#limitations) · [Development](#development) ·
[Project layout](#project-layout) · [License](#license)

## Demo

Paste a suspicious link into the universal smart box, inspect the signals without opening the page, review the evidence on the shared result screen, check off emergency steps, and browse live Benelux alerts:

<p align="center">
  <a href="docs/screenshots/demo.webp"><img src="docs/screenshots/demo.webp" alt="KlikNiet animated walkthrough: universal smart input, link inspection, high-risk verdict, interactive emergency checklist, and Benelux alerts" width="100%"></a>
</p>

<p align="center">
  <sub>Recorded directly from the running Expo web build via headless Chrome — no mockups or staged UI.</sub>
</p>

### Try it live in your browser

You can run the full interactive app locally on web with no Xcode or Android SDK setup:

```sh
npm install
EXPO_PUBLIC_USE_REMOTE=false npm run web
```

Local link, message, phone, QR, and screenshot checklist checks work out of the box offline.

## Screens

Every screen below is a real capture of the built app in English (using the **Mint & Peach Editorial Command** light appearance, plus a **Deep Pine Night** dark-mode preview). Dutch (primary), French, English, and German ship built-in.

| Home (Light) | Home (Dark) | High-Risk Result |
| :---: | :---: | :---: |
| <a href="docs/screenshots/home.webp"><img src="docs/screenshots/home.webp" alt="KlikNiet Home screen in light mode with universal smart input, channel pills, Family Safety card, and emergency strip" width="260"></a> | <a href="docs/screenshots/home-dark.webp"><img src="docs/screenshots/home-dark.webp" alt="KlikNiet Home screen in Deep Pine Night dark mode" width="260"></a> | <a href="docs/screenshots/result-high-risk.webp"><img src="docs/screenshots/result-high-risk.webp" alt="Shared result screen displaying a high-risk phishing verdict, clear reasons, and observed details" width="260"></a> |
| <sub>Universal smart input, channel pills, prevention card, emergency strip, and alert preview.</sub> | <sub>Complete Deep Pine Night palette — switchable in Settings or synced with system.</sub> | <sub>Red is reserved strictly for high risk. Every verdict lists exact signals and evidence.</sub> |

| Link Check | Message Check | Number Check |
| :---: | :---: | :---: |
| <a href="docs/screenshots/link-check.webp"><img src="docs/screenshots/link-check.webp" alt="Link Check screen with example suspicious URL ready to inspect" width="260"></a> | <a href="docs/screenshots/message-check.webp"><img src="docs/screenshots/message-check.webp" alt="Message Check screen with channel selector and suspicious SMS example" width="260"></a> | <a href="docs/screenshots/number-check.webp"><img src="docs/screenshots/number-check.webp" alt="Number Check screen with example international phone number and verification checklist" width="260"></a> |
| <sub>Inspect URL structure, shorteners, and brand impersonation without opening the site.</sub> | <sub>Check SMS, WhatsApp, email, or Messenger text with embedded link extraction.</sub> | <sub>Transparent format analysis plus optional community reputation lookup.</sub> |

| Email & Forward-to-Scan | QR Code Check | Screenshot OCR & Checklist |
| :---: | :---: | :---: |
| <a href="docs/screenshots/email-header-check.webp"><img src="docs/screenshots/email-header-check.webp" alt="Email header check showing Forward-to-Scan personal inbox address and Headers / .eml toggle" width="260"></a> | <a href="docs/screenshots/qr-check.webp"><img src="docs/screenshots/qr-check.webp" alt="QR code check screen with camera scanner and manual QR payload input" width="260"></a> | <a href="docs/screenshots/screenshot-check.webp"><img src="docs/screenshots/screenshot-check.webp" alt="Screenshot check screen with on-device OCR note and guided 7-signal checklist" width="260"></a> |
| <sub>Forward raw emails or paste headers / <code>.eml</code> for SPF, DKIM, and DMARC checks.</sub> | <sub>Scan with camera or paste payload; URLs run through the full link pipeline.</sub> | <sub>On-device OCR (Apple Vision / ML Kit) and QR extraction paired with a guided checklist.</sub> |

| Benelux Live Alerts | Emergency Triage | Family Safety |
| :---: | :---: | :---: |
| <a href="docs/screenshots/alerts.webp"><img src="docs/screenshots/alerts.webp" alt="Benelux Live Alerts feed showing official Safeonweb and GBA warnings with category filters" width="260"></a> | <a href="docs/screenshots/emergency.webp"><img src="docs/screenshots/emergency.webp" alt="Emergency triage screen with Warm Coral hero card, scenario chips, and interactive step-by-step checklist" width="260"></a> | <a href="docs/screenshots/family-safety.webp"><img src="docs/screenshots/family-safety.webp" alt="Family safety screen with local-only family codeword and 5 anti-scam rules" width="260"></a> |
| <sub>Official BE, NL, and LU advisories with filters and labelled offline examples.</sub> | <sub>Card Stop, 24/7 bank fraud lines, scenario picker, and checkable recovery steps.</sub> | <sub>Device-only family codeword (never shared) and shareable household rules.</sub> |

<table align="center">
  <tr>
    <th align="center">Phishing Practice Quiz</th>
    <th align="center">Settings</th>
  </tr>
  <tr>
    <td align="center"><a href="docs/screenshots/quiz.webp"><img src="docs/screenshots/quiz.webp" alt="Interactive phishing practice quiz showing a realistic fake bpost SMS scenario" width="260"></a></td>
    <td align="center"><a href="docs/screenshots/settings.webp"><img src="docs/screenshots/settings.webp" alt="Settings screen showing language, appearance, haptic feedback, and opt-in technical diagnostics" width="260"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>Realistic BE, NL, and LU scenarios to train scam recognition.</sub></td>
    <td align="center"><sub>Language (NL/FR/EN/DE), theme, haptics, release channel, and privacy controls.</sub></td>
  </tr>
</table>

## What's inside

| Module | What it does |
| --- | --- |
| **Universal Smart Input** | One paste box on Home that auto-classifies links, phone numbers, SMS/chat messages, raw email headers, full `.eml` messages, and exported WhatsApp chats, routing straight into the right check flow. |
| **Link Check** | Evaluates URL structure locally (HTTP, shorteners, free-hosting abuse, suspicious subdomains, misleading `@` login syntax, brand impersonation, pressure terms) and optionally enriches with RDAP domain age, Google Safe Browsing, VirusTotal, redirect resolution, threat feeds, and IP reputation for raw public IPs. |
| **Message Check** | Heuristic analysis across Dutch, French, English, and German for urgency, credential/payment pressure, bank-helpdesk scams, parcel/fine tricks, remote-access requests (AnyDesk/TeamViewer), WhatsApp impersonation, and embedded risky links. Links extracted from text reuse the full link pipeline. |
| **Phone Check** | Normalizes Belgian, Dutch, Luxembourgish, and international numbers, checks format/premium/repeated-digit patterns locally, and optionally enriches with Tellows community reputation and IPQualityScore metadata. |
| **Email Headers & Forward-to-Scan** | Parses SPF, DKIM, DMARC, sender mismatches, and routing relay IPs via the `email-header` Edge Function (paste headers or `.eml`). In **Forward** mode, users get a personal `scan+<token>@klikniet.be` address handled by `email-inbound` — raw emails and IPs are discarded immediately and results expire after 24 hours. |
| **QR Code Check** | Scans QR codes with the camera or accepts pasted payloads. URL payloads go through the enriched link pipeline; WiFi, vCard, and plain text payloads are clearly identified as non-link content. |
| **Screenshot Check** | Picks from gallery or camera, runs on-device QR detection and on-device OCR (Apple Vision on iOS, ML Kit on Android when available), lets the user review extracted text, and pairs it with a 7-signal guided phishing checklist. |
| **Benelux Live Alerts & News** | Official curated phishing alerts and practical security news for **Belgium** (Safeonweb, CCB, FSMA, BIPT, Federal Police, GBA / FOD Economie), **Netherlands** (AFM, Politie, Fraudehelpdesk), and **Luxembourg** (GOVCERT.LU, BEE SECURE), with category filters, Realtime refresh when Supabase is enabled, and clearly labelled offline examples. Alerts and news surface on **Home**, **Alerts**, **Emergency**, **Directory**, **Result** and **FAQ**. |
| **Alert Notification Preferences** | Choose which live alerts trigger a notification: master toggle, importance (all / important / critical), topics (phishing, data breach, banking, delivery, outage, other), countries (BE / NL / LU), specific directory organizations, and up to 12 custom keywords (48 characters each). Preferences are managed on-device in `app/notifications.tsx` and stored locally; when push notifications are enabled with remote mode, an anonymous registration is sent through `subscribe-alerts` for alert delivery, while native builds also check for matching alerts locally. |
| **Emergency Triage** | Calm, offline-ready recovery hub: one-tap Card Stop / fraud lines, 24/7 Belgian bank lines, personal offline emergency card (stored in Profile), "What happened?" scenario picker, and an interactive checkable action checklist. |
| **Family Safety & Quiz** | Household anti-scam rules (shareable without exposing your secret codeword), a device-local family codeword to counter voice clones and WhatsApp impersonation, and a 6-question phishing practice quiz tailored to your country. |
| **Proactive Native Protection** | iOS Share Extension (`KlikNietShareExtension`), iOS SMS Filter Extension (`KlikNietSmsFilter`), Android Share Intents (`SEND` text, URL, image), an opt-in Android Notification Scanner (`PhishingNotificationListenerService`), and an optional WhatsApp forwarding bot backend. |
| **History, Profile & Settings** | Local scan history (up to 50 results, clearable anytime), personal emergency card, country selector (BE / NL / LU), language switcher (auto / NL / FR / EN / DE), System/Light/Dark appearance, haptics, Stable/Beta release channel info, FAQ, and opt-in technical diagnostics. |

## Scan channels

Every check flow feeds the same deterministic pipeline so verdicts are consistent and easy to understand:

```text
User input (direct, pasted, shared, or forwarded)
  → src/services/* analysis → ScanReason[]
  → deriveRiskFromReasons() → RiskLevel (low | caution | suspicious | high_risk)
  → buildRecommendedActions() → ScanAction[]
  → (optional) Supabase Edge Function enrichment
  → Shared Result screen (verdict, plain reasons, evidence, share card, optional Report)
```

- **Link Check**: Local structural checks work completely offline. When remote enrichment is enabled, domains go through RDAP, URLs check Google Safe Browsing (with VirusTotal fallback when unavailable or locally suspicious with no Google match), and raw public IP URLs can query the `ip-reputation` proxy.
- **Message Check**: Phrase heuristics cover NL, FR, EN, and DE — credential/payment mentions alone raise a caution, while explicit requests, threats, or urgency escalate severity. Embedded URLs are analyzed separately.
- **Phone Check**: Local rules flag unclear country codes, premium prefixes, foreign unexpected calls, and unusual digit patterns; online lookups add community reputation when enabled.
- **Email Header Check**: Requires the online backend to evaluate SPF/DKIM/DMARC and routing anomalies. If the service is unavailable, disabled, malformed, or lacks authentication data, KlikNiet shows a retry error instead of saving a misleading verdict.
- **QR Code Check**: URLs are delegated straight to link analysis; non-URL formats (WiFi, vCard, text) are reported safely without auto-opening.
- **Screenshot Check**: Combines on-device OCR and QR detection (where supported) with an explicit user-confirmed checklist. Photos are never uploaded.

## Proactive & native protection

Beyond manual paste-and-check flows, the repository includes native integrations for catching phishing right where it arrives:

- **iOS Share Extension** (`ios/KlikNietShareExtension/`): Share suspicious links, text, messages, or photos straight from WhatsApp, Messages, Mail, or Photos into KlikNiet.
- **iOS SMS Filter Extension** (`ios/KlikNietSmsFilter/`): On-device `ILMessageFilterExtension` for filtering suspicious SMS messages in iOS Messages settings.
- **Android Share Intents** (`app.json`, `MainActivity.kt`): Registers `SEND` intent filters for `text/plain`, `text/uri-list`, and `image/*` with smart routing for URLs, phone numbers, `.eml`, and WhatsApp exports.
- **Android Notification Scanner** (`NotificationScannerModule.kt`, `PhishingNotificationListenerService.kt`): Strictly opt-in listener with explicit permission prompt and toggle in **Settings**; evaluates incoming notifications against local rules (`src/services/proactive-rules.ts`).
- **Alert notifications** (`src/services/push-notifications.ts`, `src/services/alert-notification-matching.ts`, `src/state/NotificationPreferencesContext.tsx`): Opt-in master toggle in **Settings → Notifications** with importance, topics, regions, directory organizations, and custom keywords. While enabled, the app checks matching alerts on-device and shows local notifications; when `EXPO_PUBLIC_USE_REMOTE=true` and permission is granted, it can register an Expo push token with `subscribe-alerts` for remote delivery.
- **On-device Screenshot OCR** (`KlikNietOcrModule.kt` on Android, Apple Vision on iOS): Extracts text locally so screenshots can be analyzed without uploading image bytes.
- **WhatsApp Forwarding Bot** (`supabase/functions/whatsapp-webhook/`): Optional server-side webhook allowing users to forward suspicious messages inside WhatsApp when `EXPO_PUBLIC_WHATSAPP_BOT_NUMBER` is configured.

## Benelux alerts & emergency help

KlikNiet tailors trusted domains, brand impersonation keywords, alert feeds, and emergency numbers to the user's selected country (`src/domain/country.ts`):

| Country | Alert sources | Emergency & reporting |
| --- | --- | --- |
| **Belgium (`BE`)** | Safeonweb, CCB, FSMA, BIPT, Federal Police, GBA / FOD Economie | Card Stop (`078 170 170`), Police (`101`), 24/7 bank fraud lines, `verdacht@safeonweb.be` |
| **Netherlands (`NL`)** | AFM, Politie, Fraudehelpdesk | Fraudehelpdesk (`088 786 73 72`), `fraudehelpdesk.nl`, `politie.nl` |
| **Luxembourg (`LU`)** | GOVCERT.LU, BEE SECURE | Card Stop LU (`+352 49 10 10`), `bee-secure.lu`, `circl.lu/report/`, Police Lëtzebuerg |

In **Help (`nood`)**, users can also save their own bank's fraud line and a trusted contact on-device so they remain reachable offline. In **Family safety**, a household codeword stays strictly local and is deliberately excluded when sharing or copying the 5 anti-scam rules. Curated alerts and practical security news surface on **Home**, **Alerts**, **Emergency**, **Directory**, **Result** and **FAQ**.

## Privacy & safety model

Full details live in [`docs/PRIVACY-DATA-FLOW.md`](docs/PRIVACY-DATA-FLOW.md) and [`docs/STORE-PRIVACY-BASICS.md`](docs/STORE-PRIVACY-BASICS.md). The core commitments:

- **Local-first storage**: AsyncStorage holds your local profile, preferences, notification preferences, onboarding flag, and up to 50 scan results. You can clear scan history anytime in Settings.
- **No accounts, no ads, no cloud sync**: There is no login, advertising SDK, or automatic cloud backup of your history.
- **Transparent optional enrichment**: When `EXPO_PUBLIC_USE_REMOTE=true`, Supabase proxies RDAP domain-age lookups, Google Safe Browsing, VirusTotal (note: VirusTotal URL identifiers are base64 encodings, not anonymizing hashes), Tellows phone lookups, `email-header` parsing, and (when configured) `ip-reputation` checks for the earliest public email relay IP or raw public IP URLs.
- **Zero-retention Forward-to-Scan**: `email-inbound` processes forwarded emails in memory and discards raw headers and raw IP addresses without storing them in `forwarded_scans`. Parsed results expire after 24 hours.
- **Explicit user-confirmed reporting**: Submitting a report sends the check input and result to Supabase only after you confirm. Screenshot reports contain a local image URI, never uploaded image bytes.
- **Message text & photos stay local**: Message analysis runs on-device, and screenshot OCR / QR detection runs locally without uploading photos.
- **Diagnostics off by default**: Sentry starts only when you explicitly opt in under **Settings** and `EXPO_PUBLIC_SENTRY_DSN` is configured. Crash-event text is scrubbed for URLs, phone numbers, and emails, and masked session recordings obscure text and images.
- **Inactive infrastructure disclosed**: A usage-analytics client and Edge Function exist in the repo but have **no callers** in app flows.
- **Optional alert notifications**: Notification preferences (countries, topics, importance, organizations, and custom keywords) stay on-device. Custom keywords can be sensitive; they are only sent when remote push registration is active. When `EXPO_PUBLIC_USE_REMOTE=true` and you enable notifications on iOS/Android, the app registers an Expo push token plus your selected regions, topics, importance, and derived matching keywords with `subscribe-alerts`; turning notifications off unregisters the subscription. Without remote mode, matching alerts are checked and shown locally on your device only.

## Run locally

### Prerequisites

- **Node.js** (20+ recommended; tested on Node 24/26) and **npm**
- **Xcode** (for iOS simulator / native builds) or **Android Studio** (for Android emulator / native builds) — optional if running on web

### Install & configure

```sh
npm install
cp .env.example .env.local
```

Key environment variables (see [`.env.example`](.env.example) for the full list):

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_USE_REMOTE` | Set `false` for pure local analysis without remote scan enrichment (default offline mode). |
| `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Optional Supabase project for remote config, live alert sync, reports, and Edge Function proxies. |
| `EXPO_PUBLIC_SENTRY_DSN` | Optional Sentry DSN (still off until the user opts in via Settings). |
| `EXPO_PUBLIC_WHATSAPP_BOT_NUMBER` | Optional WhatsApp bot phone number for the in-app "Open in WhatsApp" button. |
| `EXPO_PUBLIC_APP_ENV` | `production` or `beta` (controls the beta banner visibility). |

### Scripts

```sh
npm start                 # Start Expo dev server
npm run web               # Run interactive web build in browser
npm run ios               # Run on iOS simulator / device
npm run android           # Run on Android emulator / device
npm run typecheck         # Strict TypeScript validation (no emit)
npm test                  # Run unit & integration tests (node --import tsx --test)
npm run lint              # ESLint across src/ and app/
npm run typecheck:backend # Deno type-check across supabase/functions/*/index.ts
npm run readme:art        # Regenerate README hero, demo.webp, and screenshots
```

## Tests

```sh
npm run typecheck   # tsc --noEmit (strict mode)
npm test            # src/**/*.test.ts and supabase/functions/**/*.test.ts
npm run lint        # ESLint flat config with typescript-eslint and react-hooks
```

Unit and integration tests cover URL, phone, message, QR, screenshot, email header, IP reputation, universal input classification, Benelux country logic, forwarded scans, localization, crash-reporting consent/scrubbing, beta channel switching, proactive rules, and end-to-end scan pipelines.

## Limitations

- **Heuristics, not a guarantee**: KlikNiet helps spot common phishing patterns alongside your own judgment; it can produce false positives or false negatives and is not an antivirus or real-time network firewall.
- **No accounts or cloud sync**: History, profile, family codeword, and emergency card stay strictly on one device (up to 50 scans, unencrypted AsyncStorage).
- **Online-only features**: Email header authentication analysis (`email-header`), Forward-to-Scan, WhatsApp bot forwarding, and third-party reputation lookups require a configured Supabase backend and secrets.
- **Screenshot OCR availability**: On-device OCR runs via Apple Vision (iOS) and ML Kit (Android) in native builds; on web or when OCR finds no text, the flow falls back to manual review and the 7-signal guided checklist.
- **Alert notification delivery depends on a native build**: The `subscribe-alerts` function, `sync-alerts` push dispatch, and `push_tokens` migration are deployed. Remote push still requires a native iOS/Android build with `expo-notifications` and valid EAS push credentials for the app; without those, on-device alert checks and local notifications work while the app is open (no web notifications).
- **iOS native bridge note**: The generated `ios/` project includes a manual iOS 27 scene lifecycle bridge and native extensions (`KlikNietShareExtension`, `KlikNietSmsFilter`) that must be preserved before running a clean prebuild. See [`docs/BETA-SMOKE-MATRIX.md`](docs/BETA-SMOKE-MATRIX.md) for current release verification details.

## Development

<details>
<summary><b>Supabase backend & Edge Functions</b></summary>

All third-party API keys stay server-side inside Deno Edge Functions under `supabase/functions/`:

| Function | Purpose |
| --- | --- |
| `safe-browsing/` | Google Safe Browsing API v4 proxy |
| `virus-total/` | VirusTotal API v3 proxy |
| `domain-age/` | RDAP domain registration age lookup |
| `resolve-redirect/` | Safe redirect expansion for shortened URLs |
| `tellows-lookup/` | Tellows phone reputation proxy |
| `ip-reputation/` | Multi-provider IP reputation check (`proxycheck.io`, Scamalytics, AbuseIPDB, GreyNoise Community, IP2Location.io fallback) |
| `email-header/` | Raw email header parser (SPF, DKIM, DMARC, routing relay IPs) |
| `email-inbound/` / `forwarded-scans/` | Forward-to-Scan ingestion (in-memory only, 24h TTL) and result retrieval |
| `safeonweb-rss/` / `sync-alerts/` | Official Benelux RSS/Atom feed proxy, alert sync, and notification dispatch |
| `subscribe-alerts/` | Opt-in push subscription registration for alert notifications |
| `sync-threats/` / `threat-lookup/` | Public phishing threat feed sync and lookup |
| `whatsapp-webhook/` | Optional WhatsApp forwarding bot webhook |
| `analytics/` | Inactive infrastructure (no active callers in app flows) |

Database schema and RLS migrations live in `supabase/migrations/`:

- `20260425_rls_policies.sql`
- `20261021103440_release_readiness.sql`
- `20261231103737_alerts_and_threats.sql`
- `20261231104312_alerts_source_url_unique_constraint.sql`
- `20261231161850_forwarded_scans.sql`
- `20270101102357_alerts_locale_and_realtime.sql`
- `20270102141500_alert_notifications.sql`
</details>

<details>
<summary><b>Native builds, EAS & release channels</b></summary>

KlikNiet supports both **Stable** and **Beta** release channels via `eas.json` and `src/services/beta-channel.ts` (`expo-updates` OTA channel switching on native builds, local preference fallback on web/dev).

- Bundle identifier / package name: `be.klikniet.app`
- URL scheme: `klikniet://`
- Font stack: `Public Sans`, `Newsreader Italic`, `Inter` (loaded via `@expo-google-fonts/*` in `app/_layout.tsx`)
- Design system tokens: `src/theme/tokens.ts` (Mint & Peach Editorial Command light mode + Deep Pine Night dark mode)
- Release checklists and smoke test matrices: [`docs/BETA-CHECKLIST.md`](docs/BETA-CHECKLIST.md), [`docs/BETA-SMOKE-MATRIX.md`](docs/BETA-SMOKE-MATRIX.md), [`docs/RELEASE-FREEZE.md`](docs/RELEASE-FREEZE.md)
</details>

<details>
<summary><b>Regenerating README screenshots, demo & brand assets</b></summary>

```sh
npm run readme:art
```

Requires Google Chrome (`/Applications/Google Chrome.app`) and the WebP CLI tools (`brew install webp`). [`scripts/readme-art.mjs`](scripts/readme-art.mjs) exports the app to web in a temp directory (leaving `dist/` untouched), captures all 14 real screens and the 8-frame interactive walkthrough via Chrome DevTools Protocol, frames them inside iPhone-style bezels, renders the brand assets with KlikNiet's local font files, and writes everything to `docs/screenshots/` and `docs/brand/`. See [`docs/brand/README.md`](docs/brand/README.md) for palette details and GitHub social preview setup.
</details>

## Project layout

```text
app/                        Expo Router screens (file-based navigation)
  (tabs)/                   Home, Alerts, Help (nood), Settings, Profile
  link-check.tsx            URL inspection flow
  message-check.tsx         SMS / WhatsApp / chat check flow
  number-check.tsx          Phone number check flow
  email-header-check.tsx    Forward-to-Scan & raw header / .eml check
  qr-check.tsx              QR camera scanner & manual payload check
  screenshot-check.tsx      On-device OCR + guided 7-signal checklist
  result.tsx                Shared verdict, evidence, and share card screen
  family-safety.tsx         Local family codeword & 5 anti-scam rules
  quiz.tsx                  Interactive phishing practice quiz
  history.tsx               Local scan history (max 50 items)
  notifications.tsx         Alert notification preferences (topics, regions, orgs, keywords)
  onboarding.tsx            First-launch flow
  privacy.tsx / faq.tsx     Privacy disclosures & FAQ
src/
  components/               UI building blocks, cards, headers, share card
  domain/                   Types, country profiles (BE/NL/LU), default config
  i18n/                     NL (primary), FR, EN, DE lazy-loaded locales
  lib/                      Supabase client & generated DB types
  repositories/             Local (AsyncStorage) & remote (Supabase) repositories
  services/                 Pure analysis engines, OCR/QR helpers, reputation clients
  state/                    AppState, Config, and Profile Context + reducers
  theme/                    Design tokens (light & dark) and risk visuals
  utils/                    Share intent, OCR/QR extraction, phone & formatting helpers
supabase/
  functions/                Deno Edge Functions proxying third-party APIs
  migrations/               Postgres schema & RLS policy migrations
ios/                        iOS app + Share Extension + SMS Filter Extension
android/                    Android app + Share Intents + OCR + Notification Scanner
assets/                     App icons, adaptive icons, and splash image
docs/
  brand/                    Hero banner, logo lockups, GitHub social preview
  screenshots/              Framed app screenshots and animated demo.webp
  PRIVACY-DATA-FLOW.md      Authoritative privacy & network data flow notes
scripts/
  readme-art.mjs            Reproducible screenshot, demo, and brand generator
```

## License

[MIT](LICENSE) © 2026 Stijnus

<p align="center">
  <sub>Built with Expo, React Native, and TypeScript for the Benelux. On-device first, no accounts, no ads.</sub>
</p>
