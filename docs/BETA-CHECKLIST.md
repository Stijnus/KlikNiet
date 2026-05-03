# KlikNiet Beta Execution Checklist v3

> **Goal**: Ship a closed beta/TestFlight build with full anonymous functionality, local-first data, Benelux country profiles, live official alert feeds, cautious result wording, and polished core UX -- without auth.
>
> **Date**: 2026-05-03
> **Target**: Apple TestFlight + Google Play Internal/Closed Testing

---

## Guiding Principle

KlikNiet beta should feel like a trustworthy, polished, privacy-first anti-phishing app for Benelux consumers.

This beta is **not** about accounts, sync, or cloud identity.
This beta **is** about:

- reliable scan flows
- stable backend enrichment
- correct country-specific defaults for Belgium, Netherlands, and Luxembourg
- official/local alert feeds that degrade gracefully
- honest, cautious results
- strong release discipline
- crash visibility
- accessible UX
- enough testing to ship with confidence

---

## Scope Decision

### In scope for beta
- 6 scan flows fully working
- local-first history
- onboarding
- required first-run country choice for Belgium, Netherlands, or Luxembourg
- country switch in Profile
- country-specific alerts:
  - BE: Safeonweb
  - NL: Fraudehelpdesk
  - LU: GOVCERT.LU with local fallback
- emergency/help
- live backend enrichments
- QR camera scanning
- remote config / kill switch
- crash reporting
- accessibility pass
- privacy/store readiness
- basic analytics
- optional share-in flows if stable enough
- optional push alerts if operational workflow is ready
- store beta submission setup for TestFlight and Google Play testing tracks

### Explicitly out of scope for beta
- auth / user accounts
- cloud sync / cloud history
- user profiles
- community identities
- widgets
- education / quiz gamification
- dark mode
- certificate pinning
- safe-preview browser
- full E2E suite as a beta blocker
- AI / ML features (heuristics + Safe Browsing + VirusTotal are sufficient for beta; AI OCR for screenshot is the highest-value post-beta addition)
- worldwide launch; beta stays Benelux-focused

---

## Beta Definition

> KlikNiet beta ships with full anonymous functionality, local-first data, Benelux country profiles, live official alert feeds, live threat enrichment, cautious result wording, crash reporting, and polished core UX. Auth, sync, and cloud identity features remain post-beta. Push alerts and share-in flows are included only if implementation is stable enough for beta.

---

## Store Beta Notes

- **Apple TestFlight**: beta builds submitted through TestFlight should still be intended for public distribution and comply with App Review Guidelines. Source: https://developer.apple.com/testflight and https://developer.apple.com/app-store/review/guidelines
- **Google Play**: use Internal Testing for fast sanity checks, then Closed Testing when preparing broader beta access. Some personal Play Console accounts created after November 13, 2023 have extra testing requirements before production access. Source: https://support.google.com/googleplay/android-developer/answer/9845334
- **Claim discipline**: store metadata must say KlikNiet helps spot suspicious links/messages and gives cautious guidance. Do not claim that it blocks all phishing, prevents all scams, or guarantees safety.

---

# P0 -- Must Be Done Before Beta

These are hard blockers. No beta without them.

---

## 1. Build & Release Setup

**Why**: Without this, there is no beta build to distribute.

- [x] Create `eas.json` with `development`, `preview`, and `production` profiles
- [x] Verify Android package name `be.klikniet.app`
- [x] Verify iOS bundle identifier `be.klikniet.app`
- [x] Add `expo-updates` configuration for OTA updates
- [x] Configure `preview` profile for staging/live remote enrichment
- [x] Confirm Expo app version is `1.0.0` pre-release
- [x] Confirm app assets are wired in `app.json`:
  - icon
  - splash image
  - light theme launch background
- [ ] Configure Android keystore / upload key for Play Store
- [ ] Configure iOS provisioning profiles and certificates
- [ ] Configure EAS environment secrets for preview and production:
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
  - `EXPO_PUBLIC_SENTRY_DSN`
  - provider keys where needed server-side only
