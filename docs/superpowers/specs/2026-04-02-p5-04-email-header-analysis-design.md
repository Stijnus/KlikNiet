# P5-04: Email Header Analysis

## Overview

Add email header analysis as a new standalone scan flow. Users paste raw email headers; a Supabase Edge Function parses them and returns structured authentication results (SPF, DKIM, DMARC), sender mismatch signals, suspicious relay countries, and X-Mailer anomalies. The client service maps these to Dutch reason cards and evidence items on the shared result screen.

## Architecture

```
User pastes raw email headers (app/email-header-check.tsx)
  → prepareEmailHeaderInput(raw) — validation only
  → analyzeEmailHeaderFlow in app-state.tsx
  → fetchEmailHeaderAnalysis(raw) → Supabase Edge Function parses all headers
  → buildEmailHeaderReasons(response) + buildEmailHeaderEvidence(response)
  → deriveRiskFromReasons → result screen (shared)
```

### New files

| File | Role |
|------|------|
| `app/email-header-check.tsx` | Input screen: paste area + submit button |
| `supabase/functions/email-header/index.ts` | Edge Function: parses all header signals |
| `src/services/email-header-analysis.ts` | Input prep + reason/evidence builders + fetch function |

### Modified files

| File | Change |
|------|--------|
| `src/domain/scan.ts` | Add `"email-header"` to `ScanKind`, add `EmailHeaderScanInput` |
| `src/state/app-state.tsx` | New `emailHeader` flow slice + `analyzeEmailHeaderFlow` |
| `app/(tabs)/index.tsx` | Add email header check entry point |
| `src/services/analysis.test.ts` | New tests for reason builders + integration |

No changes to `app/result.tsx` — the `*-unavailable` banner and icon pattern (from P5-01) already handles `email-header-unavailable`.

## Domain Type

Add to `src/domain/scan.ts`:

```typescript
// Extend ScanKind:
export type ScanKind = "link" | "phone" | "screenshot" | "message" | "qr" | "email-header";

// New input type:
export interface EmailHeaderScanInput {
  raw: string;
  validationError: string | null;
}
```

## Edge Function

**`supabase/functions/email-header/index.ts`**

- Receives `{ headers: string }` via POST
- Parses raw header block server-side using regex
- Calls `ip-api.com/batch` for geo-lookup of up to 3 IPs from `Received:` chain (free, no key needed)
- 8s timeout (geo-lookup can be slow), CORS headers, JWT verification
- Returns:

```typescript
interface EmailHeaderAnalysis {
  spf: "pass" | "fail" | "softfail" | "neutral" | "none" | null;
  dkim: "pass" | "fail" | "none" | null;
  dmarc: "pass" | "fail" | "none" | null;
  fromDomain: string | null;         // domain from From: header
  replyToDomain: string | null;      // domain from Reply-To: header
  returnPathDomain: string | null;   // domain from Return-Path: header
  receivedCountries: string[];       // country codes from Received: IPs
  xMailer: string | null;            // raw X-Mailer value if present
  error: string | null;
}
```

### Parsing details

- **SPF/DKIM/DMARC**: regex on `Authentication-Results:` header, e.g. `spf=pass`, `dkim=fail`, `dmarc=none`
- **From domain**: extracted from `From:` header value, e.g. `From: Belfius <noreply@belfius-info.com>` → `belfius-info.com`
- **Reply-To domain**: extracted from `Reply-To:` header
- **Return-Path domain**: extracted from `Return-Path:` header
- **Received IPs**: extract up to 3 IPv4 addresses from the last 3 `Received:` lines, batch geo-lookup via `http://ip-api.com/batch?fields=countryCode`
- **X-Mailer**: raw value of `X-Mailer:` header if present

If `Authentication-Results:` is absent (some mail clients strip it), all three auth fields return `null` (not an error).

## Client Service: Reason & Evidence Builders

**`src/services/email-header-analysis.ts`**

### Reason mapping

| Signal | Condition | Reason ID | Label (NL) | Severity |
|--------|-----------|-----------|-------------|----------|
| DMARC | `fail` | `email-dmarc-fail` | DMARC-authenticatie mislukt | `high_risk` |
| Reply-To mismatch | `replyToDomain` present AND ≠ `fromDomain` | `email-replyto-mismatch` | Antwoordadres wijkt af van afzender | `high_risk` |
| SPF | `fail` | `email-spf-fail` | SPF-authenticatie mislukt | `suspicious` |
| DKIM | `fail` | `email-dkim-fail` | DKIM-handtekening ongeldig | `suspicious` |
| Return-Path mismatch | `returnPathDomain` present AND ≠ `fromDomain` | `email-returnpath-mismatch` | Terugkeeradres wijkt af van afzender | `suspicious` |
| SPF | `softfail` | `email-spf-fail` | SPF-authenticatie niet geslaagd | `caution` |
| Suspicious relay | `receivedCountries` contains high-risk code | `email-suspicious-relay` | E-mail doorgezonden via verdacht land | `caution` |
| X-Mailer anomaly | known bulk mailer detected | `email-bulk-mailer` | Bulkverzendtool herkend | `caution` |
| Error | any error | `email-header-unavailable` | E-mailheaderanalyse niet beschikbaar | `low` |

