# KlikNiet — Reworked Production Roadmap

**Date:** 2026-03-28
**Status:** Approved — supersedes `2026-03-27-production-roadmap-design.md`
**Scope:** Full phased roadmap from MVP to multi-channel anti-phishing product
**Vision:** Protect Belgian consumers against phishing across all digital channels — links, phone numbers, screenshots, chat messages, emails, and QR codes.

---

## 1. Context & Current State

KlikNiet is a Belgian consumer anti-phishing app (React Native + Expo Router). Phase 1 hardening has been completed (~90%), delivering:

- 3 working scan flows (link, phone, screenshot) with deterministic risk scoring
- Pure analysis services — no side effects, testable, correct
- Signal stacking risk model (`deriveRiskFromReasons`)
- Repository abstraction layer ready for backend swap
- Token-driven "Serene Sentinel" design system
- Error boundary, async analyze flows, permission handling, Android BackHandler
- Privacy policy screen, app.json configured for store submission
- 10 passing unit tests

**Production readiness score: ~65/100**

### 1.1 Known Gaps in Current Codebase

| Category | Issue | Location |
|----------|-------|----------|
| Dead code | `assessLinkRisk()`, `assessPhoneRisk()`, `nextScreenshotRisk()` — unused, superseded by `deriveRiskFromReasons` | `src/domain/risk.ts:102-143` |
| Dead code | `RiskPanel`, `FlowEntryCard`, `SectionHeader` — never imported | `src/components/` |
| Hardcoded colors | `rgba(146, 0, 40, ...)` in ActionTile, `rgba(0, 68, 148, ...)` in InputField and home screen | `src/components/ActionTile.tsx`, `src/components/InputField.tsx`, `app/(tabs)/index.tsx` |
| Fake UI state | Notification dot always visible with no notification system | `src/components/TopBar.tsx:30-31` |
| Accessibility | Zero `accessibilityLabel`, `accessibilityRole`, or `accessibilityHint` anywhere | Codebase-wide |
| No input limits | Link and phone inputs accept unlimited length | `app/link-check.tsx`, `app/number-check.tsx` |
| No persistence | Scan results vanish when leaving result screen | `src/state/app-state.tsx` |
| No onboarding | Users land on home with no introduction | — |
| Static data | Alert `timeAgo` is hardcoded string, not computed | `src/repositories/alerts.ts` |
| Missing deep link | Permission denial tells user to go to Settings but doesn't link there | `src/state/app-state.tsx` |
| Single ErrorBoundary | One crash in any flow takes down entire app | `app/_layout.tsx` |
| Scope gap | Only handles links, phone numbers, screenshots — no email, chat, SMS, or QR analysis | — |

---

## 2. Architecture Invariants (must hold across all phases)

1. **Local-first** — All analysis works 100% offline. Backend is additive, never a dependency for core functionality.
2. **Repository abstraction** — `src/repositories/` is the seam between local and remote data. Consumers import interfaces, not implementations.
3. **Pure analysis services** — `src/services/` functions remain pure, side-effect-free, locally executable. Never moved server-side until Phase 5 at earliest.
4. **One risk pipeline** — Every scan type produces `ScanReason[]` → `deriveRiskFromReasons()` → `ScanResult`. One pipeline, many inputs.
5. **Token-driven design** — All styling references `src/theme/tokens.ts`. Zero inline color literals or ad-hoc spacing.
6. **Dutch-first** — All user-facing copy remains Dutch. No i18n infrastructure until explicitly scoped.

---

## 3. Expanded Product Scope

| Channel | Current State | Target State |
|---------|--------------|--------------|
| **Suspicious links** (URLs) | Working — 9 pattern checks | Enhance with domain age, WHOIS, reputation API (Phase 5) |
| **Phone numbers** | Working — 6 patterns, Belgian format detection | Add carrier lookup, known scam database (Phase 5) |
| **Screenshots** | Working — 7-signal guided checklist | Add OCR/AI text extraction (Phase 5) |
| **Chat messages** (WhatsApp, SMS, Messenger, email) | **Not started** | **New flow (Phase 2)**: paste message text → language/urgency/link analysis |
| **QR codes** | **Not started** | **New flow (Phase 2)**: scan QR → decode → run link analysis on decoded URL |