- [ ] Use separate Supabase projects / keys for staging and production
- [ ] Verify `app.json` / app config versioning strategy:
  - semantic app version
  - Android version code
  - iOS build number
- [ ] Produce first internal Android build
- [ ] Produce first internal iOS TestFlight build
- [ ] Upload Android build to Play Console Internal Testing
- [ ] Upload iOS build to App Store Connect / TestFlight
- [ ] Verify fresh install launches cleanly on both platforms
- [ ] Verify upgrade install also launches cleanly from an older dev build

**Estimated effort**: 1-2 days
**Done when**: You can install and run the app on physical iPhone and Android devices through TestFlight / Internal Testing.

---

## 2. Crash Reporting (Sentry)

**Why**: Beta users will find crashes and runtime failures you never saw locally.

- [x] Install `@sentry/react-native`
- [ ] Configure Sentry DSN via env vars for staging and production
- [x] Wire Sentry into app startup
- [x] Replace `ErrorBoundary` placeholder with real reporting
- [ ] Add release tagging (`version + build number`)
- [ ] Add environment tagging (`staging` / `production`)
- [ ] Add navigation breadcrumbs
- [ ] Add scan-flow breadcrumbs
- [ ] Capture backend call failures
- [ ] Configure event scrubbing
- [x] Add `beforeSend` filtering to remove:
  - URLs
  - phone numbers
  - message content
  - raw email header content
  - any other possible PII
- [ ] Force a test crash in development
- [ ] Force a test crash in internal beta build
- [ ] Verify event appears in Sentry with correct tags

**Estimated effort**: 0.5-1 day
**Done when**: A forced crash in TestFlight / Internal Testing appears in Sentry with correct release and environment metadata, and no PII is present.

---

## 3. Core Test Suite

**Why**: You need confidence that the 6 scan engines and state transitions do not break during iteration.

- [x] Expand **link analysis tests**:
  - IP hosts
  - punycode
  - long query strings
  - `@`-sign URLs
  - suspicious TLDs
  - shortener hosts
  - impersonation cases
- [x] Expand **phone analysis tests**:
  - Belgian premium numbers
  - all country code paths
  - repeated digits
  - invalid lengths
  - borderline cases
- [x] Add **message analysis tests**:
  - urgency keywords
  - credential keywords
  - payment keywords
  - brand detection
  - embedded link extraction
  - neutral message case
- [x] Add **QR analysis tests**:
  - URL
  - WiFi
  - vCard
  - plain text
  - malformed content
  - implicit protocol handling
- [x] Add **email header analysis tests**:
  - SPF pass / fail / softfail
  - DKIM pass / fail
  - DMARC pass / fail
  - reply-to mismatch
  - risky relay country
  - bulk mailer detection
- [ ] Expand **screenshot analysis tests**:
  - all 7 signals
  - stacked severity combinations
  - low-signal case
- [x] Add **reducer / app-state tests**:
  - all action types
  - state transitions
  - status machine integrity
  - error paths
  - reset behavior
- [x] Expand **i18n tests**:
  - missing key fallback
  - all 4 locale files load
  - interpolation with missing vars
  - locale switching
- [x] Add **country profile tests**:
  - supported Benelux country codes
  - region detection fallback
  - country-specific trusted domains, brands, emergency contacts, and phone defaults
- [x] Add **country alert tests**:
  - local fallback returns BE/NL/LU alerts
  - BE uses Safeonweb
  - NL uses Fraudehelpdesk
  - LU uses GOVCERT.LU before local fallback
  - stale cached alerts do not hide working live country feeds
- [x] Add **reason builder tests** for backend enrichment thresholds:
  - domain age
  - safe browsing response mapping
  - VirusTotal score mapping
  - Tellows score mapping
- [x] Update `package.json` test script to run all tests consistently

**Estimated effort**: 2-3 days
**Current status**: latest verified suite was `168/168` passing.
**Done when**: `npm test` runs a meaningful suite across the major engines, country profiles, alert repositories, and state logic with zero failures.

---

## 4. Backend Hardening

**Why**: Real users will send malformed, oversized, spammy, and unexpected inputs.

