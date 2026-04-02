# P5-01: URL Reputation (Google Safe Browsing + VirusTotal)

## Overview

Add external URL reputation checks to the link analysis flow using Google Safe Browsing as the primary signal and VirusTotal as conditional enrichment. Both APIs are queried via Supabase Edge Functions that hold the API keys as server-side secrets.

## Architecture

```
User submits link
  → Local heuristics (existing analyzeLink)
  → [parallel] fetchDomainAge(hostname) + fetchSafeBrowsing(url)
  → IF Safe Browsing clean AND localRisk >= caution:
      fetchVirusTotal(url)
  → Merge all reasons → deriveRiskFromReasons → result screen
```

### New files

| File | Role |
|------|------|
| `supabase/functions/safe-browsing/index.ts` | Edge Function: proxies Google Safe Browsing v4 API |
| `supabase/functions/virus-total/index.ts` | Edge Function: proxies VirusTotal v3 API |
| `src/services/url-reputation.ts` | Client-side reason/evidence builders + fetch functions |

### Modified files

| File | Change |
|------|--------|
| `src/state/app-state.tsx` | Extend `analyzeLinkFlow` with reputation calls |
| `src/services/analysis.test.ts` | New tests for reason builders + cascade logic |
| `app/result.tsx` | Update ServiceBanner + icon check to match `*-unavailable` pattern |

## Edge Function: Safe Browsing

**`supabase/functions/safe-browsing/index.ts`**

- Receives `{ url: string }` via POST
- Reads `GOOGLE_SAFE_BROWSING_API_KEY` from `Deno.env.get()`
- Calls Google Safe Browsing Lookup API v4 (`/v4/threatMatches:find`)
- Checks threat types: `MALWARE`, `SOCIAL_ENGINEERING`, `UNWANTED_SOFTWARE`
- 5s timeout, CORS headers, JWT verification (same pattern as `domain-age`)

### Response shape

```typescript
interface SafeBrowsingResponse {
  threats: string[];    // e.g. ["SOCIAL_ENGINEERING"] or []
  error: string | null; // "safe_browsing_unavailable" on failure
}
```

### Request body to Google

```json
{
  "client": { "clientId": "klikniet", "clientVersion": "1.0" },
  "threatInfo": {
    "threatTypes": ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
    "platformTypes": ["ANY_PLATFORM"],
    "threatEntryTypes": ["URL"],
    "threatEntries": [{ "url": "<the-url>" }]
  }
}
```

## Edge Function: VirusTotal

**`supabase/functions/virus-total/index.ts`**

- Receives `{ url: string }` via POST
- Reads `VIRUSTOTAL_API_KEY` from `Deno.env.get()`
- Calls VirusTotal v3: `GET /api/v3/urls/{url_id}` where `url_id` is the base64url-encoded URL (no padding)
- Extracts `last_analysis_stats` from response
- 8s timeout (VirusTotal can be slower), CORS headers, JWT verification
- If URL not yet scanned (404), returns `{ maliciousCount: 0, suspiciousCount: 0, totalVendors: 0, error: null }` (no data = no signal)

### Response shape

```typescript
interface VirusTotalResponse {
  maliciousCount: number | null;
  suspiciousCount: number | null;
  totalVendors: number | null;
  error: string | null; // "virustotal_unavailable" on failure
}
```

## Client Service: Reason & Evidence Builders

**`src/services/url-reputation.ts`**

### Safe Browsing reasons

| Condition | Reason ID | Label (NL) | Severity |
|-----------|-----------|-------------|----------|
| threats includes `SOCIAL_ENGINEERING` | `safe-browsing-phishing` | Phishing gemeld door Google | `high_risk` |
| threats includes `MALWARE` | `safe-browsing-malware` | Malware gemeld door Google | `high_risk` |
| threats includes `UNWANTED_SOFTWARE` | `safe-browsing-unwanted` | Ongewenste software gemeld | `suspicious` |
| error present | `safe-browsing-unavailable` | Google Safe Browsing niet beschikbaar | `low` |
| Empty threats, no error | _(no reason)_ | — | — |