### 3.1 New Domain Types (Phase 2)

```typescript
// Added to src/domain/scan.ts
export type ScanKind = "link" | "phone" | "screenshot" | "message" | "qr";

export type MessageSource = "sms" | "whatsapp" | "email" | "messenger" | "other";

export interface MessageScanInput {
  raw: string;                      // pasted message text
  source: MessageSource;            // user-selected channel
  extractedLinks: LinkScanInput[];  // auto-extracted URLs from message body
  validationError: string | null;
}

export interface QrScanInput {
  raw: string;                      // decoded QR content (URL, text, vCard, etc.)
  decodedUrl: LinkScanInput | null; // if QR contains a URL, parsed through prepareLinkInput
  contentType: "url" | "text" | "wifi" | "vcard" | "other";
  validationError: string | null;
}
```

### 3.2 Message Analysis Service (`src/services/message-analysis.ts`)

Pure function, same pattern as existing services. Signals:

| Signal ID | Label | What it detects | Severity |
|-----------|-------|-----------------|----------|
| `urgency_language` | Druk- of urgentietaal | "dringend", "onmiddellijk", "geblokkeerd", "laatste kans", deadline threats | suspicious |
| `credential_request` | Vraag om inloggegevens | Asks for passwords, PINs, card numbers, itsme codes | high_risk |
| `payment_pressure` | Betaaldruk | Asks to transfer money, pay a fine, buy gift cards | high_risk |
| `brand_impersonation` | Merkimitatie | Known brand names (banks, itsme, bpost) in informal context | suspicious |
| `suspicious_links` | Verdachte links in bericht | URLs in message body that fail link analysis | varies (from link analysis) |
| `poor_language` | Taalfouten of onnatuurlijk taalgebruik | Grammar/spelling anomalies, mixed languages | caution |
| `unknown_sender_claim` | Onbekende afzender claimt autoriteit | Claims to be from bank/government/police without verification | suspicious |
| `too_good_offer` | Te mooi om waar te zijn | Prize notifications, unexpected refunds, lottery wins | suspicious |

Risk derivation: combines message-level signals with extracted link analysis using existing `deriveRiskFromReasons`.

### 3.3 QR Analysis Service (`src/services/qr-analysis.ts`)

- Decode QR content
- If URL: run full `prepareLinkInput` + `analyzeLink` pipeline
- If not URL: show decoded content with informational advisory
- Additional signal: QR found in unexpected physical context (user-confirmed via checklist item)

---

## 4. Phase 1B — Cleanup & Quality Gate

**Goal:** Close remaining Phase 1 gaps. Clean, accessible, store-submittable codebase with zero dead code or hardcoded values.

**Depends on:** Phase 1 (completed)
**Exit criteria:** Clean typecheck, 0 hardcoded colors, 0 dead code, accessibility labels on all interactive elements, both stores accept submission.

### Backlog