- [x] Add input validation to all 5 edge functions
- [x] Reject empty payloads
- [x] Reject malformed payloads
- [x] Reject oversized payloads
- [x] Add explicit payload size limits where appropriate
- [x] Add timeouts to all outbound requests using `AbortController`
- [x] Verify timeout behavior is consistent across all functions
- [x] Add rate limiting per IP and/or per device/install ID where possible
- [ ] Add abuse protection for report submission endpoint
- [x] Add structured JSON logging for each function invocation
- [x] Add structured logging for external provider failures
- [x] Route analytics through an Edge Function instead of direct anonymous table inserts
- [ ] Verify staging and production environments use separate provider keys
- [x] Audit fallback handling for all repository/service fetch paths
- [x] Ensure every failure returns a safe degraded response
- [x] Audit Supabase RLS:
  - `alerts`: read-only where intended
  - `config`: read-only where intended
  - `reports`: insert-only where intended
  - `push_tokens`: tightly controlled write path
  - `analytics`: tightly controlled write path
- [x] Return structured `400` responses for invalid input
- [x] Return safe, non-leaky `500` responses for internal failures
- [ ] Deploy/redeploy the analytics Edge Function and verify service-role-only inserts
- [ ] Stress test with repeated requests and malformed inputs

**Estimated effort**: 1-2 days
**Done when**: Edge functions reject bad input gracefully, survive burst traffic without crashing, and fail safely when upstream providers break.

---

## 5. Remote Config / Kill Switch

**Why**: If a backend enrichment breaks during beta, you need to disable it without shipping a new build.

- [x] Extend config storage with feature flags:
  - `enable_safe_browsing`
  - `enable_virustotal`
  - `enable_tellows`
  - `enable_domain_age`
  - `enable_push_alerts`
  - `enable_share_in` if applicable
- [x] Add optional `maintenance_message`
- [x] Load config on app startup
- [x] Cache config locally with safe defaults
- [x] Pass flags into relevant scan flows
- [x] Skip disabled enrichments gracefully
- [x] Show unavailable/degraded state clearly in UI when a service is disabled
- [x] Verify app still functions if config fetch fails
- [ ] Test live toggling:
  - disable VirusTotal
  - disable Tellows
  - disable alerts
  - add maintenance banner
- [ ] Verify country-aware config behavior:
  - BE defaults to Belgian trusted domains and emergency contacts
  - NL defaults to Dutch trusted domains and emergency contacts
  - LU defaults to Luxembourg trusted domains and emergency contacts
  - switching country in Profile reloads Home and Alerts without reinstalling

**Estimated effort**: 0.5-1 day
**Done when**: You can disable a broken remote feature from Supabase and the app adapts safely without needing a new store build.

---

## 6. Copy & Result Safety Audit

**Why**: A security app must not imply guarantees it cannot make.

- [ ] Audit all result headlines across all scan types
- [ ] Replace any "safe" / "veilig" phrasing with cautious alternatives
- [ ] Prefer wording such as:
  - "No obvious warning signs found"
  - "Geen duidelijke waarschuwingssignalen gevonden"
  - "Based on our checks"
  - "Op basis van onze controles"
- [ ] Audit result summaries for uncertainty and honesty
- [ ] Audit recommended actions so they stay practical and non-absolute
- [ ] Ensure low-risk results never imply guaranteed safety
- [x] Add persistent disclaimer on result screen:
  - "KlikNiet biedt geen garantie. Neem bij twijfel rechtstreeks contact op met de officiële organisatie via haar officiële website of telefoonnummer."
- [ ] Review all four language files for tone consistency
- [ ] Review onboarding / FAQ / alerts copy for same cautious tone
- [ ] Review store-facing claims:
  - do not say "blocks all phishing"
  - do not say "prevents all scams"
  - do not imply guaranteed safety
  - describe KlikNiet as decision support and warning-sign detection
- [ ] Review country copy in all four locales:
  - NL: België, Nederland, Luxemburg
  - FR: Belgique, Pays-Bas, Luxembourg
  - EN: Belgium, Netherlands, Luxembourg
  - DE: Belgien, Niederlande, Luxemburg

