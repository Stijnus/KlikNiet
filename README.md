# KlikNiet

KlikNiet is a Dutch-first Belgian anti-phishing mobile app built with Expo, React Native, TypeScript, and Expo Router. It is a local-first MVP: the app analyzes suspicious content on-device, uses mock/local data for alerts and emergency guidance, and currently has no backend.

## What The App Does

- Checks suspicious links
- Checks phone numbers
- Analyzes pasted messages such as SMS, WhatsApp, or email text
- Scans QR codes or analyzes pasted QR content
- Reviews screenshots through a guided phishing-signal checklist
- Shows a shared result screen with reasons, evidence, and recommended actions
- Stores recent scan history locally with AsyncStorage
- Provides curated local alerts and emergency follow-up steps

## Current Product State

- Platform: Expo / React Native mobile app
- Market: Belgian consumers
- UI language: Dutch
- Data model: local/mock only
- Privacy model: no accounts, no cloud sync, no tracking in the current codebase
- Verified locally: `npm test` and `npm run typecheck` both pass

## Tech Stack

- Expo 54
- React 19
- React Native 0.81
- Expo Router
- TypeScript strict mode
- AsyncStorage for local history
- Expo Camera for QR scanning
- Expo Image Picker for screenshot/photo input

## Run The Project

### Prerequisites

- Node.js
- npm
- Expo-compatible Android/iOS tooling if you want to run on device or emulator

### Install

```bash
npm install
```

### Scripts

```bash
npm start
npm run android
npm run ios
npm run web
npm run typecheck
npm test
```

## App Architecture

The app uses a simple, consistent pipeline across scan types:

1. User enters content in a flow screen under `app/`
2. Input is normalized by a pure service in `src/services/`
3. The service produces `ScanReason[]`
4. Risk is derived through `deriveRiskFromReasons()`
5. A `ScanResult` is stored in app state and optionally persisted to local scan history
6. The shared result screen renders the outcome

The core architecture is intentionally local-first:

- `src/services/` contains deterministic analysis logic
- `src/repositories/` contains mock/local content and local persistence
- `src/state/app-state.tsx` coordinates all scan flows through a single context + reducer
- `src/theme/tokens.ts` defines the design system tokens used across the UI

## Scan Flows

### Link Check

Analyzes URL structure for phishing indicators such as suspicious domains, shorteners, impersonation, HTTP usage, misleading login syntax, and unusual path/query patterns.

### Phone Check

Normalizes numbers and evaluates format-based risk signals such as non-Belgian patterns, premium-like Belgian numbers, unclear country codes, and unusual digit repetition.

### Message Check

Analyzes pasted message text for urgency language, credential requests, payment pressure, brand impersonation, suspicious offers, and embedded risky links.

### QR Check

Scans QR codes through the camera or accepts pasted QR content. URL payloads are delegated into the same link-analysis pipeline; WiFi, vCard, and text payloads are reported as informational content.

### Screenshot Check

This is a guided checklist, not OCR or AI. The user selects which phishing signals appear in the screenshot, and the app derives a risk result from those confirmed signals.

## Folder Guide

### Top Level

- `app/`: Expo Router screens and navigation structure
- `src/`: reusable app code, analysis logic, state, repositories, and theme tokens
- `assets/`: app icons, splash image, and image placeholders
- `android/`: native Android project generated for Expo run/prebuild workflows
- `docs/`: planning and roadmap documents
- `codex/`: internal design, implementation thread notes, and exported design artifacts

### `app/`

- `app/_layout.tsx`: root app layout, font loading, app state provider, error boundary
- `app/(tabs)/`: tab navigator and the four main tab screens
- `app/link-check.tsx`: URL flow
- `app/number-check.tsx`: phone flow
- `app/message-check.tsx`: message flow
- `app/qr-check.tsx`: QR flow
- `app/screenshot-check.tsx`: screenshot flow
- `app/result.tsx`: shared result screen
- `app/history.tsx`: local scan history
- `app/privacy.tsx`: privacy explanation screen

### `src/`

- `src/domain/`: shared domain types such as `RiskLevel`, `ScanResult`, and scan input models
- `src/services/`: pure analyzers for links, phones, messages, QR content, and screenshots
- `src/repositories/`: local alerts, emergency actions, example inputs, and scan history persistence
- `src/state/`: app-wide reducer/context state for all flows
- `src/components/`: reusable UI components
- `src/theme/`: design tokens and layout primitives
- `src/providers/`: root provider wrapper
- `src/data/`, `src/mocks/`, `src/models/`: present but currently unused/empty placeholders

### `docs/`

The `docs/superpowers/` folder contains implementation plans and roadmap/spec documents. These describe where the product is heading and explain why the current architecture is local-first and phased.

### `codex/`

This folder contains design-system notes, implementation prompts, thread logs, and a Stitch export used during design exploration. It is project documentation/artifact material, not runtime app code.

## Important Authored Files

- `package.json`: scripts, dependencies, and entrypoint
- `app.json`: Expo configuration, app IDs, permissions, plugins, icon, splash
- `tsconfig.json`: strict TypeScript config and `@/*` path alias to `src/*`
- `babel.config.js`: Expo Router Babel plugin
- `src/theme/tokens.ts`: color, spacing, typography, radius, and shadow tokens
- `src/state/app-state.tsx`: reducer-based orchestration for all five scan flows
- `src/services/analysis.test.ts`: unit tests for all analysis services

## Android And Native Notes

The repository includes a native Android project under `android/` with the usual Expo-generated wrapper files:

- `android/app/src/main/AndroidManifest.xml`
- `android/app/src/main/java/be/klikniet/app/MainActivity.kt`
- `android/app/src/main/java/be/klikniet/app/MainApplication.kt`
- Gradle build files and wrapper config

In the current working tree there are also local/generated Android build folders such as `.gradle/`, `build/`, `app/build/`, and `.cxx/`. These are build artifacts, not core source.

## Assets And Permissions

The app currently defines:

- app icons and adaptive icons in `assets/`
- a splash image in `assets/splash.png`
- camera permission for QR scanning and screenshot capture
- photo/media permission for screenshot selection

## Testing

The project currently uses:

- `npm run typecheck` for strict TypeScript validation
- `npm test` for service-level analysis tests

The test suite covers:

- link analysis
- phone analysis
- screenshot checklist validation
- message analysis
- QR analysis

## Current Limitations

- No backend, auth, or cloud sync
- Alerts are local static data
- Emergency resources are local static mappings
- Screenshot analysis is manual checklist-based, not OCR/AI
- No onboarding flow yet
- Profile/settings are still minimal
- iOS workflow exists in scripts/config, but no native `ios/` folder is currently present in this workspace

## Repository Notes

The workspace currently contains some local/generated directories in addition to authored source, including:

- `node_modules/`
- `.expo/`
- Android build caches and outputs under `android/`
- Local tooling files such as `.claude/`, `.agents/`, `.mcp.json`, `skills-lock.json`, and runtime logs

Those are environment/build artifacts rather than part of the app's intended hand-authored architecture.

## Summary

KlikNiet is already a solid local-first anti-phishing MVP with five scan channels, shared risk modeling, local history, and a consistent design system. The repository is organized cleanly around pure analysis services, repository abstractions, reusable UI primitives, and Expo Router screens, with planning/design artifacts kept alongside the codebase for future product phases.
