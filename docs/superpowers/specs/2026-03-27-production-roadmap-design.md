# KlikNiet — Production Roadmap Design Spec

**Date:** 2026-03-27
**Status:** Approved for implementation planning
**Scope:** Full phased roadmap from MVP to production

---

## 1. Context & Constraints

KlikNiet is a Belgian consumer anti-phishing app (React Native + Expo Router). The current state is a fully functional local MVP: all analysis runs on-device, data is mock/static, no backend exists.

**Core constraint:** Do not rewrite. Treat the MVP as the product baseline. The existing architecture — particularly the `src/repositories/` abstraction layer and pure analysis services — is already sound. Improve from within.

**Production target:** iOS App Store + Google Play Store submission.

**Backend plan:** Full backend (user accounts, scan history sync, real-time alerts, reporting) — introduced incrementally, not all at once.

**Phasing principle:** Each phase must produce something shippable. No phase exists only to set up the next one.

---

## 2. Architecture Invariants (must not change across phases)

- **Local-first:** All analysis must continue to work completely offline. Backend is additive, never a dependency for core functionality.
- **Repository abstraction:** `src/repositories/` is the seam between local mock data and future remote data. Each repository gets an interface; implementations swap without touching consumers.
- **Pure analysis services:** `src/services/` functions remain pure, side-effect-free, and locally executable. They are never moved server-side until Phase 4 at the earliest.
- **Token-driven design:** All styling continues to reference `src/theme/tokens.ts`. No inline color literals or ad-hoc spacing.
- **Dutch-first:** All user-facing copy remains Dutch. No i18n infrastructure until explicitly scoped.

---

## 3. Phase 1 — Release-Candidate Hardening

**Goal:** A store-submittable, crash-resistant app that inspires user trust. Works 100% offline. No backend required.

**Definition of done:** Passes iOS + Android simulator smoke tests for all three scan flows end-to-end. App Store and Play Store submissions accepted.

### 3.1 Runtime & Permission Handling

| Item | Detail |
|------|--------|
| Image picker — permission denied | Show inline message explaining why permission is needed; offer "open settings" deep link; never crash |
| Image picker — permanent denial | Detect `canAskAgain: false`; show persistent guidance to enable manually |
| Camera permission | Same flow as library; request only when user taps camera option |
| Clipboard paste failure | `pasteLinkFromClipboard()` wrapped in try/catch; silent fallback if clipboard is empty or permission denied |
| Android hardware back button | All flow screens (`link-check`, `number-check`, `screenshot-check`) handle back press; navigate to home, not crash |

### 3.2 Navigation & State Guards

| Item | Detail |
|------|--------|
| `/result` null guard | If `currentResult` is null, redirect immediately to home tab; do not render empty result UI |
| Stale state on tab refocus | When user returns to home tab after a completed scan, the app does not auto-navigate to `/result`; in-progress input (e.g., a URL typed but not yet submitted) is preserved |
| Double-submit prevention | Analyze buttons disabled during `validating` status; no duplicate dispatch |
| Screenshot analyze guard | Tapping "Analyseer" with no image and no signals selected shows validation message; does not crash |

### 3.3 Error Handling

| Item | Detail |
|------|--------|
| React error boundaries | Wrap each screen-level component; fallback UI shows a calm recovery message, not a white screen |
| Async error handling | All `analyze*Flow()` calls catch errors and dispatch `SET_*_ERROR`; error state is always displayed |
| Loading state | `validating` status shows a visible loading indicator (spinner or animated badge); current instant transition is not reliable on slower devices |

### 3.4 Copy & Trust Audit

All Dutch user-facing text reviewed against these criteria:

- **Calm, not alarmist** — risk language is measured; "high_risk" does not mean "you've been hacked"
- **Actionable** — every warning has a next step
- **Consistent terminology** — "controleer" is the primary verb; "analyseer" reserved for screenshot flow only
- **Trust-appropriate** — the app speaks with authority, not anxiety

Specific areas flagged for review: result screen headlines per risk level, all error messages, permission request explanations, emergency screen copy.

### 3.5 Privacy & Store Readiness

| Item | Detail |
|------|--------|
| Privacy policy screen | Accessible from profile tab; states clearly: no data leaves device, no accounts, no tracking |
| iOS `Info.plist` | `NSPhotoLibraryUsageDescription`, `NSCameraUsageDescription`, `NSPhotoLibraryAddUsageDescription` all present and honest |
| Android manifest | `READ_MEDIA_IMAGES`, `CAMERA` permissions declared; no over-permission |
| App icon | All required sizes for iOS and Android |
| Splash screen | Expo splash config; no layout shift on launch |
| Store listing | App name, short description, long description, screenshots (Dutch), age rating, category (Utilities) |

### 3.6 Test Matrix (Phase 1 exit criteria)