**Estimated effort**: 0.5-1 day
**Done when**: No user-facing result copy implies guaranteed safety or encourages blind trust.

---

## 7. Accessibility Pass

**Why**: A security app must be usable by everyone, including screen reader users and users with larger text settings.

- [ ] Add `accessibilityLabel` to all interactive elements
- [ ] Add `accessibilityRole` where appropriate
- [ ] Add `accessibilityHint` for non-obvious actions
- [ ] Add `accessibilityState` for disabled / selected states
- [ ] Verify tab labels are localized through `t()`
- [ ] Verify top-bar actions are localized through `t()`
- [ ] Test dynamic text scaling at maximum size
- [ ] Fix clipped or overlapping text
- [ ] Check contrast for WCAG AA targets
- [x] Respect reduced motion preferences where applicable
- [ ] Run VoiceOver smoke test on iPhone
- [ ] Run TalkBack smoke test on Android
- [ ] Confirm all 6 scan flows can be completed without getting stuck
- [ ] Confirm result screen and history are screen-reader navigable

**Estimated effort**: 1-2 days
**Done when**: A screen reader user can complete the core app flows end-to-end without major friction or dead ends.

---

## 8. Privacy & Store Basics

**Why**: You cannot distribute broadly or pass store review without proper privacy disclosure.

- [ ] Host privacy policy at a real public URL
- [ ] Reference hosted privacy policy in store metadata
- [ ] Prepare App Store privacy nutrition labels
- [ ] Prepare Play Store data safety answers
- [ ] Prepare Google Play app access/testing notes:
  - explain anonymous/no-login flow
  - explain country selection without GPS
  - list tester smoke scenarios
- [ ] Prepare App Store Review/TestFlight notes:
  - explain anonymous/no-login flow
  - explain camera/photo permissions
  - explain remote alert/enrichment behavior
- [ ] Verify permission copy for camera / photo library / notifications is accurate
- [ ] Document local storage usage:
  - onboarding flag
  - scan history
  - config cache
  - language setting
  - selected country
  - country-specific alert cache
  - analytics opt-out preference
  - anonymous install ID
- [ ] Document remote transmission:
  - edge function inputs
  - official alert feed requests
  - anonymous reports
  - crash reporting metadata
  - analytics events
  - push token registration
- [ ] Decide whether analytics and crash reporting are opt-out or disclosure-only
- [ ] Reflect that decision in privacy policy
- [ ] Add disclosure in onboarding and/or settings

**Estimated effort**: 1 day
**Done when**: Privacy policy is live, store safety forms are ready, and the app's data handling is clearly documented and disclosed.

**Store copy guardrail**: App Store / Play Store copy should say KlikNiet helps users check suspicious links, phone numbers, messages, QR codes, screenshots, and email headers. It must not market the app as a replacement for banks, police, official fraud reporting channels, or professional security tools.

---

## 9. Device & Scenario Smoke-Test Matrix

**Why**: Many beta-breaking issues only show up on real devices and real usage paths.

- [ ] Fresh install on iPhone
- [ ] Fresh install on Android
- [ ] Upgrade install over older dev build
- [ ] First-run onboarding country choice:
  - Belgium
  - Netherlands
  - Luxembourg
- [ ] Profile country switching:
  - BE -> NL
  - NL -> LU
  - LU -> BE
- [ ] Launch with no network
- [ ] Launch with flaky / slow network
- [ ] Link scan end-to-end
- [ ] Phone scan end-to-end
- [ ] Message scan end-to-end
- [ ] QR scan end-to-end
- [ ] Screenshot scan end-to-end
- [ ] Email header scan end-to-end
- [ ] Denied camera permission flow
- [ ] Denied photo library permission flow
- [ ] Remote backend unavailable flow
- [ ] Kill-switch-disabled service flow
- [ ] Background/foreground restore during an active scan
- [ ] History save / open / clear flow
- [ ] Result sharing flow
- [ ] Alerts screen load
- [ ] Alerts source validation:
  - Belgium shows Safeonweb alerts or Safeonweb fallback state
  - Netherlands shows Fraudehelpdesk alerts or fallback state
  - Luxembourg shows GOVCERT.LU alerts or local fallback state
