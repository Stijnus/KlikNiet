# KlikNiet - Project Status & Release Readiness Report

> **Date:** 2026-05-02
> **Version:** 1.0.0 pre-release
> **Platform:** React Native + Expo SDK 54 + Expo Router 6

---

## Executive Summary

KlikNiet is now past the original MVP stage. The app has six scan flows, local history, onboarding, multilingual UI, live Supabase-backed enrichment paths, Sentry wiring, EAS build profiles, Expo Updates configuration, Android share-intent handling, QR camera scanning, Safeonweb RSS parsing, backend hardening, and a broader automated test suite.

The remaining closed-beta work is mostly release operations and real-device validation: configure staging/prod secrets, deploy the new analytics Edge Function, configure Android and iOS credentials, build through EAS, then smoke-test on physical Android and iPhone devices.

| Area | Current status | Beta readiness |
| --- | --- | --- |
| Core scan flows | Link, phone, screenshot, message, QR, and email-header flows implemented | High |
| Backend enrichment | Supabase functions for domain age, Safe Browsing, VirusTotal, Tellows, email header, Safeonweb RSS, and analytics | Medium-high |
| Build and deploy | `eas.json`, Expo Updates URL, Android package, iOS bundle id, Sentry Expo plugin | Medium |
| Testing | `npm test` covers analysis, i18n, repository fallback, enrichment builders, and reducer state | High for unit coverage |
| Crash reporting | Sentry initialized at app startup with scrubbing and in-app smoke test | Medium-high |
| Analytics | Client routes events through `functions/v1/analytics`; Edge Function uses service-role insert | Needs deployed validation |
| Store readiness | App assets and privacy screen exist | Needs hosted privacy URL and store forms |
| Accessibility | Labels and accessible primitives added across major surfaces | Needs TalkBack/VoiceOver smoke pass |

---

## What Is Built

- Six scan flows share the same app-state/result pipeline and degrade safely when live enrichment is unavailable.
- Remote config and feature flags exist for provider kill switches and maintenance messaging.
- Sentry is installed and wired through `src/services/crash-reporting.ts`, the root layout, and `ErrorBoundary`.
- Safeonweb RSS uses `fast-xml-parser` and falls back to local alerts if live fetching fails.
- Backend functions use input validation, bounded payloads, rate limiting, structured logging, safe failures, and outbound request timeouts.
- Android share intents route URL-like text to link check and other text to message check.
- Analytics avoids direct anon table inserts; mobile calls the analytics Edge Function, which inserts with `SUPABASE_SERVICE_ROLE_KEY` server-side.

---

## Current Beta Blockers

- Configure EAS staging and production secrets outside the repo:
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
  - `EXPO_PUBLIC_SENTRY_DSN`
  - `SENTRY_AUTH_TOKEN`
  - `SENTRY_ORG`
  - `SENTRY_PROJECT`
- Configure Supabase Edge Function secrets:
  - `GOOGLE_SAFE_BROWSING_API_KEY`
  - `VIRUSTOTAL_API_KEY`
  - `TELLOWS_API_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY` for server-side analytics insert
- Deploy or redeploy all Supabase functions, including `analytics`.
- Configure Android signing for Google Play Internal Testing.
- Configure iOS credentials through EAS cloud build using the paid Apple Developer account.
- Produce fresh EAS preview builds for Android and iOS; the existing local APK is a stale debug artifact, not a beta candidate.
- Host the privacy policy and complete Play Data Safety / App Store privacy labels.
- Complete the closed-beta smoke matrix on physical Android and iPhone devices.

---

## Verification Commands

Run these before every beta build:

```bash
npm test
npm run typecheck
npm run lint
```

Expected beta gate:
- `npm test`: all tests pass.
- `npm run typecheck`: no TypeScript errors.
- `npm run lint`: no lint errors. Warnings should be reviewed, but they are not currently release blockers.

---

## Build Notes

Android internal build:

```bash
eas build --platform android --profile preview
```

iOS from Windows:

```bash
eas build --platform ios --profile preview
eas submit --platform ios
```

iOS does not require a local Mac for this path; EAS runs the iOS build on hosted macOS infrastructure and manages credentials through the Apple Developer account.
