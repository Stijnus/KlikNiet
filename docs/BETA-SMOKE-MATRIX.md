# Closed Beta Smoke Matrix

Run this before TestFlight / Google Play Internal Testing.

## Devices

- iPhone physical device, fresh install
- Android physical device, fresh install
- Upgrade install over the previous internal build on at least one platform

## Required Scenarios

- Launch with no network, then with network restored
- Alerts tab loading, live feed, local fallback, empty state, and retry state
- Link check offline with a trusted HTTPS Belgian domain
- Link check offline with malformed, overlong, IP-host, punycode, shortener, `@`-sign, suspicious TLD, and long-query URLs
- Link check with remote providers disabled by config flags
- Link check with remote providers unavailable or failing
- Result screen: share text, share image, report action, emergency actions, check another item
- History: save result, open result, clear history
- Onboarding first-run flow
- Camera denied and photo library denied flows
- Locale and theme switching from settings

## Pass Criteria

- No crash or blank screen
- No raw user input appears in crash reports or logs
- Every failed remote service degrades to local analysis
- Low-risk copy remains cautious and never promises safety
