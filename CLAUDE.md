# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start              # Start Expo dev server
npm run android        # Run on Android device/emulator
npm run ios            # Run on iOS simulator
npm run web            # Run in browser
npm run typecheck      # Type-check (no emit)
npm test               # Run all unit tests (tsx --test)
npm run lint           # Lint source (ESLint flat config)
```

## Architecture

**KlikNiet** is a Belgian consumer anti-phishing app built with React Native + Expo Router. It is hybrid: core analysis runs client-side, with optional Supabase-backed remote enrichment (URL reputation, phone reputation, domain age, email header parsing).

### Routing (Expo Router, file-based)

- `app/(tabs)/` — bottom tab navigator: home (scan), alerts, nood (emergency), settings, profile
- `app/link-check.tsx`, `app/number-check.tsx`, `app/message-check.tsx`, `app/email-header-check.tsx`, `app/qr-check.tsx`, `app/screenshot-check.tsx` — check flow screens
- `app/result.tsx` — shared result screen for all flows
- `app/onboarding.tsx` — first-time user onboarding
- `app/history.tsx`, `app/privacy.tsx`, `app/faq.tsx` — utility screens
- `app/_layout.tsx` — root layout: loads fonts, wraps app in `AppProviders`

Path alias `@/*` maps to `src/*`.

### Source layout (`src/`)

| Directory | Role |
|-----------|------|
| `domain/` | Type definitions: `RiskLevel`, `ScanResult`, `ScanInput`, `AppConfig`, `UserProfile`, `CountryCode` |
| `services/` | Pure analysis functions — link, phone, message, QR, screenshot, email header, domain age, URL/phone reputation, analytics, crash reporting |
| `repositories/` | Data access with interface abstractions — alerts, config, emergency, scan history, profile, Safeonweb RSS |
| `repositories/interfaces/` | `IAlertRepository`, `IConfigRepository`, `IProfileRepository` — swap local/remote |
| `repositories/local/` | AsyncStorage-backed implementations |
| `repositories/remote/` | Supabase-backed implementations |
| `state/` | AppStateContext (scan flows), ConfigContext (settings), ProfileContext (user profile) |
| `i18n/` | Multi-language (nl, fr, en, de) — lazy-loaded JSON, `t()` function, `useT()` React hook |
| `lib/` | Supabase client init (`supabase.ts`) and auto-generated database types |
| `utils/` | Profile helpers, time formatting, reduced-motion detection |
| `components/` | Reusable UI components (Button, RiskBadge, TopBar, AlertCard, FlowHeader, etc.) |
| `components/ui/` | Primitive building blocks: Layout, Surface, Typography |
| `components/layout/` | Screen layout templates |
| `components/navigation/` | Navigation helpers |
| `theme/tokens.ts` | All design tokens — colors, spacing, radii, typography, shadows |
| `providers/AppProviders.tsx` | Root provider wrapper (AppState, Config, Profile) |

### Risk assessment pipeline

```
User input
  -> Analysis service → ScanReason[]
  -> deriveRiskFromReasons() → RiskLevel
  -> buildRecommendedActions() → ScanAction[]
  -> (optional) remote enrichment via Supabase edge function
  -> ScanResult dispatched to state → result screen
```

### State management

Three context providers, each using Context + useReducer:

- `AppStateContext` — holds flow slices per scan type, each with `status | input | error | result`
- `ConfigContext` — app configuration (country, language, theme, haptics, feature flags)
- `ProfileContext` — user profile (name, email, phone, avatarUri)

### Backend (Supabase)

When `EXPO_PUBLIC_USE_REMOTE=true`, the app fetches config and alerts from Supabase. Supabase edge functions (Deno) proxy third-party APIs to avoid exposing API keys:

- `safe-browsing/` — Google Safe Browsing API v4
- `virus-total/` — VirusTotal API v3
- `tellows-lookup/` — Tellows phone reputation
- `domain-age/` — WHOIS domain age lookup
- `email-header/` — Email header parsing and authentication checks
- `safeonweb-rss/` — Safeonweb RSS feed proxy (CORS bypass)

Without remote, the app works fully offline — enrichment signals silently degrade to `*-unavailable` reasons.

### Design system ("Serene Sentinel")

Defined in `codex/DESIGN.md` and `codex/master.md`. Key rules:

- **No borders** — surfaces are separated by background color shifts (tonal layering), not lines
- **All tokens from `theme/tokens.ts`** — no inline color literals or ad-hoc spacing values
- **Red only for real risk** — `high_risk` state only; caution/suspicious use neutral/peachy tones
- **Typography scale**: Public Sans for editorial headings, Inter for functional UI text
- **Touch targets**: rounded-xl (3rem radius), generous padding
- **Max depth**: 3 tonal layers (background > container > component)

The app avoids cyberpunk/hacker aesthetics — the visual language is calm and authoritative.

### i18n pattern

```tsx
import { t, useT } from "@/i18n";

// In components: useT() re-renders on locale change
const { t } = useT();
<Text>{t.alerts.activeAlerts}</Text>

// In services/utils: import t directly (no reactivity needed)
import { t } from "@/i18n";
t("alerts.activeAlerts")
```

Key rules:
- All user-facing strings go through `t()`
- Dutch (`nl`) is the primary/fallback language
- Translation keys use dot notation matching the JSON structure
- Never hardcode user-visible strings in components
