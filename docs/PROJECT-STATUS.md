# KlikNiet - Project Status & Release Readiness Report

> **Date**: 2026-04-05
> **Version**: 1.0.0 (pre-release)
> **Platform**: React Native + Expo SDK 54 + Expo Router 6

---

## Executive Summary

KlikNiet is a Belgian consumer anti-phishing app that lets users check suspicious links, phone numbers, messages, QR codes, screenshots, and email headers. The app is **significantly further along than a typical MVP** -- it has a polished design system, 6 complete scan flows, real backend integrations via Supabase Edge Functions, 4-language localization, and local scan history.

### Overall Completion: ~65-70% toward Beta

| Area | Status | Completion |
|------|--------|------------|
| Core Scan Flows | Fully functional | 90% |
| UI / Design System | Polished, consistent | 85% |
| Backend Integration | Scaffolded + 5 edge functions | 60% |
| Localization (i18n) | 4 languages, ~335 keys each | 85% |
| Testing | Minimal (2 test files) | 15% |
| Build / Deploy | No EAS config | 10% |
| Auth / User Accounts | Not started | 0% |
| Analytics / Crash Reporting | Not started | 0% |
| App Store Readiness | Partial (icons exist, no store listing) | 20% |
| Accessibility | Basic (18 labels across 5 files) | 15% |

---

## 1. What's Built (Completed Features)

### 1.1 Scan Flows (6 complete flows)

All 6 scan types follow the same architecture: `input -> prepare -> validate -> analyze -> result screen`.

| Flow | Screen | Analysis | Backend Enhancement |
|------|--------|----------|-------------------|
| **Link Check** | `app/link-check.tsx` | URL structure, brand impersonation, shorteners, suspicious TLDs, IP hosts | Domain age (RDAP), Google Safe Browsing, VirusTotal (conditional) |
| **Phone Check** | `app/number-check.tsx` | Belgian format detection, premium numbers, country risk, pattern analysis | Tellows reputation lookup |
| **Screenshot Check** | `app/screenshot-check.tsx` | User-guided checklist (7 signals: urgency, credentials, payment, branding, language, sender, short links) | None (client-side only) |
| **Message Check** | `app/message-check.tsx` | Keyword detection (urgency, credentials, payment, brand, too-good-to-be-true), embedded link analysis | None yet |
| **QR Code Check** | `app/qr-check.tsx` | Content type detection (URL, WiFi, vCard, text), delegates URL analysis to link engine | None yet |
| **Email Header Check** | `app/email-header-check.tsx` | SPF/DKIM/DMARC validation, reply-to mismatch, relay country analysis, bulk mailer detection | Supabase edge function for header parsing |

**Key strengths:**
- Link analysis is the most mature -- it combines local heuristics with 3 external API lookups (domain age, Safe Browsing, VirusTotal)
- Phone analysis enriches local checks with Tellows community reputation data
- Message analysis auto-extracts and cross-checks embedded URLs
- QR analysis reuses the full link analysis engine for URL-type codes
- All analysis results include structured `reasons[]`, `evidence[]`, and `recommendedActions[]`

### 1.2 Navigation & Screens

**Tab Navigator** (4 tabs):
| Tab | Screen | Purpose |
|-----|--------|---------|
| Home | `app/(tabs)/index.tsx` | Main scan entry point with action tiles for all 6 check types |
| Alerts | `app/(tabs)/alerts.tsx` | Belgian phishing alerts feed |
| Emergency | `app/(tabs)/nood.tsx` | Emergency contacts & immediate action guidance |
| Profile | `app/(tabs)/profiel.tsx` | User profile & settings |

**Additional Screens:**
| Screen | Purpose |
|--------|---------|
| `app/result.tsx` | Shared result screen for all scan flows |
| `app/onboarding.tsx` | First-launch onboarding experience |
| `app/history.tsx` | Scan history viewer |
| `app/faq.tsx` | Frequently asked questions |
| `app/privacy.tsx` | Privacy policy |
| `app/+not-found.tsx` | 404 fallback screen |

### 1.3 Design System ("Serene Sentinel")

Well-defined and consistently applied:

