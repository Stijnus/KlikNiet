# P5-05: Domain Age / WHOIS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add domain registration age as a risk signal to link analysis via a Supabase Edge Function that queries RDAP.

**Architecture:** Supabase Edge Function receives a hostname, queries RDAP for registration date, returns age in days. Client-side `domain-age.ts` service calls the function and builds `ScanReason[]` from the response. `analyzeLinkFlow` in `app-state.tsx` merges domain-age reasons into the local heuristic result before dispatching. A reusable `ServiceBanner` component shows when external checks failed.

**Tech Stack:** Supabase Edge Functions (Deno), RDAP protocol (`rdap.org`), TypeScript strict mode, React Native.

---

## File Map

### New files
| File | Role |
|------|------|
| `supabase/functions/domain-age/index.ts` | Edge Function: RDAP lookup, returns domain age |
| `src/services/domain-age.ts` | Client: fetch domain age + pure reason builder |
| `src/components/ServiceBanner.tsx` | Reusable degraded-analysis banner |

### Modified files
| File | Change |
|------|--------|
| `src/state/app-state.tsx` | `analyzeLinkFlow` — async domain-age merge after local analysis |
| `app/result.tsx` | Show `ServiceBanner` + distinct icon for `service-unavailable` reason |
| `src/services/analysis.test.ts` | 6 new tests for `buildDomainAgeReasons` |

---

## Task 1: Create `src/services/domain-age.ts` — pure reason builder

**Files:**
- Create: `src/services/domain-age.ts`
- Modify: `src/services/analysis.test.ts`

- [ ] **Step 1: Write failing tests**

Add at the bottom of `src/services/analysis.test.ts`:

```typescript
import { buildDomainAgeReasons } from "../services/domain-age";

test("buildDomainAgeReasons flags domain registered < 7 days as high_risk", () => {
  const reasons = buildDomainAgeReasons({ registeredDays: 5, registrationDate: "2026-03-28T00:00:00Z", error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "domain-age-critical");
  assert.equal(reasons[0].severity, "high_risk");
});

test("buildDomainAgeReasons flags domain registered 7-30 days as suspicious", () => {
  const reasons = buildDomainAgeReasons({ registeredDays: 15, registrationDate: "2026-03-18T00:00:00Z", error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "domain-age-warning");
  assert.equal(reasons[0].severity, "suspicious");
});

test("buildDomainAgeReasons flags domain registered 30-90 days as caution", () => {
  const reasons = buildDomainAgeReasons({ registeredDays: 60, registrationDate: "2026-02-01T00:00:00Z", error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "domain-age-notice");
  assert.equal(reasons[0].severity, "caution");
});

test("buildDomainAgeReasons returns empty for domain > 90 days", () => {
  const reasons = buildDomainAgeReasons({ registeredDays: 200, registrationDate: "2025-09-15T00:00:00Z", error: null });
  assert.equal(reasons.length, 0);
});

test("buildDomainAgeReasons returns service-unavailable on error", () => {
  const reasons = buildDomainAgeReasons({ registeredDays: null, registrationDate: null, error: "rdap_unavailable" });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "service-unavailable");
  assert.equal(reasons[0].severity, "low");
});

test("domain-age high_risk merged with local suspicious yields high_risk overall", () => {
  const localReasons: import("../domain/scan").ScanReason[] = [
    { id: "shortener", label: "Verkorte link", detail: "test", severity: "suspicious" },
  ];
  const domainAgeReasons = buildDomainAgeReasons({ registeredDays: 3, registrationDate: "2026-03-30T00:00:00Z", error: null });
  const merged = [...localReasons, ...domainAgeReasons];
  const risk = deriveRiskFromReasons(merged, "low");
  assert.equal(risk, "high_risk");
});
```

Note: `deriveRiskFromReasons` is already imported in this test file from `./analysis-helpers`.

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: FAIL — `Cannot find module '../services/domain-age'`

- [ ] **Step 3: Create `src/services/domain-age.ts`**