| ID | Task | Priority | Detail |
|----|------|----------|--------|
| P1B-01 | Remove deprecated risk functions | High | Delete `assessLinkRisk()`, `assessPhoneRisk()`, `nextScreenshotRisk()` from `src/domain/risk.ts`. Remove `riskDefinitions` and `RISK_CONFIG` exports if unused. |
| P1B-02 | Remove unused components | High | Delete `src/components/RiskPanel.tsx`, `src/components/FlowEntryCard.tsx`, `src/components/SectionHeader.tsx`. Verify no imports exist first. |
| P1B-03 | Replace hardcoded rgba() colors with tokens | High | In `ActionTile.tsx`: replace `"rgba(146, 0, 40, 0.65)"` and `"rgba(146, 0, 40, 0.05)"` with token-based `withOpacity` values. In `InputField.tsx`: replace `"rgba(0, 68, 148, 0.4)"`. In `app/(tabs)/index.tsx`: replace `"rgba(0, 68, 148, 0.18)"` and `"rgba(213, 227, 252, 0.45)"`. Add new token entries if needed. |
| P1B-04 | Fix TopBar notification dot | High | Hide the red dot entirely (no notification system exists). Make it conditional: only show when there is an actual unread alert count > 0. For now, remove the dot element. |
| P1B-05 | Add accessibility labels to all interactive elements | High | Add `accessibilityLabel` and `accessibilityRole` to: all `Button` variants, all `ActionTile` instances, all `Pressable` elements, `InputField`, `TopBar` back button, tab bar icons. Follow pattern: `accessibilityRole="button"` + descriptive Dutch label. |
| P1B-06 | Add input length limits | Medium | `maxLength={2048}` on link input, `maxLength={20}` on phone input. |
| P1B-07 | Add per-screen ErrorBoundary wrappers | Medium | Wrap each flow screen (`link-check`, `number-check`, `screenshot-check`, `result`) in its own `ErrorBoundary` so a crash in one flow doesn't take down the app. |
| P1B-08 | Add "Open Instellingen" deep link for permanent permission denial | Medium | When `canAskAgain: false`, show a button that calls `Linking.openSettings()` to take user directly to app settings. |
| P1B-09 | Supply app icon and splash screen assets | Critical | Design and export actual icon (1024x1024 + all required sizes) and splash screen. Replace placeholder `assets/icon.png` and `assets/splash.png`. |
| P1B-10 | iOS + Android smoke tests on real devices | Critical | Run full test matrix from original spec (section 3.6) on physical devices. All 3 scan flows end-to-end, permission flows, back button, empty states. |
| P1B-11 | App Store / Play Store listing metadata | Critical | App name, short description, long description (Dutch), screenshots (all screen sizes), age rating, category (Utilities), privacy policy URL. |

---

## 5. Phase 2 — New Scan Channels + Scan History

**Goal:** Expand from 3 to 5 scan types. Add persistent scan history. KlikNiet now covers the most common phishing vectors Belgian consumers encounter.

**Depends on:** Phase 1B (clean codebase)
**Exit criteria:** 5 working scan flows, scan history persists across app restarts, all new analysis tests pass, typecheck clean.

### Backlog