All scenarios below must pass before Phase 1 is considered complete. ✓ = required pass, — = not applicable.

| Flow | Scenario | iOS | Android |
|------|----------|-----|---------|
| Link check | Valid phishing URL → high_risk result | ✓ | ✓ |
| Link check | Official bank URL → low result | ✓ | ✓ |
| Link check | Empty input → validation error | ✓ | ✓ |
| Phone check | Belgian mobile → low result | ✓ | ✓ |
| Phone check | Invalid format → validation error | ✓ | ✓ |
| Screenshot check | All signals selected → high_risk | ✓ | ✓ |
| Screenshot check | No image → analyze blocked | ✓ | ✓ |
| Screenshot check | Image picker permission denied | ✓ | ✓ |
| Navigation | Direct `/result` with no scan → redirects home | ✓ | ✓ |
| Navigation | Android back from flow screen | — | ✓ |

### 3.7 Phase 1 Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| iOS/Android permission model differences for image picker | Medium | Explicit per-platform test; `expo-image-picker` v15+ covers both |
| App Store rejection for missing privacy descriptions | High if skipped | All `Info.plist` keys populated before first submission |
| Dutch copy quality | Medium | Flag all copy for native speaker review before submission |
| Stale navigation state causing result screen crash | Low-medium | Null guard in `result.tsx` is a one-line fix; do first |

---

## 4. Phase 2 — Thin Production Backend Spine

**Goal:** Remote content (alerts, config) and observability without disrupting local-first behaviour.

**Constraint:** No auth. No user profiles. No scan sync. These are explicitly Phase 3+.

### 4.1 Repository Interfaces

Each mock repository gains a TypeScript interface. Remote implementations satisfy the same interface. Consumers (`app/` screens, context) never import implementations directly — only the interface or a factory.

```
src/repositories/
  interfaces/
    alerts-repository.ts       ← IAlertRepository
    config-repository.ts       ← IConfigRepository
    emergency-repository.ts    ← IEmergencyRepository
  local/
    alerts.ts                  ← existing mock, satisfies interface
    config.ts                  ← existing hardcoded values, satisfies interface
    emergency.ts               ← existing mock, satisfies interface
  remote/
    alerts.ts                  ← fetches from API, falls back to local
    config.ts                  ← fetches remote config, falls back to local
```

### 4.2 Remote Alerts

- Fetch alerts from a REST endpoint on app launch (and on alerts tab focus)
- On network failure: display local mock alerts; show no error to user
- Alert schema must be backward-compatible with existing `AlertItem` type

### 4.3 Remote Config

Admin-updatable without an app release:
- Trusted domains list (currently hardcoded in `link-analysis.ts`)
- Emergency contact numbers (currently hardcoded in `emergency.ts`)
- Feature flags (reserved for future use)

Config is fetched at launch and cached locally. If fetch fails, last cached config is used. If no cache, hardcoded defaults apply.

### 4.4 Observability

| Item | Detail |
|------|--------|
| Crash reporting | Sentry (or Expo crash reporting); automatic, zero PII |
| Telemetry | Anonymous scan event counts (kind + risk level only, never input content); opt-out in settings |
| GDPR compliance | No PII collected at any point; telemetry is aggregate only; documented in privacy policy |

### 4.5 Phase 2 Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Network failure breaks previously offline-reliable flows | Low if fallback is correct | All remote calls wrap in try/catch; local data is always the fallback, never optional |
| Remote config schema drift between app versions | Medium | Version the config schema (e.g., `{ version: 1, trustedDomains: [...] }`) from day one |
| Telemetry collects more than intended | Low | Audit event payload before shipping; no free-text fields |

---

## 5. Phase 3 — User-Facing Product Value

**Goal:** KlikNiet feels like a complete product. Users return to it; they trust it; they share it.

### 5.1 Onboarding

- 3 screens maximum: (1) what KlikNiet does, (2) how the three checks work, (3) privacy statement
- Shown once on first cold launch; gated by AsyncStorage flag
- Skippable from screen 1
- Style: full-bleed, typographic, calm — consistent with "Serene Sentinel" direction

### 5.2 Scan History

- Stored in AsyncStorage as a JSON array of `ScanResult` records
- Schema includes `id` (UUID) and `syncedAt: null` — ready for cloud sync without migration
- Accessible from profile tab or home screen
- Max 50 records locally; oldest pruned on overflow
- Empty state: designed, not blank

### 5.3 Result Sharing

- Share a result as: (a) plain text summary, or (b) a rendered image card
- The card shows: risk level badge, headline, app name — no input content by default (privacy)
- Uses React Native `Share` API

### 5.4 Settings Screen

Replaces the current minimal profile tab:

