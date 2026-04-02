# P5-05: Domain Age / WHOIS Lookup — Design Spec

**Date:** 2026-04-02
**Status:** Approved
**Scope:** Add domain registration age as a signal to link analysis, via Supabase Edge Function + RDAP protocol.

---

## 1. Overview

Add a "domain age" signal to link analysis. A Supabase Edge Function queries the free RDAP protocol for domain registration date. Recently registered domains receive a severity-appropriate `ScanReason`. When the Edge Function is unreachable, a degraded-analysis banner informs the user while local heuristics still run.

## 2. Architecture

### 2.1 Flow

```
User submits link
  → analyzeLink() runs local heuristics (existing, synchronous, instant)
  → in parallel: call Supabase Edge Function with hostname
  → Edge Function queries RDAP → returns { registeredDays, registrationDate, error }
  → buildDomainAgeReasons() produces ScanReason[] from the response
  → Merge domain-age reasons into result.reasons
  → Re-derive risk from combined reasons via deriveRiskFromReasons()
  → Dispatch final result with merged reasons + updated risk
  → Result screen shows degraded-analysis banner if service-unavailable reason present
```

### 2.2 Key Decisions

- **RDAP over paid WHOIS APIs** — free, no API key, returns structured JSON
- **`analyzeLink` stays synchronous and pure.** The async domain-age check happens in `analyzeLinkFlow` in `app-state.tsx`, which is already async
- **No new `RiskLevel` value.** Service-unavailable uses `severity: "low"` with `id: "service-unavailable"` — the UI styles it distinctly based on the id
- **Reusable degraded-analysis banner** — `ServiceBanner` component works for all future intelligence features

## 3. Supabase Edge Function

### 3.1 Endpoint

`POST /functions/v1/domain-age`

**Request:**
```json
{ "hostname": "suspicious-site.xyz" }
```

**Response:**
```json
{
  "registeredDays": 12,
  "registrationDate": "2026-03-21T00:00:00Z",
  "error": null
}
```

**Error response:**
```json
{
  "registeredDays": null,
  "registrationDate": null,
  "error": "rdap_unavailable"
}
```

Error values: `"rdap_unavailable"` | `"domain_not_found"` | `"parse_error"`

### 3.2 Edge Function Logic (`supabase/functions/domain-age/index.ts`)

1. Receive `POST { hostname }`
2. Extract registrable domain (strip subdomains): `www.login.kbc.be` → `kbc.be`
   - TLD-aware split handling `.co.uk`, `.com.au`, etc.
   - Lightweight approach: known multi-part TLD list, not full public suffix list
3. Query `https://rdap.org/domain/{domain}`
4. Parse `events[]` array for the event with `eventAction: "registration"` → extract `eventDate`
5. Calculate `registeredDays = floor((now - registrationDate) / 86400000)`
6. Return response JSON
7. **Timeout:** 5 seconds — if RDAP is slow, return `{ error: "rdap_unavailable" }`
8. **CORS headers** for the Expo app origin

### 3.3 Domain Extraction

```
www.login.kbc.be → kbc.be
sub.domain.example.co.uk → example.co.uk
192.168.1.1 → (skip — return error for IP addresses)
```

Known multi-part TLDs: `.co.uk`, `.com.au`, `.co.za`, `.com.br`, `.co.in`, `.org.uk`, `.net.au`, `.co.jp`

## 4. Client-Side Service

### 4.1 `src/services/domain-age.ts`

```typescript
interface DomainAgeResponse {
  registeredDays: number | null;
  registrationDate: string | null;
  error: string | null;
}

async function fetchDomainAge(hostname: string): Promise<DomainAgeResponse>
// Calls Edge Function, returns response. On network failure returns { error: "rdap_unavailable" }

function buildDomainAgeReasons(response: DomainAgeResponse): ScanReason[]
// Pure function. Returns 0-2 reasons based on response.
```

### 4.2 Domain Age → Severity Mapping

| Registered | Severity | Reason ID | Label (Dutch) |
|-----------|----------|-----------|---------------|
| < 7 days | `high_risk` | `domain-age-critical` | "Zeer recent geregistreerd domein" |
| 7–30 days | `suspicious` | `domain-age-warning` | "Recent geregistreerd domein" |
| 30–90 days | `caution` | `domain-age-notice` | "Relatief nieuw domein" |
| > 90 days | — | — | No reason added |
| Lookup failed | `low` | `service-unavailable` | "Externe controle niet beschikbaar" |

Detail text for each:
- `domain-age-critical`: "Dit domein is minder dan een week oud. Nieuwe domeinen worden vaak aangemaakt voor phishingcampagnes."
- `domain-age-warning`: "Dit domein is minder dan een maand oud. Dat is ongebruikelijk voor een betrouwbare organisatie."
- `domain-age-notice`: "Dit domein is minder dan drie maanden oud. Controleer extra of de organisatie echt is."
- `service-unavailable`: "De externe domeininformatie kon niet worden opgehaald. De analyse is gebaseerd op lokale controles."