| ID | Task | Priority | Detail |
|----|------|----------|--------|
| P2-01 | Extend `ScanKind` type and add new input types | Critical | Add `"message"` and `"qr"` to `ScanKind`. Add `MessageScanInput`, `MessageSource`, `QrScanInput` interfaces to `src/domain/scan.ts`. |
| P2-02 | Build message analysis service | Critical | Create `src/services/message-analysis.ts` with `prepareMessageInput()` and `analyzeMessage()`. Implement: URL extraction from text body, urgency language detection (Dutch keyword list), credential/payment request detection, brand impersonation detection, poor language signal. All signals produce `ScanReason[]` fed to `deriveRiskFromReasons`. |
| P2-03 | Build QR analysis service | High | Create `src/services/qr-analysis.ts` with `prepareQrInput()` and `analyzeQr()`. If decoded content is URL, delegate to `analyzeLink`. If not URL, produce informational result. |
| P2-04 | Add message + QR flow slices to app state | Critical | Add `MessageFlowState` and `QrFlowState` to `AppState` in `src/state/app-state.tsx`. Add dispatch actions: `SET_MESSAGE_RAW`, `SET_MESSAGE_SOURCE`, `SET_MESSAGE_ERROR`, `SET_MESSAGE_VALIDATING`, `SET_MESSAGE_RESULT`, `SET_QR_RAW`, `SET_QR_ERROR`, `SET_QR_VALIDATING`, `SET_QR_RESULT`, `CLEAR_QR`. Expose `analyzeMessageFlow()` and `analyzeQrFlow()` as async functions returning `Promise<boolean>`. |
| P2-05 | Build message check screen | Critical | Create `app/message-check.tsx`. Layout: multiline text input for pasted message, source selector (SMS / WhatsApp / Email / Messenger / Anders), analyze button. Same patterns as existing flow screens: FlowHeader, async onPress, BackHandler, loading indicator. |
| P2-06 | Build QR check screen | High | Create `app/qr-check.tsx`. Layout: camera viewfinder for QR scanning (using `expo-camera` barcode detection), option to paste QR content manually, analyze button. Handle camera permission with same `canAskAgain` pattern. |
| P2-07 | Update home screen with new ActionTiles | High | Add "Bericht checken" and "QR-code" tiles to the tools grid on `app/(tabs)/index.tsx`. Rearrange grid layout to accommodate 5 tools + emergency tile. |
| P2-08 | Update `currentResult` derivation for new flow types | High | Extend the `lastCompletedKind` logic in `app-state.tsx` to include `"message"` and `"qr"` cases. |
| P2-09 | Implement scan history persistence | High | Create `src/repositories/scan-history.ts`. Store `ScanResult[]` in AsyncStorage with UUID `id` and `syncedAt: null` (future-proof). Max 50 records, oldest pruned on overflow. Provide `getScanHistory()`, `addScanResult()`, `clearScanHistory()`. |
| P2-10 | Build scan history screen | High | Create `app/history.tsx` (or accessible from profile tab as "Mijn controles"). Shows list of past scan results with risk badge, kind icon, headline, timestamp. Tap to view full result. Designed empty state when no history exists. |
| P2-11 | Add "Scan iets anders" action on result screen | Medium | Secondary button on `app/result.tsx` that navigates to home with state cleared. |
| P2-12 | Save scan results to history automatically | Medium | After any `SET_*_RESULT` dispatch, persist the result to scan history. Can be done in the analyze flow functions after dispatch. |
| P2-13 | Add `expo-camera` dependency and permissions | High | Install `expo-camera`. Add camera barcode scanning permission to `app.json` plugins. Add Dutch permission description. |
| P2-14 | Write unit tests for message analysis | High | Minimum 8 test cases: empty input, clean message, urgency language, credential request, payment pressure, brand impersonation, message with suspicious link, message with multiple signals stacking to high_risk. |
| P2-15 | Write unit tests for QR analysis | Medium | Test cases: URL QR → link analysis, non-URL QR → informational result, empty QR, malformed content. |
| P2-16 | Add example inputs for message and QR flows | Medium | Add `exampleMessage` and `exampleQrContent` to `src/repositories/examples.ts` for demo/testing. |

---

## 6. Phase 3 — Onboarding, Settings & Polish

**Goal:** KlikNiet feels like a complete, polished product. Users understand it immediately, trust it, and want to return.

**Depends on:** Phase 2 (5 scan flows working)
**Exit criteria:** Onboarding flow works on fresh install, settings screen fully functional, all empty/error states designed, native speaker copy review completed.

### Backlog

| ID | Task | Priority | Detail |
|----|------|----------|--------|
| P3-01 | Build 3-screen onboarding flow | High | Screen 1: What KlikNiet does ("Bescherm jezelf tegen phishing"). Screen 2: How the 5 checks work (icon + one-liner each). Screen 3: Privacy promise ("Alles blijft op je toestel"). Shown once on first cold launch, gated by AsyncStorage flag. Skippable from screen 1. Full-bleed typographic style consistent with Serene Sentinel. |
| P3-02 | Build settings screen (replace profile tab) | High | Replaces current `app/(tabs)/profiel.tsx`. Sections: About (app version, build number), Privacy (link to privacy policy), Mijn controles (link to history), Wis geschiedenis (clear scan history with confirmation dialog), Help / FAQ (link to FAQ screen). Keep the calm, tonal-surface design. |
| P3-03 | Build Help / FAQ screen | Medium | Create `app/faq.tsx`. Static screen with 8-10 common questions: "Is mijn data veilig?", "Werkt de app zonder internet?", "Wat als ik al geklikt heb?", "Hoe werkt de risicoscore?", etc. Expandable accordion or simple stack layout. |
| P3-04 | Result sharing — plain text | Medium | Add share button to `app/result.tsx`. Uses React Native `Share` API. Formats result as: risk level, headline, summary, app attribution. No input content shared by default (privacy). |
| P3-05 | Result sharing — image card | Medium | Render a shareable image card showing: risk badge, headline, app branding. Uses `react-native-view-shot` or similar to capture a styled view as image. |
| P3-06 | Add loading skeletons for validating state | Medium | Replace plain spinner with skeleton/shimmer placeholders during `validating` status. Improves perceived performance on slower devices. |
| P3-07 | Compute `timeAgo` dynamically for alerts | Low | Replace hardcoded `timeAgo` strings in alert mock data with computed relative time (e.g., "2 uur geleden"). Create a `formatTimeAgo(date: string): string` utility. |
| P3-08 | Add haptic feedback on risk result | Low | Use `expo-haptics` to provide subtle haptic feedback when risk result is revealed. Light for low, medium for suspicious, heavy for high_risk. |
| P3-09 | Animated screen transitions | Low | Use `react-native-reanimated` for smooth transitions between scan input → validating → result. Fade or slide transitions. |
| P3-10 | Full Dutch copy audit | High | All user-facing text reviewed by native Dutch speaker. Criteria: calm not alarmist, actionable, consistent terminology ("controleer" as primary verb), trust-appropriate tone. Cover: all result headlines, error messages, permission explanations, onboarding copy, FAQ, settings labels. |
| P3-11 | Design all empty and error states | Medium | Every screen that can be empty gets a designed empty state (typographic, with icon — no generic placeholders). Every error state has an actionable recovery path. Screens: alerts (done), scan history, result (done — redirects), message check, QR check. |