### VirusTotal reasons (weighted consensus)

| Condition | Reason ID | Label (NL) | Severity |
|-----------|-----------|-------------|----------|
| maliciousCount >= 5 | `virustotal-dangerous` | Meerdere beveiligingsdiensten melden gevaar | `high_risk` |
| maliciousCount >= 3 | `virustotal-flagged` | Enkele beveiligingsdiensten melden verdachte link | `suspicious` |
| maliciousCount 1-2 | _(ignored — likely false positive)_ | — | — |
| error present | `virustotal-unavailable` | VirusTotal niet beschikbaar | `low` |

### Evidence items

- Safe Browsing: `{ label: "Google Safe Browsing", value: "Phishing gedetecteerd" | "Geen meldingen", highlighted: threats.length > 0 }`
- VirusTotal: `{ label: "VirusTotal", value: "X/Y vendors", highlighted: maliciousCount >= 3 }`

### Fetch functions

```typescript
export async function fetchSafeBrowsing(url: string): Promise<SafeBrowsingResponse>
export async function fetchVirusTotal(url: string): Promise<VirusTotalResponse>
```

Both use lazy `await import("../lib/supabase")` and return error responses when `EXPO_PUBLIC_USE_REMOTE !== "true"`.

## Flow Integration

In `analyzeLinkFlow` inside `app-state.tsx`:

1. **Local analysis** — `analyzeLink(input, config)` (existing)
2. **Parallel remote calls** — `Promise.all([fetchDomainAge(hostname), fetchSafeBrowsing(url)])` (domain-age is existing, safe-browsing is new)
3. **Conditional VirusTotal** — only if Safe Browsing returned no threats AND local risk >= `caution`
4. **Merge reasons** — concatenate local + domain-age + safe-browsing + virustotal reasons
5. **Re-derive risk** — `deriveRiskFromReasons(allReasons)`
6. **Rebuild headline/summary/actions** — same pattern as domain-age integration
7. **Dispatch result**

## Degradation

Same pattern as P5-05:

- If Edge Function fails or is unreachable: `*-unavailable` reason (severity `low`) with service-specific ID
- `ServiceBanner` check in `result.tsx` updated to match any reason ID ending in `-unavailable` (covers `service-unavailable`, `safe-browsing-unavailable`, `virustotal-unavailable`)
- If `EXPO_PUBLIC_USE_REMOTE !== "true"`: fetch functions return immediately with error, local-only analysis proceeds
- Multiple `service-unavailable` reasons are deduplicated to a single banner (already handled by `.some()` check)

## Testing

New tests in `analysis.test.ts`:

### Safe Browsing reason builder tests
- Returns `safe-browsing-phishing` (high_risk) for SOCIAL_ENGINEERING threat
- Returns `safe-browsing-malware` (high_risk) for MALWARE threat
- Returns `safe-browsing-unwanted` (suspicious) for UNWANTED_SOFTWARE threat
- Returns empty array for no threats
- Returns `safe-browsing-unavailable` on error

### VirusTotal reason builder tests
- Returns `virustotal-dangerous` (high_risk) for maliciousCount >= 5
- Returns `virustotal-flagged` (suspicious) for maliciousCount 3-4
- Returns empty array for maliciousCount 1-2 (false positive threshold)
- Returns empty array for maliciousCount 0
- Returns `virustotal-unavailable` on error

### Integration tests
- Safe Browsing high_risk merged with local caution yields high_risk overall
- VirusTotal threshold: 2 vendors does not produce a reason, 3 does

## API Keys

Both API keys stored as Supabase Edge Function secrets (not in client .env):
- `GOOGLE_SAFE_BROWSING_API_KEY` — from Google Cloud Console
- `VIRUSTOTAL_API_KEY` — from VirusTotal free account

Rate limits:
- Google Safe Browsing: 10,000 lookups/day (free)
- VirusTotal: 4 lookups/min, 500/day (free tier)