- **Design tokens** in `src/theme/tokens.ts` -- colors, spacing, radii, typography, shadows
- **Typography**: Public Sans (editorial headings) + Inter (functional UI)
- **13 reusable components**: Button, TopBar, Screen, InputField, ActionTile, AlertCard, Cell, FlowHeader, RiskBadge, ValidatingSkeleton, ServiceBanner, ResultShareCard, ErrorBoundary
- **UI primitives**: Layout, Surface, Typography in `src/components/ui/`
- **Tonal layering** (no borders -- surfaces separated by background color shifts)
- **Risk-appropriate color coding**: Red reserved for `high_risk` only

### 1.4 State Management

`AppStateContext` (Context + useReducer) with **6 flow slices**:
- Each slice has: `status` | `input` | `error` | `result`
- 28+ action types covering all flows
- Status machine: `idle -> input -> ready -> validating -> result | error`
- Clipboard paste support for links
- Image picker integration (library + camera) for screenshots

### 1.5 Backend (Supabase)

**5 Edge Functions deployed:**
| Function | API Source | Purpose |
|----------|-----------|---------|
| `domain-age` | RDAP/WHOIS | Check domain registration age |
| `safe-browsing` | Google Safe Browsing v4 | Phishing/malware threat matching |
| `virus-total` | VirusTotal API | Multi-vendor URL scanning |
| `tellows-lookup` | Tellows API | Phone number reputation |
| `email-header` | Custom parsing | SPF/DKIM/DMARC analysis |

**Repository pattern** with local/remote factory:
- `EXPO_PUBLIC_USE_REMOTE=true` toggles between mock local data and live Supabase
- Interfaces: `IAlertRepository`, `IConfigRepository`
- Remote implementations for alerts, config, and reports
- `submitReport()` -- fire-and-forget phishing report submission to Supabase

### 1.6 Localization

- **4 languages**: Dutch (primary, ~361 keys), French, English, German (~336 keys each)
- Auto-detection via `expo-localization`
- Custom i18n system with `t()` function, `{{variable}}` interpolation
- Reactive `useLocale()` hook for component re-renders on language change

### 1.7 Data Persistence

- **Scan history**: AsyncStorage, max 50 records, FIFO eviction
- **Onboarding state**: AsyncStorage flag with subscription/listener pattern
- **App config**: Loaded from local or remote repository

### 1.8 Assets

- `icon.png` -- App icon
- `splash.png` -- Splash screen
- `adaptive-icon-foreground.png` -- Android adaptive icon foreground
- `adaptive-icon-monochrome.png` -- Android monochrome icon
- 3 Google Fonts loaded: Inter, Public Sans, Newsreader

### 1.9 Error Handling

- `ErrorBoundary` component wrapping the app (with reset functionality)
- All analysis flows wrapped in try/catch with user-friendly Dutch error messages
- Backend calls fail silently (graceful degradation -- app works fully offline)
- Permission denial handling for camera/photo library with permanent-denial detection

---

## 2. What's Missing (Required for Beta)

### 2.1 CRITICAL -- Build & Distribution

| Item | Status | Effort |
|------|--------|--------|
| **EAS Build configuration** (`eas.json`) | Missing | Small |
| **EAS Submit profiles** | Missing | Small |
| **App signing** (Android keystore, iOS provisioning) | Not configured | Medium |
| **Over-the-air update config** (expo-updates) | Not configured | Small |
| **CI/CD pipeline** | None | Medium |

**Why it matters**: You literally cannot ship the app without this. This is the #1 blocker.

### 2.2 CRITICAL -- Testing

| Item | Status | Effort |
|------|--------|--------|
| **Unit tests** | 2 files only (`analysis.test.ts`, `i18n.test.ts`) | Large |
| **Component tests** | None | Large |
| **Integration tests** | None | Large |
| **E2E tests** (Detox/Maestro) | None | Large |
| **Test runner** | `tsx --test` (Node test runner, no Jest) | Small to switch |

Current test coverage:
- `analysis.test.ts`: 8 tests covering link, phone, screenshot basics + time formatting
- `i18n.test.ts`: 5 tests for translation loading, interpolation, locale switching
- **No tests** for: message analysis, QR analysis, email header analysis, state management, components, navigation, backend integration

