# KlikNiet

KlikNiet is a Dutch-first Belgian anti-phishing mobile app built with Expo, React Native, TypeScript, and Expo Router. It is a hybrid app: core analysis runs client-side, with optional Supabase-backed remote enrichment for URL reputation, phone reputation, domain age and email header analysis, plus country-specific live fraud alerts.

## What The App Does

- Checks suspicious links with URL structure analysis and optional Safe Browsing / VirusTotal enrichment
- Checks phone numbers with pattern analysis and optional Tellows reputation lookup
- Analyzes email headers for phishing signals (SPF, DKIM, DMARC, routing anomalies)
- Analyzes pasted messages such as SMS, WhatsApp, or email text for urgency, credential requests, and impersonation
- Scans QR codes or analyzes pasted QR content (URLs delegated to link analysis pipeline)
- Reviews screenshots through a guided phishing-signal checklist
- Shows a shared result screen with reasons, evidence, and recommended actions
- Stores recent scan history locally with AsyncStorage
- Loads live warnings from FOD Economie (BE), AFM and Politie (NL), and GOVCERT.LU and BEE SECURE (LU), with labelled offline examples
- Multi-language support: Dutch (primary), French, English, German
- Profile management and configurable app settings (country, theme, haptics, feature toggles)
- Onboarding flow for first-time users

## Current Product State

- Platform: Expo / React Native mobile app
- Market: Belgian consumers
- UI languages: Dutch, French, English, German
- Data model: local-first with optional Supabase backend
- Privacy model: no accounts, no cloud sync, Sentry technical diagnostics are off by default and require a device-local opt-in in Settings; no usage-analytics calls are wired into app flows
- Verified locally: `npm test`, `npm run typecheck`, and `npm run lint` all pass

## Tech Stack

- Expo 54
- React 19
- React Native 0.81
- Expo Router (file-based routing)
- TypeScript strict mode
- Supabase (optional backend — remote config, alerts, edge functions for reputation APIs)
- Sentry (optional crash reporting)
- AsyncStorage for local persistence
- Expo Camera for QR scanning
- Expo Image Picker for screenshot/photo input
- expo-localization for language detection
- fast-xml-parser for RSS and Atom alerts
- ESLint with typescript-eslint and react-hooks plugin

## Run The Project

### Prerequisites

- Node.js
- npm
- Expo-compatible Android/iOS tooling if you want to run on device or emulator

### Install

```bash
npm install
```

### Environment

Copy `.env.example` to `.env.local` and configure:
- `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` for remote features
- `EXPO_PUBLIC_SENTRY_DSN` for crash reporting (optional)
- `EXPO_PUBLIC_USE_REMOTE=false` to disable remote scan enrichment and reporting (live alerts and opted-in Sentry diagnostics can still use the network)

### Scripts

```bash
npm start              # Start Expo dev server
npm run android        # Run on Android device/emulator
npm run ios            # Run on iOS simulator
npm run web            # Run in browser
npm run typecheck      # Type-check (no emit)
npm test               # Run all unit tests
npm run lint           # Lint source code
```

## App Architecture

The app uses a consistent pipeline across all scan types:

1. User enters content in a flow screen under `app/`
2. Input is normalized by a pure service in `src/services/`
3. The service produces `ScanReason[]`
4. Risk is derived through `deriveRiskFromReasons()`
5. A `ScanResult` is stored in app state and optionally persisted to local scan history
6. The shared result screen renders the outcome

The architecture is local-first with optional remote enrichment:

- `src/services/` contains deterministic analysis logic
- `src/domain/` contains shared types: `RiskLevel`, `ScanResult`, `AppConfig`, `UserProfile`, `CountryCode`
- `src/repositories/` contains local and remote data sources behind interfaces (`IAlertRepository`, `IConfigRepository`, `IProfileRepository`)
- `src/state/` coordinates all scan flows and app configuration through Context + useReducer providers
- `src/i18n/` manages translations across four supported locales
- `src/lib/` contains Supabase client initialization and database type definitions
- `src/theme/tokens.ts` defines the design system tokens used across the UI
- `supabase/functions/` contains Deno edge functions for remote API proxy (Safe Browsing, VirusTotal, Tellows, Domain Age, Email Header)

## Scan Flows

### Link Check

Analyzes URL structure for phishing indicators such as suspicious domains, shorteners, impersonation, HTTP usage, misleading login syntax, and unusual path/query patterns. When remote is enabled, enriches with Google Safe Browsing and VirusTotal reputation data.

### Phone Check

Normalizes numbers and evaluates format-based risk signals such as non-Belgian patterns, premium-like Belgian numbers, unclear country codes, and unusual digit repetition. When remote is enabled, enriches with Tellows community reputation scores.

### Message Check

Analyzes pasted message text for urgency language, credential requests, payment pressure, brand impersonation, suspicious offers, and embedded risky links. Phrase rules cover Dutch, French, English and German; they are heuristics, not a calibrated language model. Credential/payment mentions alone are caution signals; explicit requests or urgency raise their severity.

### Email Header Check

Requires the online backend to parse raw email headers and detect phishing signals: SPF/DKIM/DMARC failures, domain mismatches, suspicious routing paths, spoofed sender addresses. Unavailable, disabled, malformed or authentication-empty responses show a retry error without saving a risk verdict.

### QR Check

Scans QR codes through the camera or accepts pasted QR content. URL payloads are delegated into the same enriched link-analysis pipeline; WiFi, vCard, and text payloads are reported as informational content.

### Screenshot Check

This is a guided checklist, not OCR or AI. The user selects which phishing signals appear in the screenshot, and the app derives a risk result from those confirmed signals.

## Folder Guide