- [ ] Emergency screen load
- [ ] Emergency guidance matches selected country
- [ ] Onboarding first-run behavior
- [ ] Locale switching behavior

**Estimated effort**: 0.5-1 day
**Done when**: The app survives the full smoke matrix on at least one real iPhone and one real Android device.

---

## 10. Release Freeze & Triage Setup

**Why**: Without a freeze and triage discipline, beta scope will drift and never actually ship.

- [ ] Define feature freeze date
- [ ] Define beta candidate date
- [ ] Define allowed changes after freeze:
  - blocker fixes
  - critical crash fixes
  - legal/privacy fixes
  - store compliance fixes
- [ ] Define bug severity labels:
  - blocker
  - high
  - medium
  - low
  - nice-to-have
- [ ] Set up feedback intake channel for testers
- [ ] Set up issue template for beta feedback
- [ ] Assign ownership for triage and release decisions
- [ ] Prepare tester invite copy:
  - install link
  - supported countries
  - what to test
  - what not to submit (real passwords, bank codes, private documents)
  - where to send feedback
- [ ] Prepare beta feedback template:
  - device/platform/build number
  - selected country
  - locale
  - scan type
  - expected vs actual behavior
  - screenshot optional, with warning not to include private data

**Estimated effort**: 0.5 day
**Done when**: There is a clear cutoff for features and a clear path for handling incoming beta issues.

---

# P1 -- Strong Beta Additions

These are high-value improvements, but the first closed beta can still proceed without some of them if needed.

---

## 11. QR Camera Scanner

**Why**: Makes QR scanning feel complete and removes manual friction.

- [x] Add live QR scanner using camera
- [x] Parse scanned content into existing QR pipeline
- [x] Reuse existing permission handling pattern
- [x] Keep manual input as fallback
- [x] Test common QR content types:
  - URL
  - WiFi
  - vCard
  - plain text
- [ ] Handle duplicate rapid scans cleanly

**Estimated effort**: 1 day
**Done when**: A user can scan a QR code with the camera and immediately receive a result.

---

## 12. Share Extension / Android Share Target

**Why**: One of the highest-value UX upgrades, but also a higher-risk integration item.

- [ ] iOS share extension accepts URL and text
- [x] Android share target accepts `text/plain` and `text/uri-list`
- [x] Route shared URLs into link check
- [ ] Route shared text into message check
- [x] Handle cold-start launch from share
- [x] Handle app-open while already running
- [ ] Test from WhatsApp, SMS, email, browser

**Estimated effort**: 2-3 days
**Done when**: Sharing suspicious content from another app opens KlikNiet with analysis-ready input.

**Note**: High-value, but not allowed to block the first closed beta if unstable.

---

## 13. Basic Analytics

**Why**: You need usage visibility during beta, but without collecting PII.

- [x] Generate anonymous install ID on first launch
- [x] Store anonymous install ID locally
- [ ] Add analytics opt-out toggle in settings
- [x] Respect opt-out in analytics sender
- [ ] Track minimal event set:
  - `scan_started`
  - `scan_completed`
  - `scan_failed`
  - `permission_denied`
  - `backend_unavailable`
  - `result_screen_reached`
  - `report_submitted`
  - `share_extension_used`
- [ ] Do not send:
  - URLs
  - phone numbers
  - message content
  - screenshot contents
  - raw email headers
- [x] Create simple backend storage path
- [x] Verify events are fire-and-forget and cannot block UX
- [ ] Deploy analytics Edge Function to staging and verify inserts

**Estimated effort**: 1-2 days
**Done when**: You can see which scan types are used and where users fail or drop off, without storing PII.

---

## 14. Push Notifications

**Why**: Valuable for proactive alerting, but only if alert operations are genuinely ready.

- [ ] Install and configure `expo-notifications`
- [ ] Request permission in an opt-in flow
- [ ] Register push token anonymously
- [ ] Store push tokens securely in backend
- [ ] Associate token with platform and locale only
- [ ] Add token cleanup / invalid token handling
- [ ] Create alert publish-to-push workflow
- [ ] Handle notification tap -> navigate to relevant screen
- [ ] Add notification toggle in settings
- [ ] Verify privacy disclosures mention push tokens

