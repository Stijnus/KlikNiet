# KlikNiet - Project Status & Release Readiness Report

> **Date:** 2026-10-21
> **Version:** 1.0.0 pre-release
> **Platform:** React Native + Expo SDK 54 + Expo Router 6

---

## Current verified state — 2026-10-21

Backend, native and design source changes are settled locally. The coordinator reran the final combined checks on the merged source: 265 tests, lint, app/backend types, Expo dependency compatibility and Android/iOS/web production exports passed. Signed Android candidate 68528fe0-b299-42d3-83ab-bb5e7e936575 includes the final design, replacement country feeds, sharing, privacy wording and saved-preference startup fixes; acceptance of its exact artifact is pending. Older cloud build e15aacb9 was cancelled as superseded; no additional build was started by the coordinator.

- KLIKNIET Supabase is active. Its restored public schema was empty; the baseline and release-readiness migrations are now applied and recorded remotely.
- Anonymous access tests passed against the live database with rolled-back fixtures: published alerts are readable, drafts and report reads are denied, report insertion is permitted. Security advisor returned no findings.
- Six app-facing Edge Functions were deployed. Live synthetic checks passed for domain age, VirusTotal, email-header parsing and the public feed proxy.
- Google rejects the existing credential with API_KEY_INVALID. Tellows has no credentials. The app reports unavailable checks; VirusTotal now also provides fallback when Google is unavailable.
- News refreshes on focus/foreground, merges live feeds with database alerts, and uses explicitly labelled offline examples without invented dates. The blocked Safeonweb and unavailable Fraudehelpdesk feeds were replaced with FOD Economie (BE), AFM and fraud-filtered Politie news (NL). BEE SECURE's anti-scam feed supplements GOVCERT.LU (LU). The shared RSS/Atom proxy was deployed as version 4 and all four selected proxy sources returned valid live feeds with browser CORS support at 16:29 Brussels on 21 October. The country loader returned 1 BE, 12 NL and 12 LU articles. Belgium's only matching current-feed item is dated 29 July 2026; publication dates remain truthful. General economy/police feeds are filtered before the article limit and may contain no matching warnings after their recent entries change.
- The live-feed replacement passed 265 tests, lint, app TypeScript, the feed proxy's Deno check and Android/iOS/web production exports (`/tmp/klikniet-live-feeds-export`). It changes app source after signed Android candidate e15aacb9-f27e-4c9b-aba3-e0be7ac948b9 was built; a new app build and device acceptance are needed to include the replacement feeds. The existing candidate/frozen-snapshot checks below apply to the earlier source.
- URL validation, saved preferences, request timeouts, duplicate-link work, report success handling, release signing configuration and unnecessary Android permissions were corrected.
- Latest coordinator combined validation passed all 265 tests, lint, app/backend type checks, Expo compatibility and Android/iOS/web production exports. All 164 files in the news-build snapshot remain unchanged, including all 27 files in the design handoff. Signed Android emulator acceptance remains pending for candidate68528fe0; earlier signed builds are superseded after exposing bugs that are now fixed in source.
- Dependency updates removed critical audit findings. The latest audit still reported 41 findings (24 high, 17 moderate), largely toolchain/transitive dependencies. No unsafe forced SDK downgrade was applied; remaining advisories need tracked review.
- Analytics remains inactive. Automatic approval review rejected its redeployment because enabling telemetry was outside the blocker fixes. It is not required for beta.

## Remaining beta and store gates

1. Replace the invalid Google Safe Browsing credential. User confirmed KlikNiet is entirely non-commercial, matching the service's use restriction.
2. Request Tellows Live API access for a public mobile app and confirm allowed countries, licence, quotas and price. Set both TELLOWS_API_KEY and TELLOWS_PARTNER in Supabase secrets. The function now refuses missing/test partner credentials. Real provider response validation remains pending access.
3. Final combined source checks passed. Complete exact signed-Android candidate emulator acceptance, then physical Android smoke testing. Signed iOS distribution and update/rollback acceptance remain open.
4. Preview EAS has Supabase configuration; production also has Sentry configuration. Verify diagnostics opt-in/out on the actual native builds before enabling it for testers.
5. Store submission remains blocked by legal owner, privacy contact, public policy URL and report-retention decisions. User has not supplied these. No invented legal identity or retention promise has been published.

## Provider setup

Google: select/create a dedicated KlikNiet Google Cloud project, enable Safe Browsing API, create a server API key restricted to that API, and replace GOOGLE_SAFE_BROWSING_API_KEY in Supabase Edge Function secrets. Never put provider secrets in EXPO_PUBLIC variables or chat. Existing key is invalid, not merely absent. Do not enable billing or other paid APIs unnecessarily.