### Top Level

- `app/`: Expo Router screens and navigation structure
- `src/`: reusable app code, analysis logic, state, repositories, i18n, and theme tokens
- `assets/`: app icons, splash image, and image placeholders
- `android/`: native Android project generated for Expo run/prebuild workflows
- `supabase/`: Supabase edge functions (Deno) and database migrations
- `docs/`: planning, roadmap, and release documents
- `codex/`: internal design, implementation thread notes, and exported design artifacts

### `app/`

- `app/_layout.tsx`: root app layout, font loading, app state provider, error boundary
- `app/(tabs)/`: tab navigator (home, alerts, emergency, settings, profile)
- `app/link-check.tsx`: URL flow
- `app/number-check.tsx`: phone flow
- `app/message-check.tsx`: message flow
- `app/email-header-check.tsx`: email header analysis flow
- `app/qr-check.tsx`: QR flow
- `app/screenshot-check.tsx`: screenshot flow
- `app/result.tsx`: shared result screen
- `app/history.tsx`: local scan history
- `app/onboarding.tsx`: first-time user onboarding
- `app/privacy.tsx`: privacy explanation screen
- `app/faq.tsx`: frequently asked questions

### `src/`

| Directory | Role |
|-----------|------|
| `domain/` | Shared types: `RiskLevel`, `ScanResult`, `ScanInput`, `AppConfig`, `UserProfile`, `CountryCode` |
| `services/` | Pure analysis functions — link, phone, message, QR, screenshot, email header, domain age, URL/phone reputation, analytics, crash reporting |
| `repositories/` | Local and remote data access with interface abstractions — alerts, config, emergency, scan history, profile, RSS/Atom news |
| `repositories/interfaces/` | Repository interfaces enabling local/remote swap |
| `repositories/local/` | AsyncStorage-backed local implementations |
| `repositories/remote/` | Supabase-backed remote implementations |
| `state/` | AppStateContext, ConfigContext, ProfileContext with reducers |
| `i18n/` | Multi-language support (nl, fr, en, de) with lazy-loaded JSON locales |
| `lib/` | Supabase client init and database types |
| `utils/` | Helper utilities (profile helpers, time formatting, reduced motion) |
| `components/` | Reusable UI components (Button, RiskBadge, TopBar, AlertCard, etc.) |
| `components/ui/` | Primitive building blocks: Layout, Surface, Typography |
| `components/layout/` | Screen layout templates |
| `components/navigation/` | Navigation helpers |
| `theme/tokens.ts` | All design tokens — colors, spacing, radii, typography, shadows |
| `providers/` | Root provider wrapper |

### `supabase/`

- `supabase/functions/`: Deno edge functions proxying third-party APIs (Safe Browsing, VirusTotal, Tellows, Domain Age WHOIS, Email Header parsing, public RSS/Atom feeds, Analytics)
- `supabase/migrations/`: Database schema and RLS policy migrations

## Important Authored Files

- `package.json`: scripts, dependencies, and entrypoint
- `app.json`: Expo configuration, app IDs, permissions, plugins, icon, splash
- `tsconfig.json`: strict TypeScript config and `@/*` path alias to `src/*`
- `babel.config.js`: Expo Router Babel plugin
- `.env.example`: environment variable template with documentation
- `eslint.config.js`: ESLint flat config with TypeScript and React Hooks rules
- `src/theme/tokens.ts`: color, spacing, typography, radius, and shadow tokens
- `src/state/app-state.tsx`: reducer-based orchestration for all scan flows
- `src/state/ConfigContext.tsx`: app configuration provider (country, language, feature flags)
- `src/state/ProfileContext.tsx`: user profile provider (name, email, phone, avatar)
- `src/i18n/index.ts`: translation engine with React hook integration
- `src/services/analysis.test.ts`: unit tests for all analysis services
- `src/domain/country.ts`: country-specific defaults (BE, NL, FR, DE, LU)

## Design System ("Serene Sentinel")

Defined in `codex/DESIGN.md` and `codex/master.md`. Key rules:

- **No borders** — surfaces are separated by background color shifts (tonal layering), not lines
- **All tokens from `theme/tokens.ts`** — no inline color literals or ad-hoc spacing values
- **Red only for real risk** — `high_risk` state only; caution/suspicious use neutral/peachy tones
- **Typography scale**: Public Sans for editorial headings, Inter for functional UI text
- **Touch targets**: rounded-xl (3rem radius), generous padding
- **Max depth**: 3 tonal layers (background > container > component)

## Testing

- `npm run typecheck` — strict TypeScript validation
- `npm test` — unit tests covering link, phone, message, QR, screenshot, email header analysis, country logic, app state, i18n, and profile helpers
- `npm run lint` — ESLint with typescript-eslint and react-hooks rules

## Current Limitations

- No user accounts, auth, or cloud sync
- Remote features are optional and require Supabase project setup
- Screenshot analysis is manual checklist-based, not OCR/AI
- Physical iPhone smoke checks completed on 2026-10-21. The generated `ios/` project includes a manual iOS 27 scene lifecycle bridge that must be preserved before a clean prebuild; release/TestFlight validation remains pending. See `docs/BETA-SMOKE-MATRIX.md` for build identity and coverage.
- Push notifications not yet implemented

## Repository Notes

The workspace contains some local/generated directories in addition to authored source, including:

- `node_modules/`
- `.expo/`
- Android build caches and outputs under `android/`
- Local tooling files such as `.claude/`, `.agents/`, `.mcp.json`, `skills-lock.json`, and runtime logs

Those are environment/build artifacts rather than part of the app's intended hand-authored architecture.

## License

MIT — see [LICENSE](LICENSE).