**Estimated effort**: 2-3 days
**Done when**: Publishing a valid alert can notify opted-in testers reliably.

**Note**: Push is valuable, but should not block the first closed beta if publishing operations are not ready.

---

# P2 -- Explicitly Post-Beta

These are valuable, but intentionally postponed.

| Feature | Why it waits |
|---------|--------------|
| Auth / user accounts | No beta-critical feature depends on identity |
| Cloud sync / cloud history | Local-first is sufficient for beta |
| Account-backed user profiles | Requires auth and backend identity model; local Profile screen is allowed for beta |
| Community profiles / trust scores | Requires identity and moderation model |
| Widgets | Nice-to-have, not core product value |
| Certificate pinning | Better suited for post-beta production hardening |
| Full E2E suite (Detox/Maestro) | Valuable, but not a blocker for first closed beta |
| Safe-preview browser | High complexity, not core beta value |
| Education / quiz | Engagement feature, not core scanning value |
| Dark mode | Deferred by current design direction |
| Advanced history filters | Not necessary for first beta |
| Cross-device restore | Requires cloud identity model |
| AI screenshot OCR | Highest-value AI addition: a vision model call (Claude/GPT-4V) could replace the manual screenshot checklist with automated text extraction + existing message/link analysis pipeline. No AI is needed for beta — Safe Browsing + VirusTotal + heuristics cover the core flows. Queue for v1.1. |
| AI message analysis | Current keyword heuristics are sufficient for beta. An LLM could catch more nuanced manipulation across languages post-beta. |

---

# Current Beta-Critical Delta

Based on the latest `main`, the remaining work is mostly release operations and manual validation, not core product implementation.

## Step 1 -- Release Foundation
**Estimated**: 1-2 days

- Configure Android and iOS credentials
- Configure EAS preview/production secrets
- Produce Android and iOS preview builds
- Upload to Play Internal Testing and TestFlight

## Step 2 -- Store And Privacy
**Estimated**: 1-2 days

- Host privacy policy
- Complete Play Data Safety
- Complete App Store privacy labels
- Prepare review notes and tester instructions

## Step 3 -- Real-Device Validation
**Estimated**: 1-2 days

- Run `docs/BETA-SMOKE-MATRIX.md`
- Verify BE/NL/LU feeds on real devices
- Verify Sentry smoke event in beta build
- Verify no PII appears in logs/crash events

## Step 4 -- Triage Setup
**Estimated**: 0.5 day

- Freeze non-blocker features
- Create feedback channel
- Create beta issue template
- Decide who can approve store uploads

# Total Estimate

**Current path to store beta from latest `main`**: ~3-6 working days, assuming store accounts, Apple membership, Android signing, Supabase secrets, and EAS credentials are available.

---

# Exit Criteria for Closed Beta

KlikNiet is ready for closed beta when all of the following are true:

- [ ] Internal iOS and Android builds install on real devices
- [ ] All 6 scan flows work or fail gracefully
- [ ] First-run country selection works for BE, NL, and LU
- [ ] Profile country switching works and reloads Home/Alerts
- [ ] BE/NL/LU alert feeds show official sources or clear fallback states
- [ ] Core backend enrichments are observable and remotely controllable
- [ ] Sentry is live and scrubbed of PII
- [ ] Core test suite passes reliably
- [ ] Result wording is cautious and non-absolute
- [ ] Accessibility pass is completed at smoke-test level
- [ ] Privacy disclosures and hosted privacy policy are ready
- [ ] Smoke-test matrix has been completed on at least one real iPhone and one real Android device
- [ ] Feature freeze and bug triage process are in place

---

# Final Product Positioning for Beta

> KlikNiet beta is a privacy-first, anonymous Benelux anti-phishing app with local-first history, country-aware alerts, multi-vector scam checks, live threat enrichment, cautious guidance, and a polished mobile UX -- intentionally shipped without auth, sync, or cloud identity until the core product is validated.
