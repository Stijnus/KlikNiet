# KlikNiet — Privacy & Data Flow Document

## Data Stored Locally (on device only)

| Data | Storage | Retention |
|------|---------|-----------|
| Onboarding completion flag | AsyncStorage | Until app uninstall |
| Scan history (max 50 records) | AsyncStorage | FIFO, oldest pruned |
| Config cache | AsyncStorage | Overwritten on each fetch |
| Language preference | AsyncStorage | Until app uninstall |
| Analytics opt-out preference | AsyncStorage | Until app uninstall |
| Anonymous install ID (UUID) | AsyncStorage | Until app uninstall |

## Data Transmitted Remotely

| Data | Destination | Purpose |
|------|-------------|---------|
| URL (link check) | Supabase edge functions (domain-age, safe-browsing, virus-total) | Threat analysis |
| URL (link check) | RDAP.org, Google Safe Browsing, VirusTotal | Third-party threat databases |
| Phone number (phone check) | Supabase edge function (tellows-lookup), Tellows.de | Reputation lookup |
| Email headers (email check) | Supabase edge function (email-header), ip-api.com | Header analysis, geo-lookup |
| Anonymized crash reports (no URLs/phones/emails) | Sentry | Crash monitoring |
| Anonymous analytics events (scan type + risk level only) | Supabase | Usage insights |
| Phishing reports (user-submitted) | Supabase | Community threat database |
| Push token (if opted in) | Supabase | Alert notifications |
| Anonymous install ID | Supabase (analytics) | Session grouping |

## What is NEVER Collected

- URLs checked by users (scrubbed from crash reports, never in analytics)
- Phone numbers checked (scrubbed from crash reports, never in analytics)
- Message content, screenshots, email headers (never leave device except when explicitly analyzed)
- Personal identity (no accounts, no email, no name, no sign-in)
- Location data
- Device contacts

## Third-Party Services

| Service | Data Shared | Privacy Policy |
|---------|-------------|----------------|
| Google Safe Browsing | URL hash prefix | https://safebrowsing.google.com/ |
| VirusTotal | URL (hashed for lookup) | https://virustotal.com/privacy |
| Tellows | Phone number | https://tellows.de/privacy |
| RDAP.org | Domain name | Public WHOIS replacement |
| ip-api.com | IP address from email headers | https://ip-api.com/docs/legal |
| Sentry | Crash metadata (scrubbed) | https://sentry.io/privacy |
| Supabase | See "Data Transmitted" above | Self-hosted/configurable |

## User Controls

- **Analytics**: Opt-out toggle in Settings → Profiel
- **Push notifications**: Opt-in at first alert, toggle in Settings
- **Scan history**: Clear anytime from Settings → Profiel
- **Crash reporting**: On by default when `EXPO_PUBLIC_SENTRY_DSN` is set; no PII collected
