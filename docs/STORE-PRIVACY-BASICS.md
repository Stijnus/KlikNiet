# Store And Privacy Basics

## Privacy Policy

- Host the privacy policy before beta submission.
- Use the hosted URL in App Store Connect and Google Play Console.
- Disclose local storage for onboarding state, scan history, language, theme, cached config, notification preferences, and the local alert-notification check time.
- Disclose optional remote calls for URL reputation, IP reputation (public email relay IPs and raw-IP URLs when `enableIpReputation` is enabled), phone reputation, email-header parsing, anonymous reports, crash metadata, and app configuration.
- Disclose optional push notifications: OS notification permission, an Expo push token, chosen notification preferences (regions, topics, importance and organization/keyword terms), locale, and platform stored in Supabase and used to send matching alert notifications. The token row is deleted when the user turns notifications off.
- Disclose anonymous analytics events if enabled. Analytics must not include raw URLs, phone numbers, messages, screenshots, or email headers.

## App Store Privacy Labels

- No accounts or identity in closed beta.
- Do not collect raw URLs, phone numbers, messages, screenshots, or email headers for analytics.
- Analytics events are routed through a Supabase Edge Function and should contain only anonymous install ID, app version, event name, scan kind, risk level, provider, and short error code.
- Crash reporting must scrub URLs, phone numbers, email addresses, and free-text input before upload.
- If remote reporting is enabled, disclose user-provided content transmission and retention.

## Google Play Data Safety

- Camera permission: QR scanning and screenshot/photo capture initiated by the user.
- Photo/media permission: user-selected screenshot analysis only.
- Notification permission: opt-in phishing/news alerts and test notifications.
- Network access: live alerts, optional reputation enrichment, remote config, and optional crash reporting.
- Analytics network access: optional anonymous usage events via Supabase Edge Function.
- Data deletion: local history can be cleared in the app; remote report deletion process must be documented before public production.

## Sentry Setup

Sentry is installed in the app. Configure `EXPO_PUBLIC_SENTRY_DSN` in beta builds, enable Technical diagnostics in Settings, and verify the in-app Sentry smoke test. Diagnostics default to off; the DSN alone never grants consent:

```bash
npm run typecheck
npm run lint
```

Then create separate Sentry projects or environments for staging and production.