### High-risk relay countries

```typescript
const HIGH_RISK_RELAY_COUNTRIES = ["RU", "CN", "NG", "PK", "KP", "BY", "IR"];
```

### Known bulk mailer signatures (X-Mailer)

```typescript
const BULK_MAILER_PATTERNS = ["phpmailer", "sendgrid", "mailchimp", "bulkmailer", "massmailer", "smtp2go"];
```

### Evidence items (always shown when check ran)

- `{ label: "SPF", value: "pass" | "fail" | "softfail" | "Onbekend", highlighted: spf !== "pass" && spf !== null }`
- `{ label: "DKIM", value: "pass" | "fail" | "Onbekend", highlighted: dkim === "fail" }`
- `{ label: "DMARC", value: "pass" | "fail" | "Onbekend", highlighted: dmarc === "fail" }`
- `{ label: "Afzender", value: fromDomain | "Onbekend" }`
- `{ label: "Reply-To", value: replyToDomain | "–" }`

### Input prep

```typescript
export function prepareEmailHeaderInput(raw: string): EmailHeaderScanInput
```

- Returns `validationError` if raw is empty or < 20 chars
- Returns `validationError` if no recognizable header patterns found (no `:` lines)

### Fetch function

```typescript
export async function fetchEmailHeaderAnalysis(raw: string): Promise<EmailHeaderAnalysis>
```

- Lazy `await import("../lib/supabase")` pattern
- Returns error response when `EXPO_PUBLIC_USE_REMOTE !== "true"`

## New Scan Flow

### `app/email-header-check.tsx`

Mirrors `app/link-check.tsx` in structure:
- Multiline `TextInput` (tall, monospace-style) for pasting headers
- Instruction text: "Plak hier de volledige e-mailheaders. Je vindt deze in de 'toon origineel' of 'headerinformatie' van je e-mailclient."
- "Controleer" button dispatches `analyzeEmailHeaderFlow`
- Uses existing `useAppState()` hook

### `app/(tabs)/index.tsx`

Add email header check as a new option in the home tab check menu, alongside link, phone, message, QR.

### New flow slice in `app-state.tsx`

```typescript
type EmailHeaderFlowState = {
  status: ScanStatus;
  input: EmailHeaderScanInput;
  error: string | null;
  result: ScanResult | null;
};
```

Actions: `SET_EMAIL_HEADER_RAW`, `SET_EMAIL_HEADER_ERROR`, `SET_EMAIL_HEADER_VALIDATING`, `SET_EMAIL_HEADER_RESULT`

`analyzeEmailHeaderFlow`:
1. `prepareEmailHeaderInput(raw)` — validate
2. `fetchEmailHeaderAnalysis(raw)` — Edge Function call
3. `buildEmailHeaderReasons(response)` + `buildEmailHeaderEvidence(response)`
4. `deriveRiskFromReasons(reasons, "low")`
5. Build `ScanResult` with kind `"email-header"`
6. Dispatch `SET_EMAIL_HEADER_RESULT`

## Degradation

- Edge Function fails → `email-header-unavailable` reason (severity `low`)
- `ServiceBanner` shown automatically (`.endsWith("-unavailable")` pattern)
- `EXPO_PUBLIC_USE_REMOTE !== "true"` → fetch returns error immediately, graceful fallback

## Testing

New tests in `src/services/analysis.test.ts`:

### Reason builder tests
- DMARC fail → `email-dmarc-fail` (high_risk)
- SPF fail → `email-spf-fail` (suspicious)
- SPF softfail → `email-spf-fail` (caution) — label different from hard fail
- DKIM fail → `email-dkim-fail` (suspicious)
- Reply-To domain ≠ From domain → `email-replyto-mismatch` (high_risk)
- Reply-To domain = From domain → no reason
- Suspicious relay country (RU) → `email-suspicious-relay` (caution)
- Safe relay country (BE) → no reason
- All pass, no mismatches → empty reasons array
- Error → `email-header-unavailable` (low)

### Integration test
- DMARC fail merged with empty local → high_risk overall
