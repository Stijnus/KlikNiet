# P5-02: Phone Reputation (Tellows)

## Overview

Add external phone reputation checks to the phone analysis flow using the Tellows community scam database. The Tellows API returns a danger score (1–10) and call type classification (e.g. "Scam call") for any phone number. The API is queried via a Supabase Edge Function that holds the API key as a server-side secret.

## Architecture

```
User submits phone number
  → Local analysis (existing analyzePhone)
  → fetchTellows(e164number) — always called when remote enabled
  → Merge reasons → re-derive risk → result screen
```

### New files

| File | Role |
|------|------|
| `supabase/functions/tellows-lookup/index.ts` | Edge Function: proxies Tellows API |
| `src/services/phone-reputation.ts` | Client-side reason/evidence builders + fetch function |

### Modified files

| File | Change |
|------|--------|
| `src/state/app-state.tsx` | Extend `analyzePhoneFlow` with Tellows call |
| `src/services/analysis.test.ts` | New tests for reason builders + integration |

No changes needed to `app/result.tsx` — the `*-unavailable` banner pattern (added in P5-01) already handles `tellows-unavailable` reason IDs.

## Edge Function: Tellows Lookup

**`supabase/functions/tellows-lookup/index.ts`**

- Receives `{ phone: string }` via POST (E.164 format, e.g. `+3249xxxxxxx`)
- Reads `TELLOWS_API_KEY` from `Deno.env.get()`
- Calls Tellows API: `GET https://www.tellows.de/api/v1/json/{phone}?partner=test&password={apiKey}`
- 5s timeout, CORS headers, JWT verification (same pattern as all other Edge Functions)
- If number not found or no reports: returns `{ score: null, callType: null, numComments: null, error: null }`

### Response shape

```typescript
interface TellowsResponse {
  score: number | null;       // 1–10, higher = more dangerous
  callType: string | null;    // e.g. "Scam call", "Ping call", "Debt collector", "Unknown"
  numComments: number | null; // total community reports
  error: string | null;       // "tellows_unavailable" on failure
}
```

### Tellows API response parsing

The Tellows API returns a JSON object. Key fields:
- `score` — danger score 1–10
- `scoreName` — human-readable call type classification
- `numComments` — number of community reports

If the response contains `score: 0` or `numComments: 0` with no meaningful data, treat as no-data (return nulls, no error).

## Client Service: Reason & Evidence Builders

**`src/services/phone-reputation.ts`**

### Reason mapping (score drives severity, call type enriches label)

| Condition | Reason ID | Label (NL) | Severity |
|-----------|-----------|-------------|----------|
| score ≥ 8 | `tellows-dangerous` | Meerdere meldingen: [callType in NL] | `high_risk` |
| score 6–7 | `tellows-suspicious` | Verdacht nummer volgens community | `suspicious` |
| score 4–5 | `tellows-caution` | Mogelijk ongewenst nummer | `caution` |
| score < 4 | _(no reason)_ | — | — |
| error present | `tellows-unavailable` | Tellows reputatiecheck niet beschikbaar | `low` |
| score null, no error | _(no reason)_ | — | — |

### Call type → Dutch label mapping (used in high_risk detail)

| Tellows scoreName | Dutch label |
|-------------------|-------------|
| Scam call | oplichting |
| Phishing | phishing |
| Ping call | ping-oproep |
| Debt collector | incassobureau |
| Nuisance call | lastige oproepen |
| _(other/unknown)_ | ongewenste oproep |

### Evidence item

- When score available: `{ label: "Tellows", value: "Score X/10 · Y meldingen", highlighted: score >= 6 }`
- When no data (score null, no error): `{ label: "Tellows", value: "Geen meldingen", highlighted: false }`
- When error: `null` (no evidence shown)

### Fetch function

```typescript
export async function fetchTellows(phone: string): Promise<TellowsResponse>
```

- Lazy `await import("../lib/supabase")` pattern
- Returns `{ score: null, callType: null, numComments: null, error: "tellows_unavailable" }` when `EXPO_PUBLIC_USE_REMOTE !== "true"`

## Flow Integration

In `analyzePhoneFlow` inside `app-state.tsx`:

1. **Local analysis** — `analyzePhone(prepared)` (existing)
2. **Fetch Tellows** — `fetchTellows(prepared.normalized)` (always called, never throws)
3. **Build reasons + evidence** — `buildTellowsReasons(response)`, `buildTellowsEvidence(response)`
4. **Merge reasons** — `[...localResult.reasons, ...tellowsReasons]`
5. **Re-derive risk** — `deriveRiskFromReasons(mergedReasons, "caution")` (phone uses `"caution"` fallback)
6. **Merge evidence** — append Tellows evidence item if present
7. **Rebuild headline/summary/actions** — same pattern as link flow
8. **Dispatch result**

## Degradation

- If Edge Function fails or is unreachable: `tellows-unavailable` reason (severity `low`)
- `ServiceBanner` appears automatically (already handles `*-unavailable` pattern from P5-01)
- If `EXPO_PUBLIC_USE_REMOTE !== "true"`: fetch returns immediately with error, local-only analysis proceeds

## Testing

New tests in `analysis.test.ts`:

### Reason builder tests
- score ≥ 8 → `tellows-dangerous` (high_risk)
- score 6 → `tellows-suspicious` (suspicious)
- score 5 → `tellows-caution` (caution)
- score 3 → empty array (below threshold)
- error → `tellows-unavailable` (low)
- score null, no error → empty array
- score 8 with callType "Scam call" → label includes Dutch equivalent "oplichting"

### Evidence builder tests
- score 8, numComments 42 → `"Score 8/10 · 42 meldingen"`, highlighted true
- score 3, numComments 2 → `"Score 3/10 · 2 meldingen"`, highlighted false
- score null, no error → `"Geen meldingen"`, highlighted false
- error → null

### Integration test
- Tellows high_risk merged with local caution yields high_risk overall

## API Key

Stored as Supabase Edge Function secret: `TELLOWS_API_KEY`

Free tier: ~1,000 lookups/month. Sufficient for MVP usage.
