# Closed Beta Smoke Matrix

Run this before TestFlight / Google Play Internal Testing, then repeat the core country/feed checks before Google Play Closed Testing.

## Devices

- iPhone physical device, fresh install
- Android physical device, fresh install
- Upgrade install over the previous internal build on at least one platform
- At least one small-screen device or simulator viewport for clipped text checks

## Build Identity

- Confirm app version/build number shown in the store build metadata
- Confirm build uses `preview` or intended beta environment
- Confirm Sentry environment/release tags match the beta build
- Confirm no development server dependency remains in the store build

## Required Scenarios

- Launch with no network, then with network restored
- First-run onboarding country selection:
  - Belgium
  - Netherlands
  - Luxembourg
- Profile country switch reloads Home and Alerts:
  - BE -> NL
  - NL -> LU
  - LU -> BE
- Alerts tab loading, live feed, local fallback, empty state, and retry state
- Alerts official-source check:
  - Belgium: Safeonweb
  - Netherlands: Fraudehelpdesk
  - Luxembourg: GOVCERT.LU
- Offline alerts fallback per country
- Emergency/reporting guidance per country:
  - Belgium: Safeonweb / police / bank
  - Netherlands: Fraudehelpdesk / politie / bank
  - Luxembourg: BEE SECURE or GOVCERT/CIRCL / Police Grand-Ducale / bank or LuxTrust where relevant
- Link check offline with a trusted HTTPS domain for each country
- Link check offline with malformed, overlong, IP-host, punycode, shortener, `@`-sign, suspicious TLD, and long-query URLs
- Link check brand/domain behavior:
  - Belgian bank/government impersonation
  - Dutch DigiD/Belastingdienst/bank impersonation
  - Luxembourg LuxTrust/MyGuichet/CCSS impersonation
- Link check with remote providers disabled by config flags
- Link check with remote providers unavailable or failing
- Phone check local-number defaults:
  - BE local number resolves against `+32`
  - NL local number resolves against `+31`
  - LU local number resolves against `+352`
- Result screen: share text, share image, report action, emergency actions, check another item
- History: save result, open result, clear history
- Onboarding first-run flow
- Camera denied and photo library denied flows
- Locale switching:
  - Dutch
  - French
  - English
  - German
- Country labels fit without clipping in all supported locales
- Theme/appearance behavior if exposed in current settings/profile UI
- App review notes path:
  - no login required
  - no GPS permission requested
  - camera/photo access only after user action

## Pass Criteria

- No crash or blank screen
- No raw user input appears in crash reports or logs
- Every failed remote service degrades to local analysis
- Low-risk copy remains cautious and never promises safety
- Country-specific UI does not show Belgian-only wording when Netherlands or Luxembourg is selected
- Official alert titles/summaries are shown as published by the source, not machine-translated
- Store build can be installed from TestFlight or Play testing track without Expo Go

## Tester Feedback Template

Ask every tester to include:

- Platform and device model
- App build number
- Selected country
- UI language
- Scan type or screen
- What they expected
- What happened
- Whether they were offline, on mobile data, or on Wi-Fi

Do not ask testers to submit real passwords, one-time codes, full bank details, private documents, or screenshots containing sensitive information.
