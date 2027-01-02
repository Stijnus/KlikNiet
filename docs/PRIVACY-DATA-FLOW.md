# KlikNiet — Privacy and Data Flow

## Local storage

AsyncStorage stores the local profile, preferences (including device-local diagnostics consent, off by default, and notification choices), onboarding state, the last alert-notification check time and up to 50 scan results. Results can contain URL/phone evidence and message previews. This is not encrypted application storage. Users can clear history in the app.

## Network use

When remote scans are enabled, direct links, links extracted from messages and QR URLs use the same pipeline: Supabase proxies domain lookup to RDAP and URL reputation to Google Safe Browsing, with VirusTotal lookup when Google is unavailable or when a locally suspicious URL has no Google match. VirusTotal URL identifiers are base64 encodings, not anonymizing hashes. Phone checks send the number to Tellows via Supabase. Email checks send raw headers to the `email-header` Supabase Edge Function, which parses authentication results and extracts public (non-private/non-local) sender relay IPs without making outbound geolocation calls itself. When `enableIpReputation` is enabled and provider secrets are configured, the earliest public email relay IP (and raw public IP URLs) may be checked via the dedicated `ip-reputation` Supabase Edge Function against configured IP reputation providers (proxycheck.io, Scamalytics, AbuseIPDB, GreyNoise Community, and IP2Location.io fallback). Forward-to-Scan (`email-inbound`) applies the same enrichment in memory and discards raw headers and raw IP addresses without storing them in `forwarded_scans`. Message text itself is analyzed locally. Screenshot checks use on-device OCR (when available) or manual checklists.

Reporting is an explicit user action. It sends the check input and result to the reports table in Supabase. The UI discloses this before submission and confirms success only after the server accepts it. A screenshot report contains a local image URI, not uploaded image bytes.

Live alerts use country-specific public feeds or the Supabase proxy. Disabling remote scan enrichment does not disable alert requests.

Push notifications are opt-in and off by default. When enabled on iOS or Android, the app asks for OS notification permission, obtains an Expo push token, and sends it with the chosen notification preferences (regions, topics, importance, organization/keyword match terms, locale, and platform) to the `subscribe-alerts` Edge Function. Supabase stores these fields in `push_tokens` with a service-role-only policy. The token and preferences are used only to deliver matching alert notifications through Expo's push service; they are not linked to an account or scan history. Disabling notifications sends an unsubscribe request that deletes the token row. If the push backend is not configured or permission is unavailable, the app can still present local notifications for new matching alerts while it is open, after updating the local check time. Alert notification content is generated from public feed items and strips clickable URLs from the notification body.

Sentry starts only after the device-local diagnostics consent is enabled in Settings and EXPO_PUBLIC_SENTRY_DSN is configured. Missing or unreadable consent defaults to off. Consent is independent of remote configuration and is restored on app launch. Turning it off disables JavaScript collection and closes both JavaScript and native SDKs; this does not delete previously sent data or retract requests already in flight. It collects technical diagnostics, performance telemetry and sampled masked session recordings. Text and images in recordings are masked. Crash-event text is scrubbed for URLs, phone numbers and email addresses; this is not a guarantee that every possible personal datum is removed.

## Inactive infrastructure

The usage-analytics client and Edge Function exist but have no callers in app flows. No installation ID or analytics opt-out preference is created by normal app flows. Push registration is an explicit opt-in; the `subscribe-alerts` function, its `push_tokens` migration, and the push-dispatch hook in `sync-alerts` were deployed on 2 January 2027. Device delivery still depends on a native build with notification permission and valid Expo push credentials; otherwise the app falls back to local notifications while it is open. These must not be advertised as active features or silently enabled without revisiting disclosures and preferences.

## Release verification

Verify actual deployment settings, retention policies and device behavior before completing store privacy forms. Source code alone does not establish what a deployed backend retains.