```typescript
import type { ScanReason, EvidenceItem } from "../domain/scan";
import { supabase } from "../lib/supabase";

export interface DomainAgeResponse {
  registeredDays: number | null;
  registrationDate: string | null;
  error: string | null;
}

export function buildDomainAgeReasons(response: DomainAgeResponse): ScanReason[] {
  if (response.error) {
    return [
      {
        id: "service-unavailable",
        label: "Externe controle niet beschikbaar",
        detail:
          "De externe domeininformatie kon niet worden opgehaald. De analyse is gebaseerd op lokale controles.",
        severity: "low",
      },
    ];
  }

  if (response.registeredDays === null) {
    return [];
  }

  if (response.registeredDays < 7) {
    return [
      {
        id: "domain-age-critical",
        label: "Zeer recent geregistreerd domein",
        detail:
          "Dit domein is minder dan een week oud. Nieuwe domeinen worden vaak aangemaakt voor phishingcampagnes.",
        severity: "high_risk",
      },
    ];
  }

  if (response.registeredDays < 30) {
    return [
      {
        id: "domain-age-warning",
        label: "Recent geregistreerd domein",
        detail:
          "Dit domein is minder dan een maand oud. Dat is ongebruikelijk voor een betrouwbare organisatie.",
        severity: "suspicious",
      },
    ];
  }

  if (response.registeredDays < 90) {
    return [
      {
        id: "domain-age-notice",
        label: "Relatief nieuw domein",
        detail:
          "Dit domein is minder dan drie maanden oud. Controleer extra of de organisatie echt is.",
        severity: "caution",
      },
    ];
  }

  return [];
}

export function buildDomainAgeEvidence(response: DomainAgeResponse): EvidenceItem | null {
  if (response.registeredDays === null) {
    return null;
  }

  const value =
    response.registeredDays === 0
      ? "Vandaag"
      : response.registeredDays === 1
        ? "1 dag"
        : `${response.registeredDays} dagen`;

  return {
    label: "Domeinleeftijd",
    value,
    highlighted: response.registeredDays < 30,
  };
}

export async function fetchDomainAge(hostname: string): Promise<DomainAgeResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { registeredDays: null, registrationDate: null, error: "rdap_unavailable" };
  }

  try {
    const { data, error } = await supabase.functions.invoke("domain-age", {
      body: { hostname },
    });

    if (error) {
      return { registeredDays: null, registrationDate: null, error: "rdap_unavailable" };
    }

    return data as DomainAgeResponse;
  } catch {
    return { registeredDays: null, registrationDate: null, error: "rdap_unavailable" };
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: 41 tests pass (35 existing + 6 new).

- [ ] **Step 5: Run typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 6: Commit**

```bash
git add src/services/domain-age.ts src/services/analysis.test.ts
git commit -m "feat: add domain-age reason builder and fetch service"
```

---

## Task 2: Create Supabase Edge Function

**Files:**
- Create: `supabase/functions/domain-age/index.ts`

This is a Deno Edge Function. It runs on Supabase, NOT in the React Native app. It uses Deno APIs (not Node.js).

- [ ] **Step 1: Create `supabase/functions/domain-age/index.ts`**

```typescript
const MULTI_PART_TLDS = [
  "co.uk", "org.uk", "net.uk", "ac.uk",
  "com.au", "net.au", "org.au",
  "co.za", "co.in", "co.jp", "co.kr", "co.nz",
  "com.br", "com.mx", "com.ar", "com.co",
  "com.tr", "com.sg", "com.hk", "com.my",
];

function extractRegistrableDomain(hostname: string): string | null {
  const host = hostname.toLowerCase().replace(/\.$/, "");

  // Skip IP addresses
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return null;
  }

  const parts = host.split(".");
  if (parts.length < 2) {
    return null;
  }

  // Check multi-part TLDs
  for (const tld of MULTI_PART_TLDS) {
    if (host.endsWith(`.${tld}`)) {
      const tldParts = tld.split(".").length;
      const domainParts = parts.slice(-(tldParts + 1));
      return domainParts.join(".");
    }
  }

  // Default: last two parts
  return parts.slice(-2).join(".");
}

Deno.serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey",
      },
    });
  }

  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Content-Type": "application/json",
  };

  try {
    const { hostname } = await req.json();

    if (!hostname || typeof hostname !== "string") {
      return new Response(
        JSON.stringify({ registeredDays: null, registrationDate: null, error: "invalid_hostname" }),
        { headers: corsHeaders },
      );
    }

    const domain = extractRegistrableDomain(hostname);

    if (!domain) {
      return new Response(
        JSON.stringify({ registeredDays: null, registrationDate: null, error: "domain_not_found" }),
        { headers: corsHeaders },
      );
    }

    // Query RDAP with 5s timeout
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    let rdapResponse: Response;
    try {
      rdapResponse = await fetch(`https://rdap.org/domain/${domain}`, {
        signal: controller.signal,
        headers: { Accept: "application/rdap+json" },
      });
    } catch {
      clearTimeout(timeout);
      return new Response(
        JSON.stringify({ registeredDays: null, registrationDate: null, error: "rdap_unavailable" }),
        { headers: corsHeaders },
      );
    }
    clearTimeout(timeout);

    if (!rdapResponse.ok) {
      return new Response(
        JSON.stringify({ registeredDays: null, registrationDate: null, error: "domain_not_found" }),
        { headers: corsHeaders },
      );
    }

    const rdapData = await rdapResponse.json();

    // Find registration event
    const events = rdapData.events as Array<{ eventAction: string; eventDate: string }> | undefined;
    const registrationEvent = events?.find((e) => e.eventAction === "registration");

    if (!registrationEvent?.eventDate) {
      return new Response(
        JSON.stringify({ registeredDays: null, registrationDate: null, error: "parse_error" }),
        { headers: corsHeaders },
      );
    }

    const registrationDate = new Date(registrationEvent.eventDate);
    const now = new Date();
    const registeredDays = Math.floor((now.getTime() - registrationDate.getTime()) / 86_400_000);

    return new Response(
      JSON.stringify({
        registeredDays,
        registrationDate: registrationDate.toISOString(),
        error: null,
      }),
      { headers: corsHeaders },
    );
  } catch {
    return new Response(
      JSON.stringify({ registeredDays: null, registrationDate: null, error: "rdap_unavailable" }),
      { headers: corsHeaders },
    );
  }
});
```

- [ ] **Step 2: Run typecheck on the main app (Edge Function is Deno, not part of app typecheck)**

```bash
npx tsc --noEmit
```

Expected: 0 errors (this file is outside `tsconfig.json` scope).

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/domain-age/index.ts
git commit -m "feat: add domain-age Supabase Edge Function with RDAP lookup"
```