---

## 7. Phase 4 — Thin Backend Spine

**Goal:** Remote content (alerts, config) and observability without disrupting local-first behaviour. No auth. No user profiles. No scan sync.

**Depends on:** Phase 3 (polished product)
**Exit criteria:** Remote alerts load and fall back gracefully, crash reporting active, telemetry opt-out working, all repository interfaces defined and swappable.

### Backlog

| ID | Task | Priority | Detail |
|----|------|----------|--------|
| P4-01 | Define repository interfaces | Critical | Create `src/repositories/interfaces/`: `IAlertRepository`, `IConfigRepository`, `IEmergencyRepository`. Each existing mock repository must satisfy the interface. Consumers import from interface, not implementation. |
| P4-02 | Implement remote alerts repository | High | Create `src/repositories/remote/alerts.ts`. Fetch alerts from REST endpoint on app launch and alerts tab focus. On network failure: fall back to local mock data silently. Alert schema backward-compatible with existing `AlertItem` type. |
| P4-03 | Implement remote config | High | Create `src/repositories/remote/config.ts`. Admin-updatable without app release: trusted domains list (currently hardcoded in `link-analysis.ts`), emergency contact numbers (currently hardcoded in `emergency.ts`), feature flags (reserved). Fetched at launch, cached locally. If fetch fails, last cache used. If no cache, hardcoded defaults apply. |
| P4-04 | Add Sentry crash reporting | High | Integrate Sentry (or Expo crash reporting). Automatic, zero PII. Replace `__DEV__` console.error in ErrorBoundary with Sentry capture in production. |
| P4-05 | Anonymous telemetry with opt-out | Medium | Track only: scan kind + risk level + timestamp. Never input content. Opt-out toggle in settings. Event payload audited before shipping — no free-text fields. |
| P4-06 | GDPR data flow documentation | Medium | Document all data flows: what is collected, where it goes, how long it's retained. Update privacy policy screen to reflect any changes from telemetry. |
| P4-07 | Push notification infrastructure | Medium | Set up push notification capability for high-severity Belgian phishing alerts. Use Expo Notifications. Opt-in only. Notification dot in TopBar now reflects real unread count. |
| P4-08 | Admin CMS for alert content | Low | Simple admin interface (web) for managing alert content. Alerts published via the remote alerts API. |
| P4-09 | Version remote config schema | Medium | Config payloads include `{ version: number }` from day one. App handles unknown versions gracefully by falling back to local defaults. |

---

## 8. Phase 5 — Intelligence Layer

**Goal:** Smarter analysis powered by external data and AI. Only scoped after Phase 4 ships and real usage data informs priorities.

**Depends on:** Phase 4 (backend operational) + real usage data

### Candidate Backlog (prioritized by user impact)