**Why it matters**: Without tests, you can't confidently ship updates. Beta testers will find bugs that automated tests should catch first.

### 2.3 CRITICAL -- App Store Requirements

| Item | Status | Effort |
|------|--------|--------|
| **Privacy Policy** (live URL) | Screen exists, needs hosted URL | Small |
| **App Store listing** (screenshots, descriptions) | Not started | Medium |
| **Google Play Store listing** | Not started | Medium |
| **App review compliance** | Not assessed | Medium |
| **Age rating** | Not set | Small |
| **Data safety/privacy labels** | Not prepared | Medium |

### 2.4 HIGH PRIORITY -- Security & Privacy

| Item | Status | Effort |
|------|--------|--------|
| **API key security** | Supabase keys in env vars (good), but no RLS assessment | Medium |
| **Certificate pinning** | Not implemented | Medium |
| **Data at rest encryption** | AsyncStorage is unencrypted | Medium |
| **Input sanitization audit** | Not done | Small |
| **GDPR compliance** | Privacy screen exists, no consent flow | Medium |
| **Rate limiting** (edge functions) | Not visible | Small |

### 2.5 MEDIUM PRIORITY -- Production Infrastructure

| Item | Status | Effort |
|------|--------|--------|
| **Crash reporting** (Sentry) | ErrorBoundary has `// Phase 2: Sentry integration` comment | Medium |
| **Analytics** | None | Medium |
| **Push notifications** | Not started | Large |
| **Deep linking** | URL scheme `klikniet://` registered, no handler logic | Medium |
| **Performance monitoring** | None | Medium |
| **Remote config / feature flags** | Config repo pattern exists, needs backend | Medium |

### 2.6 MEDIUM PRIORITY -- Accessibility

| Item | Status | Effort |
|------|--------|--------|
| **Accessibility labels** | 18 occurrences across 5 components | Large |
| **Screen reader testing** | Not done | Medium |
| **Dynamic font scaling** | Not verified | Small |
| **Color contrast audit** | Not done | Small |
| **Reduced motion support** | Not implemented | Small |

---

## 3. Recommended Features for a Great App

These features would differentiate KlikNiet from a basic URL checker and make it genuinely valuable:

### 3.1 Share Extension (HIGH VALUE)

Allow users to share suspicious links/messages directly from other apps (WhatsApp, SMS, email) into KlikNiet for instant analysis. This removes the friction of copy-pasting.

- **iOS**: Share Extension
- **Android**: Intent filter
- **Effort**: Large
- **Impact**: Transforms the app from "go find the app" to "check it right here"

### 3.2 Real-Time Alert Push Notifications

Push alerts when new Belgian phishing campaigns are detected (e.g., "New Belfius phishing wave detected today").

- **Backend**: Supabase + expo-notifications
- **Effort**: Large
- **Impact**: Keeps users engaged and protected proactively

### 3.3 Community Reporting & Crowdsourced Database

Let users report phishing attempts, building a Belgian-specific threat database:
- `submitReport()` already exists in `repositories/remote/reports.ts`
- Add: report confirmation UI, community stats, "X people also reported this"
- **Effort**: Medium (backend + UI)
- **Impact**: Network effect -- app gets smarter with more users

### 3.4 QR Code Camera Scanner

Currently QR check requires manual URL input. Add live camera scanning:
- `expo-camera` is already a dependency
- Parse QR code content and feed into existing `analyzeQr()` pipeline
- **Effort**: Medium
- **Impact**: Much better UX for the QR check flow

### 3.5 Safe Browsing Browser / Link Preview

Before users open a suspicious link, show a safe preview:
- Render a screenshot of the destination page
- Show SSL certificate info
- Display redirect chain
- **Effort**: Large
- **Impact**: Lets users see what's behind a link without risk

### 3.6 Educational Content & Phishing Quiz

Teach users to spot phishing on their own:
- Interactive quiz with real examples
- "Spot the fake" challenges
- Tips after each scan result
- **Effort**: Medium
- **Impact**: Long-term user empowerment + engagement

### 3.7 Offline Threat Database