---

## Task 3: Create `src/components/ServiceBanner.tsx`

**Files:**
- Create: `src/components/ServiceBanner.tsx`

- [ ] **Step 1: Create `src/components/ServiceBanner.tsx`**

```typescript
import { Ionicons } from "@expo/vector-icons";
import { Surface } from "./ui/Surface";
import { Row } from "./ui/Layout";
import { Body } from "./ui/Typography";
import { colors } from "../theme/tokens";

export function ServiceBanner() {
  return (
    <Surface tone="muted" variant="panel" padding="md">
      <Row gap="sm" align="flex-start">
        <Ionicons name="information-circle-outline" size={20} color={colors.textSoft} />
        <Body color={colors.textSoft} style={{ flex: 1 }}>
          Sommige externe controles zijn momenteel niet beschikbaar. De analyse is gebaseerd op
          lokale controles.
        </Body>
      </Row>
    </Surface>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/ServiceBanner.tsx
git commit -m "feat: add reusable ServiceBanner for degraded analysis notice"
```

---

## Task 4: Update `analyzeLinkFlow` in `app-state.tsx`

**Files:**
- Modify: `src/state/app-state.tsx`

The current `analyzeLinkFlow` does:
1. `prepareLinkInput` (sync)
2. `analyzeLink(prepared, config)` → `ScanResult` (sync)
3. `dispatch SET_LINK_RESULT`

After the change:
1. `prepareLinkInput` (sync)
2. `analyzeLink(prepared, config)` → local `ScanResult` (sync)
3. `dispatch SET_LINK_VALIDATING`
4. `fetchDomainAge(prepared.hostname)` (async)
5. `buildDomainAgeReasons(response)` + `buildDomainAgeEvidence(response)`
6. Merge reasons, re-derive risk, rebuild headline/summary/actions
7. `dispatch SET_LINK_RESULT` with merged result

- [ ] **Step 1: Add imports to `src/state/app-state.tsx`**

Add after the existing imports at the top of the file:

```typescript
import { fetchDomainAge, buildDomainAgeReasons, buildDomainAgeEvidence } from "../services/domain-age";
import { deriveRiskFromReasons, buildRecommendedActions } from "../services/analysis-helpers";
```

- [ ] **Step 2: Replace the `analyzeLinkFlow` function body**

Find the current `analyzeLinkFlow` block (lines ~590-607) and replace it with:

```typescript
      analyzeLinkFlow: async () => {
        const prepared = prepareLinkInput(state.link.input.raw);
        if (prepared.validationError) {
          dispatch({ type: "SET_LINK_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_LINK_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const localResult = analyzeLink(prepared, config);

          // Fetch domain age asynchronously — never blocks or throws
          const domainAgeResponse = await fetchDomainAge(prepared.hostname);
          const domainAgeReasons = buildDomainAgeReasons(domainAgeResponse);
          const domainAgeEvidence = buildDomainAgeEvidence(domainAgeResponse);

          // Merge reasons and re-derive risk
          const mergedReasons = [...localResult.reasons, ...domainAgeReasons];
          const mergedRisk = deriveRiskFromReasons(mergedReasons, "low");
          const mergedEvidence = domainAgeEvidence
            ? [...localResult.evidence, domainAgeEvidence]
            : localResult.evidence;

          const linkResult: ScanResult = {
            ...localResult,
            reasons: mergedReasons,
            risk: mergedRisk,
            evidence: mergedEvidence,
            recommendedActions: buildRecommendedActions(mergedRisk, "link"),
            headline:
              mergedRisk === "high_risk"
                ? "Deze link lijkt sterk op phishing."
                : mergedRisk === "suspicious"
                  ? "Deze link verdient extra wantrouwen."
                  : mergedRisk === "caution"
                    ? "Controleer deze link zorgvuldig."
                    : "We zien weinig directe alarmsignalen in de link.",
            summary:
              mergedRisk === "low"
                ? "De URL oogt technisch rustig, maar verifieer nog steeds via een officieel kanaal."
                : "De structuur van deze URL bevat signalen die vaak samengaan met misleiding of omleiding.",
          };

          dispatch({ type: "SET_LINK_RESULT", result: linkResult });
          void addScanResult(linkResult);
          return true;
        } catch {
          dispatch({ type: "SET_LINK_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
          return false;
        }
      },
```