| ID | Task | Detail |
|----|------|--------|
| P5-01 | External domain reputation API | Integrate Google Safe Browsing or VirusTotal API. Adds a "known malicious" signal to link analysis. Falls back to local-only if API unavailable. |
| P5-02 | Phone number reputation lookup | Query Belgian telecom / known scam databases. Adds "reported number" signal to phone analysis. |
| P5-03 | OCR/AI text extraction from screenshots | Replace manual signal checklist with automated text extraction. Run extracted text through message analysis pipeline. On-device ML preferred (Core ML / ML Kit). |
| P5-04 | Email header analysis | If user forwards full email (with headers), parse SPF/DKIM/DMARC results. Add "failed authentication" signal. |
| P5-05 | Domain age + WHOIS analysis | Check domain registration age. Recently registered domains (< 30 days) get a signal boost. |
| P5-06 | Cloud scan history sync | Requires user auth. Sync local scan history to cloud for cross-device access. |
| P5-07 | User accounts and authentication | Email/password or Apple/Google sign-in. Required for cloud sync and personalized alerts. |
| P5-08 | Multi-language support | French and English translations. i18n infrastructure with language detection or manual selection. |
| P5-09 | Web companion | Progressive web app for desktop link checking. Shares analysis services with mobile app. |

---

## 9. Risk Register

| Risk | Phase | Likelihood | Impact | Mitigation |
|------|-------|------------|--------|------------|
| iOS/Android permission model differences | 1B | Medium | Medium | Explicit per-platform tests; `expo-image-picker` + `expo-camera` cover both |
| App Store rejection for missing privacy descriptions | 1B | High if skipped | High | All `Info.plist` keys populated before first submission |
| Dutch copy quality issues | 1B, 3 | Medium | Medium | Native speaker review before each store submission |
| Message analysis false positives on normal Dutch text | 2 | Medium | High | Extensive test suite; conservative severity assignment; test with real Belgian message corpus |
| QR camera permission conflicts with image picker camera | 2 | Low | Medium | Use `expo-camera` for QR, `expo-image-picker` for screenshot camera — separate permission flows |
| Scan history storage limits on low-end devices | 2 | Low | Low | Cap at 50 records; prune oldest; monitor AsyncStorage size |
| Network failure breaks previously offline-reliable flows | 4 | Low | High | All remote calls wrapped in try/catch; local data is always the fallback, never optional |
| Remote config schema drift between app versions | 4 | Medium | Medium | Version the config schema from day one; unknown versions fall back to local defaults |
| Telemetry collects more than intended | 4 | Low | High | Audit event payload before shipping; no free-text fields; code review gate |
| OCR/AI model size impacts app download size | 5 | Medium | Medium | On-device models only if < 20MB; otherwise use API with local fallback |

---

## 10. What Ships After Each Phase

### After Phase 1B
A fully functional, **store-submittable** anti-phishing app. 3 scan flows, accessible, clean codebase, zero dead code, privacy-respecting. **No backend required.**

### After Phase 2
A **multi-channel** phishing protection app. 5 scan types covering links, phones, screenshots, chat messages, and QR codes. Persistent scan history. This is the version that meaningfully differentiates KlikNiet from simple URL checkers.

### After Phase 3
A **polished product** users want to return to. Onboarding explains value immediately. Settings give control. Sharing enables word-of-mouth growth. Every state (empty, error, loading) is designed.

### After Phase 4
A **connected product** with live alerts, remote config, crash visibility, and anonymous usage insights. Still local-first — backend enhances, never gates.

### After Phase 5
An **intelligent product** with external threat data, AI-powered screenshot analysis, cloud sync, and multi-language support. Full platform.

---

## 11. What Stays Out of Scope Until Explicitly Prioritized

- User accounts and authentication (Phase 5)
- Cloud scan history sync (Phase 5)
- Backend scan processing — analysis stays on-device (Phase 5 at earliest)
- Multi-language / i18n infrastructure (Phase 5)
- Web version (Phase 5)
- Social features beyond basic sharing
- Monetization / premium features
- Enterprise / B2B features