Cache known phishing domains/numbers locally for offline scanning:
- Periodic sync of threat lists
- Bloom filter for efficient local lookup
- **Effort**: Medium
- **Impact**: App works fully offline with decent accuracy

### 3.8 Widget Support

iOS/Android home screen widgets showing:
- Quick-scan shortcut
- Latest alert summary
- Scan counter
- **Effort**: Medium
- **Impact**: Always-visible security presence

---

## 4. Suggested Beta Roadmap

### Phase 1: Beta-Ready (2-3 weeks)

1. **Set up EAS Build** -- create `eas.json` with development, preview, and production profiles
2. **Add critical tests** -- at minimum: all 6 analysis services, state reducer, i18n edge cases
3. **Integrate Sentry** -- crash reporting is non-negotiable for beta
4. **Accessibility pass** -- add labels to all interactive elements
5. **Privacy/GDPR** -- consent flow, hosted privacy policy URL
6. **Internal TestFlight / Google Play Internal Testing** build

### Phase 2: Closed Beta (2-3 weeks)

7. **QR camera scanner** -- replace manual input with live scanning
8. **Push notifications** -- alert system for new phishing campaigns
9. **Share extension** -- accept shared content from other apps
10. **Analytics** -- understand user behavior and drop-off points
11. **Performance profiling** -- identify and fix slow screens
12. **Bug fixing** from beta tester feedback

### Phase 3: Open Beta / Production (2-4 weeks)

13. **Community reporting UI** -- let users submit phishing reports
14. **App Store listings** -- screenshots, descriptions, keywords (NL/FR/EN/DE)
15. **Rate limiting & abuse prevention** on edge functions
16. **Certificate pinning** for API calls
17. **Full E2E test suite**
18. **App Store submission**

---

## 5. Technical Debt & Housekeeping

| Item | File | Notes |
|------|------|-------|
| Hardcoded Dutch strings in error messages | `app-state.tsx` lines 669-670, 745, 793, 802-803, 858, 879, 899, 937 | Should use `t()` like the rest of the app |
| No linter | `package.json` | ESLint not configured -- only TypeScript strict mode |
| Test runner is minimal | `tsx --test` | Consider Jest or Vitest for component testing |
| `useMemo` dependency array is large | `app-state.tsx` line 942 | Could benefit from splitting into smaller contexts |
| Newsreader font loaded but unused | `package.json` | Verify if still needed or remove |
| No EAS configuration | Root | Blocks all builds |
| Supabase migrations directory exists but content unknown | `supabase/` | Verify schema is up to date |

---

## 6. Dependency Health

| Package | Version | Notes |
|---------|---------|-------|
| React | 19.1.0 | Latest |
| React Native | 0.81.5 | Latest |
| Expo | SDK 54 | Latest |
| Expo Router | 6.0 | Latest |
| TypeScript | 5.9.2 | Latest |
| Supabase JS | 2.100.1 | Latest |

**All core dependencies are current.** No outdated or deprecated packages detected. The project is on a solid technical foundation.

---

## 7. File & Code Statistics

| Metric | Count |
|--------|-------|
| Screen files | 14 |
| Component files | 16 (13 + 3 UI primitives) |
| Service files | 9 |
| Repository files | 11 |
| Domain/type files | 3 |
| Test files | 2 |
| Supabase Edge Functions | 5 |
| Translation files | 4 (NL, FR, EN, DE) |
| Translation keys | ~335+ per language |
| Total source files (app + src) | ~65+ |

---

## Conclusion

KlikNiet has a **strong foundation** with well-architected code, a polished design system, comprehensive analysis logic, and real backend integrations. The main gaps are in **testing, build infrastructure, and production hardening** -- not in features or architecture.

The fastest path to beta is: **EAS setup + Sentry + basic tests + accessibility pass + TestFlight/Internal Testing build**. This could be achieved in 2-3 focused weeks.

The app's biggest competitive advantage is its **multi-vector approach** (6 scan types vs. competitors that only check URLs) and its **Belgian-specific intelligence** (Belgian bank brand detection, Dutch/French keywords, Belgian phone number format awareness, Tellows integration).
