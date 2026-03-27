# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start              # Start Expo dev server
npm run android        # Run on Android device/emulator
npm run ios            # Run on iOS simulator
npm run web            # Run in browser
npm run typecheck      # Type-check (no emit)
npm test               # Run analysis unit tests (tsx --test)
```

There is no linter configured — TypeScript strict mode is the only automated code quality check.

## Architecture

**KlikNiet** is a Belgian consumer anti-phishing app built with React Native + Expo Router. It is a local MVP — no backend; all analysis runs client-side with mock data.

### Routing (Expo Router, file-based)

- `app/(tabs)/` — bottom tab navigator: home (link check), alerts, nood (emergency), profiel
- `app/link-check.tsx`, `app/number-check.tsx`, `app/screenshot-check.tsx` — check flow screens
- `app/result.tsx` — shared result screen for all flows
- `app/_layout.tsx` — root layout: loads fonts, wraps app in `AppProviders`

Path alias `@/*` maps to `src/*`.

### Source layout (`src/`)

| Directory | Role |
|-----------|------|
| `domain/` | Type definitions: `RiskLevel` (low/caution/suspicious/high_risk), `ScanResult`, `ScanInput` |
| `services/` | Pure analysis functions — `link-analysis.ts`, `phone-analysis.ts`, `screenshot-analysis.ts`, shared `analysis-helpers.ts` |
| `repositories/` | Mock data — alerts, emergency contacts, example inputs |
| `state/app-state.tsx` | Single Context + useReducer managing 3 independent scan flows (link, phone, screenshot) |
| `providers/AppProviders.tsx` | Root provider wrapper |
| `components/` | Reusable UI components (Button, RiskBadge, RiskPanel, TopBar, etc.) |
| `components/ui/` | Primitive building blocks: Layout, Surface, Typography |
| `theme/tokens.ts` | All design tokens — colors, spacing, radii, typography, shadows |

### Risk assessment pipeline

```
User input
  → Analysis service (reasons[]: ScanReason[])
  → deriveRiskFromReasons() → RiskLevel
  → buildRecommendedActions() → ScanAction[]
  → ScanResult dispatched to state → result screen
```

### State management

`AppStateContext` (Context + useReducer) holds three flow slices — one per scan type — each with: `status | input | error | result`. Dispatch actions are prefixed by flow (e.g., `SET_LINK_RAW`, `SET_PHONE_RESULT`).

### Design system ("Serene Sentinel")

Defined in `codex/DESIGN.md` and `codex/master.md`. Key rules:

- **No borders** — surfaces are separated by background color shifts (tonal layering), not lines
- **All tokens from `theme/tokens.ts`** — no inline color literals or ad-hoc spacing values
- **Red only for real risk** — `high_risk` state only; caution/suspicious use neutral/peachy tones
- **Typography scale**: Public Sans for editorial headings, Inter for functional UI text
- **Touch targets**: rounded-xl (3rem radius), generous padding
- **Max depth**: 3 tonal layers (background → container → component)

The app avoids cyberpunk/hacker aesthetics — the visual language is calm and authoritative.