Tellows: use the [API partnership programme](https://www.tellows.co.uk/s/about-en/tellows-api-partnership-program), requesting Live API credentials and permission to display number reputation in KlikNiet. A personal blacklist shop key is not established as appropriate for this app. Ask for the production endpoint, partner identifier, response sample, supported countries, attribution requirements and beta quota before purchasing.

Google reference: [Safe Browsing setup](https://developers.google.com/safe-browsing/v4/get-started).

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


## Coordinator combined validation — 2026-10-21

Run after all three workers confirmed source edits settled. SHA-256 comparisons of app/src/backend sources and dependency/app manifests found no changes during validation.

- PASS: npm test — 224 passed, zero failures/skips.
- PASS: npm run lint; npm run typecheck; git diff --check.
- PASS: Deno typecheck of every supabase/functions/*/index.ts using the cached Deno executable.
- PASS: every committed SQL migration applied in a fresh isolated PGlite database; anonymous_access.sql regression passed.
- PASS: Expo dependency compatibility against its bundled local map (network version verification unavailable in offline mode).
- PASS: production JavaScript exports for Android, iOS and web into /tmp/klikniet-final-combined-export. These are bundles, not signed installable candidates.
- Export warning: existing expo-router/babel plugin is deprecated; export succeeded.

The matching Sentry 7.2 Android emulator retest is still in progress at this checkpoint. Physical devices, live Sentry ingestion, signed beta distribution and update/rollback acceptance are not covered by these combined checks. Provider credentials and privacy decisions remain as listed above. Earlier audit reported 41 unresolved dependency advisories (24 high, 17 moderate); this offline combined run did not refresh that registry audit.


### Combined recheck after Android image-URI fix

The native worker changed only the share hook and its regression tests. Coordinator reran the full suite: 228 tests passed with no failures/skips, lint/typecheck and git diff --check passed, and Android/iOS/web production bundle exports passed into /tmp/klikniet-final-uri-export. Backend and migration checks above remain applicable because that code did not change. Photos sharing and haptics-off emulator verification are still pending after an emulator restart; no further source changes are planned at this checkpoint.


### Android emulator completion

Native worker confirmed the matching Sentry 7.2 rebuild passed the requested emulator checks. Photos share displays the image with the sender's normal URI grant. Haptics Off survived restart: a high-risk shared-message result recorded no app vibration, and selecting Off again kept it disabled. URL/text/repeated sharing, enabled haptics, diagnostics consent/delivery/persistence/repeated toggles and opt-out silence also passed. The earlier stale-result suspicion was not reproduced; no additional result/navigation code fix was claimed. Native worker is saving detailed build evidence in BETA-SMOKE-MATRIX.md. Physical-device and signed-candidate acceptance remain open.


## Coordinator verification after physical iPhone testing — 2026-10-21

The iPhone worker completed its local iPhone 16e smoke test. Native build/install and onboarding, local link/message/manual-QR results, cold/warm deep links, outgoing text/image share sheets, history, settings persistence, foreground/background and server-free launch passed. Outgoing share sheets were cancelled without sending; this is not incoming iOS share-extension acceptance. Actual QR-camera recognition, tactile haptics, phone/email/screenshot analysis, iOS diagnostics lifecycle and release/TestFlight acceptance remain untested. Remote scan enrichment was disabled.

Coordinator reran affected checks after completion:

- PASS: 228 tests; lint; app TypeScript check; git diff --check.
- PASS: Info.plist, Expo.plist and entitlements syntax checks.
- PASS: Android, iOS and web production bundle exports, /tmp/klikniet-iphone-combined-export.
- PASS: current AppDelegate.swift, Info.plist and app.json SHA-256 values match the worker's final tested source identifiers.
- Cleanup: no TCP listener on port 8082. Worker recorded revocation of the app's iPhone Local Network permission and restoration of preferences.
- Signing limitation: codesign --verify --deep --strict on the development app returned CSSMERR_TP_NOT_TRUSTED on this Mac. Installation and launch on the test phone passed, but signing-chain/release validation is not established by this run.

The generated ios/ directory remains untracked. Preserve its scene lifecycle patch before regenerating native sources or preparing distribution; clean prebuild would erase it. The native build currently needs the documented deployment-target override. Earlier backend/SQL and Android emulator checks remain applicable to their unchanged source, not a new signed beta candidate. Provider credentials, distribution/rollback, live Sentry, physical-device accessibility and privacy/store decisions remain open; dependency advisories remain tracked risks. Android source upload was subsequently explicitly authorized by the user; the current signed candidate and its acceptance are tracked in the latest Android section of BETA-SMOKE-MATRIX.md.