| Setting | Detail |
|---------|--------|
| About | App version, build number, legal |
| Privacy | Link to privacy policy screen |
| Clear history | Deletes local scan history with confirmation |
| Telemetry opt-out | Toggle (Phase 2 telemetry) |
| Help / FAQ | Static screen covering common questions |

### 5.5 Empty & Recovery States

Every screen that can be empty gets a designed empty state (illustration or typographic — no generic placeholders). Every error state has an actionable recovery path.

### 5.6 "Scan Again" from Result

Result screen gains a secondary action: "Scan iets anders" — returns user to home tab with state cleared.

### 5.7 Phase 3 Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Scan history schema incompatible with future sync | Medium | `syncedAt` and `id` fields required from day one |
| Onboarding shown repeatedly due to AsyncStorage timing | Low | Test cold start on both platforms; gate write before read |
| Sharing produces UI that looks off-brand | Medium | Result card rendering must go through design review |

---

## 6. Phase 4 — Live Operations

**Explicitly out of scope until Phase 3 ships and real usage data informs priorities.**

Candidate work:
- Push notifications for high-severity alerts
- Admin CMS for alert content management
- External domain reputation API integration
- Phone number reputation lookup
- Cloud scan history sync (requires auth)
- User accounts and profiles
- Domain age + WHOIS analysis signals
- Operational content moderation workflows

---

## 7. Prioritized Backlog

### Phase 1 — Harden

| ID | Title | Priority |
|----|-------|----------|
| P1-01 | Guard `/result` — redirect to home if `currentResult` is null | Critical |
| P1-02 | Add React error boundaries to all screen-level components | Critical |
| P1-03 | Handle `expo-image-picker` permission denied (library + camera) | Critical |
| P1-04 | iOS `Info.plist` usage descriptions (camera, photo library) | Critical |
| P1-05 | Android manifest permissions audit | Critical |
| P1-06 | Add loading indicator for `validating` status in all flows | High |
| P1-07 | Prevent double-submit during `validating` state | High |
| P1-08 | Handle `pasteLinkFromClipboard()` failure gracefully | High |
| P1-09 | Prevent auto-navigation to result on home tab refocus after completed scan | High |
| P1-10 | Handle Android hardware back button in flow screens | High |
| P1-11 | Full Dutch copy audit — tone, consistency, trust language | High |
| P1-12 | Privacy policy screen | High |
| P1-13 | App icon, splash screen assets | High |
| P1-14 | App Store / Play Store metadata and store listing | High |
| P1-15 | iOS + Android simulator smoke tests (all 3 flows) | High |
| P1-16 | Empty state design for alerts tab | Medium |
| P1-17 | Edge case: very long URLs in link-check input overflow | Medium |
| P1-18 | Edge case: screenshot flow — analyze tapped with no image | Medium |

### Phase 2 — Backend Spine

| ID | Title | Priority |
|----|-------|----------|
| P2-01 | Define repository interfaces for alerts, config, emergency | Critical |
| P2-02 | Add Sentry crash reporting (zero PII) | High |
| P2-03 | Implement `RemoteAlertsRepository` with local fallback | High |
| P2-04 | Remote config: trusted domains + emergency contacts | High |
| P2-05 | Anonymous telemetry with opt-out | Medium |
| P2-06 | GDPR data flow documentation | Medium |

### Phase 3 — Product Value

| ID | Title | Priority |
|----|-------|----------|
| P3-01 | Onboarding flow (3-screen, shown once) | High |
| P3-02 | Local scan history (AsyncStorage, sync-ready schema) | High |
| P3-03 | Settings screen (replaces profile tab) | High |
| P3-04 | "Scan again" shortcut on result screen | Medium |
| P3-05 | Share result card | Medium |
| P3-06 | Empty states: alerts, scan history | Medium |
| P3-07 | Recovery states: graceful error screens | Medium |
| P3-08 | Help / FAQ screen | Low |

### Phase 4 — Live Operations

| ID | Title |
|----|-------|
| P4-01 | Push notification infrastructure |
| P4-02 | Admin CMS for alert content |
| P4-03 | External domain reputation API |
| P4-04 | Cloud scan history sync |
| P4-05 | User accounts and auth |
| P4-06 | Phone number reputation lookup |

---

## 8. What Ships After Phase 1

A fully functional, store-submittable anti-phishing app:

- All three scan flows working reliably on iOS and Android
- Crash-resistant with graceful error recovery
- Privacy-respecting (no data leaves device)
- Trustworthy copy and UI
- App Store and Play Store listings live

No backend required. No rework when Phase 2 lands.

---

## 9. What Stays Out of Scope Until Later

The following are explicitly deferred:

- User accounts and authentication
- Cloud scan history sync
- Push notifications
- Backend scan processing (analysis stays on-device)
- Admin tooling
- Multi-language / i18n infrastructure
- Web version
- External threat intelligence APIs
- Deep social sharing features
