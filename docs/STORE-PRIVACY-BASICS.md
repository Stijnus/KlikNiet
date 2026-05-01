# Store And Privacy Basics

## Privacy Policy

- Host the privacy policy before beta submission.
- Use the hosted URL in App Store Connect and Google Play Console.
- Disclose local storage for onboarding state, scan history, language, theme, and cached config.
- Disclose optional remote calls for URL reputation, phone reputation, email-header parsing, anonymous reports, crash metadata, and app configuration.

## App Store Privacy Labels

- No accounts or identity in closed beta.
- Do not collect raw URLs, phone numbers, messages, screenshots, or email headers for analytics.
- Crash reporting must scrub URLs, phone numbers, email addresses, and free-text input before upload.
- If remote reporting is enabled, disclose user-provided content transmission and retention.

## Google Play Data Safety

- Camera permission: QR scanning and screenshot/photo capture initiated by the user.
- Photo/media permission: user-selected screenshot analysis only.
- Network access: live alerts, optional reputation enrichment, remote config, and optional crash reporting.
- Data deletion: local history can be cleared in the app; remote report deletion process must be documented before public production.

## Sentry Setup

Install and configure before enabling `EXPO_PUBLIC_SENTRY_DSN` in beta builds:

```bash
npm install @sentry/react-native
```

Then create separate Sentry projects or environments for staging and production.