### 4.3 Evidence Row

When domain age is available, add to `result.evidence`:
```typescript
{ label: "Domeinleeftijd", value: "12 dagen", highlighted: registeredDays < 30 }
```

## 5. State Integration

### 5.1 Modified `analyzeLinkFlow` in `app-state.tsx`

Current flow:
```
1. prepareLinkInput (sync)
2. analyzeLink(prepared, config) → ScanResult (sync)
3. dispatch SET_LINK_RESULT
```

New flow:
```
1. prepareLinkInput (sync)
2. analyzeLink(prepared, config) → ScanResult (sync, local heuristics)
3. dispatch SET_LINK_VALIDATING
4. fetchDomainAge(prepared.hostname) (async)
5. buildDomainAgeReasons(response) → ScanReason[]
6. Merge: result.reasons = [...localResult.reasons, ...domainAgeReasons]
7. Re-derive: result.risk = deriveRiskFromReasons(mergedReasons, "low")
8. Update result.evidence with domain age row if available
9. Recalculate headline + summary based on new risk
10. dispatch SET_LINK_RESULT with merged result
```

The `validating` skeleton shows while the Edge Function is called. If it times out (5s), the result still appears with the service-unavailable notice.

### 5.2 Only for link flow

Domain age lookup only applies to `analyzeLinkFlow`. Phone, screenshot, message, and QR flows are unchanged.

## 6. UI Changes

### 6.1 `src/components/ServiceBanner.tsx`

New reusable component:
- `Surface` with `tone="muted"`, `variant="panel"`
- Icon: `information-circle-outline` (Ionicons)
- Text: "Sommige externe controles zijn momenteel niet beschikbaar. De analyse is gebaseerd op lokale controles."
- Props: none (static content for now — can be parameterized later when more services are added)

### 6.2 `app/result.tsx` Changes

- Import `ServiceBanner`
- Show `<ServiceBanner />` at the top of the content (above the risk hero card) when `result.reasons.some(r => r.id === "service-unavailable")`
- In the "Waarom we dit denken" section, the `service-unavailable` reason uses `information-circle-outline` icon with `colors.textSoft` color instead of `alert-circle`

### 6.3 Result screen reason icon logic

Current: all reasons use `alert-circle` icon. Change to:
- `id === "service-unavailable"` → `information-circle-outline` + `colors.textSoft`
- `severity === "high_risk"` → `alert-circle` + `colors.danger`
- Default → `alert-circle` + `colors.primary`

## 7. Testing

### 7.1 Unit Tests (in `src/services/analysis.test.ts`)

6 new tests:
1. `buildDomainAgeReasons` with 5-day domain → returns reason with `severity: "high_risk"`, `id: "domain-age-critical"`
2. `buildDomainAgeReasons` with 15-day domain → returns reason with `severity: "suspicious"`, `id: "domain-age-warning"`
3. `buildDomainAgeReasons` with 60-day domain → returns reason with `severity: "caution"`, `id: "domain-age-notice"`
4. `buildDomainAgeReasons` with 200-day domain → returns empty array
5. `buildDomainAgeReasons` with `error: "rdap_unavailable"` → returns `service-unavailable` reason with `severity: "low"`
6. Merged reasons: local `suspicious` link + domain-age `high_risk` → `deriveRiskFromReasons` returns `high_risk`

### 7.2 Edge Function

Tested manually via `curl` against the deployed function. No automated tests (Deno runtime, separate from the app test suite).

### 7.3 Integration

Manual: submit a known-new domain, verify domain age appears in evidence and reasons on the result screen.

## 8. File Map

| File | Action | Role |
|------|--------|------|
| `supabase/functions/domain-age/index.ts` | Create | Edge Function: RDAP lookup |
| `src/services/domain-age.ts` | Create | Client: fetch + pure reason builder |
| `src/components/ServiceBanner.tsx` | Create | Reusable degraded-analysis banner |
| `src/state/app-state.tsx` | Modify | `analyzeLinkFlow` — async domain-age merge |
| `src/services/analysis-helpers.ts` | Modify | Export `buildHeadline` + `buildSummary` helpers (extracted from analyzeLink for reuse) |
| `app/result.tsx` | Modify | Show banner + domain-age evidence + reason icon logic |
| `src/services/analysis.test.ts` | Modify | 6 new tests |

## 9. Deployment Note

The Edge Function must be deployed to Supabase before `EXPO_PUBLIC_USE_REMOTE=true` activates the domain-age lookup. When `USE_REMOTE=false`, `fetchDomainAge` should skip the call and return `{ error: "rdap_unavailable" }` — the app still works with local heuristics only.