- [ ] **Step 3: Run typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors. The `ScanResult` type is already imported at the top of this file.

- [ ] **Step 4: Run tests**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: 41 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/state/app-state.tsx
git commit -m "feat: merge domain-age signal into link analysis flow"
```

---

## Task 5: Update `app/result.tsx` — banner and reason icon

**Files:**
- Modify: `app/result.tsx`

Two changes:
1. Show `<ServiceBanner />` when any reason has `id === "service-unavailable"`
2. Use `information-circle-outline` icon for `service-unavailable` reasons

- [ ] **Step 1: Add import**

Add after the existing component imports in `app/result.tsx`:

```typescript
import { ServiceBanner } from "../src/components/ServiceBanner";
```

- [ ] **Step 2: Add the banner to the JSX**

Find the opening `<Surface tone={requiresEmergency ...` hero card (line ~124). Add the banner ABOVE it:

```tsx
      {currentResult.reasons.some((r) => r.id === "service-unavailable") ? (
        <ServiceBanner />
      ) : null}

      <Surface tone={requiresEmergency ? "critical" : "tint"} variant="hero" gap="md">
```

- [ ] **Step 3: Update reason icon logic**

Find the reasons map block (lines ~141-150). Replace the `<Cell>` inside it:

```tsx
          {currentResult.reasons.map((reason) => (
            <Cell
              key={reason.id}
              title={reason.label}
              subtitle={reason.detail}
              icon={reason.id === "service-unavailable" ? "information-circle-outline" : "alert-circle"}
              iconColor={
                reason.id === "service-unavailable"
                  ? colors.textSoft
                  : reason.severity === "high_risk"
                    ? colors.danger
                    : colors.primary
              }
              style={{ alignItems: "flex-start" }}
            />
          ))}
```

- [ ] **Step 4: Run typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 5: Run tests**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: 41 tests pass.

- [ ] **Step 6: Commit**

```bash
git add app/result.tsx
git commit -m "feat: show ServiceBanner and info icon for service-unavailable reasons"
```

---

## Deployment Note

The Edge Function must be deployed to Supabase before the domain-age lookup will work with `EXPO_PUBLIC_USE_REMOTE=true`:

```bash
supabase functions deploy domain-age
```

When `EXPO_PUBLIC_USE_REMOTE=false` (default), `fetchDomainAge` returns `{ error: "rdap_unavailable" }` immediately — the app works with local heuristics only plus the service-unavailable banner on the result screen.

---

## Self-Review

**Spec coverage:**

| Spec requirement | Task |
|-----------------|------|
| Supabase Edge Function with RDAP lookup | Task 2 |
| Domain extraction (strip subdomains, multi-part TLD) | Task 2 |
| 5-second timeout | Task 2 |
| CORS headers | Task 2 |
| `DomainAgeResponse` type | Task 1 |
| `fetchDomainAge` client function | Task 1 |
| `buildDomainAgeReasons` pure function | Task 1 |
| Domain age → severity mapping (< 7d, 7-30d, 30-90d, > 90d) | Task 1 |
| Service-unavailable reason with `severity: "low"` | Task 1 |
| Evidence row "Domeinleeftijd" | Task 1 (`buildDomainAgeEvidence`) |
| `analyzeLinkFlow` async merge | Task 4 |
| Re-derive risk from merged reasons | Task 4 |
| Rebuild headline/summary/actions after merge | Task 4 |
| `ServiceBanner` component | Task 3 |
| Banner shown when `service-unavailable` reason present | Task 5 |
| Distinct icon for `service-unavailable` reason | Task 5 |
| 6 unit tests | Task 1 |
| Skip fetch when `USE_REMOTE=false` | Task 1 (`fetchDomainAge`) |

**Type consistency:** `DomainAgeResponse` defined in Task 1, used in Tasks 1 and 4. `buildDomainAgeReasons` and `buildDomainAgeEvidence` defined in Task 1, imported in Task 4. `ServiceBanner` defined in Task 3, imported in Task 5. All names consistent.

**No placeholders found.**
