# P5-02: Phone Reputation (Tellows) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Tellows community scam-database lookups to the phone analysis flow via a Supabase Edge Function.

**Architecture:** One new Edge Function proxies the Tellows API with a server-side secret. A new client service builds reasons/evidence from the response. `analyzePhoneFlow` in `app-state.tsx` calls Tellows after local analysis and merges the results. The existing `*-unavailable` banner pattern in `result.tsx` covers the degraded state automatically.

**Tech Stack:** Supabase Edge Functions (Deno), Tellows API v1, TypeScript, Node test runner (`npx tsx --test`)

**Spec:** `docs/superpowers/specs/2026-04-02-p5-02-phone-reputation-design.md`

---

### Task 1: Create phone-reputation service with reason + evidence builders and tests

**Files:**
- Create: `src/services/phone-reputation.ts`
- Modify: `src/services/analysis.test.ts`

- [ ] **Step 1: Write failing tests**

Add to the bottom of `src/services/analysis.test.ts`:

```typescript
import {
  buildTellowsReasons,
  buildTellowsEvidence,
} from "../services/phone-reputation";

// --- Tellows reason builder ---

test("buildTellowsReasons returns high_risk for score >= 8", () => {
  const reasons = buildTellowsReasons({ score: 8, callType: "Unknown", numComments: 10, error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "tellows-dangerous");
  assert.equal(reasons[0].severity, "high_risk");
});

test("buildTellowsReasons returns suspicious for score 6", () => {
  const reasons = buildTellowsReasons({ score: 6, callType: "Nuisance call", numComments: 5, error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "tellows-suspicious");
  assert.equal(reasons[0].severity, "suspicious");
});

test("buildTellowsReasons returns caution for score 5", () => {
  const reasons = buildTellowsReasons({ score: 5, callType: "Debt collector", numComments: 3, error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "tellows-caution");
  assert.equal(reasons[0].severity, "caution");
});

test("buildTellowsReasons returns empty array for score < 4", () => {
  const reasons = buildTellowsReasons({ score: 3, callType: "Unknown", numComments: 1, error: null });
  assert.equal(reasons.length, 0);
});

test("buildTellowsReasons returns empty array for score null with no error", () => {
  const reasons = buildTellowsReasons({ score: null, callType: null, numComments: null, error: null });
  assert.equal(reasons.length, 0);
});

test("buildTellowsReasons returns tellows-unavailable on error", () => {
  const reasons = buildTellowsReasons({ score: null, callType: null, numComments: null, error: "tellows_unavailable" });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "tellows-unavailable");
  assert.equal(reasons[0].severity, "low");
});

test("buildTellowsReasons includes Dutch call type in label for scam", () => {
  const reasons = buildTellowsReasons({ score: 9, callType: "Scam call", numComments: 20, error: null });
  assert.equal(reasons.length, 1);
  assert.ok(reasons[0].label.includes("oplichting"));
});

test("buildTellowsReasons includes Dutch call type for phishing", () => {
  const reasons = buildTellowsReasons({ score: 8, callType: "Phishing", numComments: 15, error: null });
  assert.ok(reasons[0].label.includes("phishing"));
});

// --- Tellows evidence builder ---

test("buildTellowsEvidence shows score and comment count when data present", () => {
  const evidence = buildTellowsEvidence({ score: 8, callType: "Scam call", numComments: 42, error: null });
  assert.ok(evidence);
  assert.equal(evidence.label, "Tellows");
  assert.equal(evidence.value, "Score 8/10 · 42 meldingen");
  assert.equal(evidence.highlighted, true);
});

test("buildTellowsEvidence not highlighted for score < 6", () => {
  const evidence = buildTellowsEvidence({ score: 3, callType: "Unknown", numComments: 2, error: null });
  assert.ok(evidence);
  assert.equal(evidence.value, "Score 3/10 · 2 meldingen");
  assert.equal(evidence.highlighted, false);
});

test("buildTellowsEvidence shows Geen meldingen when no data", () => {
  const evidence = buildTellowsEvidence({ score: null, callType: null, numComments: null, error: null });
  assert.ok(evidence);
  assert.equal(evidence.value, "Geen meldingen");
  assert.equal(evidence.highlighted, false);
});

test("buildTellowsEvidence returns null on error", () => {
  const evidence = buildTellowsEvidence({ score: null, callType: null, numComments: null, error: "tellows_unavailable" });
  assert.equal(evidence, null);
});

// --- Integration: merged risk ---

test("Tellows high_risk merged with local caution yields high_risk overall", () => {
  const localReasons: import("../domain/scan").ScanReason[] = [
    { id: "neutral-phone", label: "Beperkte technische signalen", detail: "test", severity: "caution" },
  ];
  const tellowsReasons = buildTellowsReasons({ score: 9, callType: "Scam call", numComments: 25, error: null });
  const merged = [...localReasons, ...tellowsReasons];
  const risk = deriveRiskFromReasons(merged, "caution");
  assert.equal(risk, "high_risk");
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: FAIL — `phone-reputation` module not found

- [ ] **Step 3: Create phone-reputation service**

Create `src/services/phone-reputation.ts`:

```typescript
import type { ScanReason, EvidenceItem } from "../domain/scan";

export interface TellowsResponse {
  score: number | null;
  callType: string | null;
  numComments: number | null;
  error: string | null;
}

const CALL_TYPE_NL: Record<string, string> = {
  "Scam call": "oplichting",
  "Phishing": "phishing",
  "Ping call": "ping-oproep",
  "Debt collector": "incassobureau",
  "Nuisance call": "lastige oproepen",
};

function callTypeInDutch(callType: string | null): string {
  if (!callType) return "ongewenste oproep";
  return CALL_TYPE_NL[callType] ?? "ongewenste oproep";
}

export function buildTellowsReasons(response: TellowsResponse): ScanReason[] {
  if (response.error) {
    return [
      {
        id: "tellows-unavailable",
        label: "Tellows reputatiecheck niet beschikbaar",
        detail:
          "De reputatiecontrole via Tellows kon niet worden uitgevoerd. De analyse is gebaseerd op lokale controles.",
        severity: "low",
      },
    ];
  }

  if (response.score === null) {
    return [];
  }

  if (response.score >= 8) {
    const typeNl = callTypeInDutch(response.callType);
    return [
      {
        id: "tellows-dangerous",
        label: `Meerdere meldingen: ${typeNl}`,
        detail: `Dit nummer heeft een gevaarlijkheidsscore van ${response.score}/10 op Tellows${response.numComments ? ` met ${response.numComments} meldingen` : ""}. Het wordt door de community als gevaarlijk beschouwd.`,
        severity: "high_risk",
      },
    ];
  }

  if (response.score >= 6) {
    return [
      {
        id: "tellows-suspicious",
        label: "Verdacht nummer volgens community",
        detail: `Dit nummer heeft een score van ${response.score}/10 op Tellows. Meerdere gebruikers hebben het als ongewenst gemeld.`,
        severity: "suspicious",
      },
    ];
  }

  if (response.score >= 4) {
    return [
      {
        id: "tellows-caution",
        label: "Mogelijk ongewenst nummer",
        detail: `Dit nummer heeft een score van ${response.score}/10 op Tellows. Enkele gebruikers hebben het als ongewenst aangemerkt.`,
        severity: "caution",
      },
    ];
  }

  return [];
}

export function buildTellowsEvidence(response: TellowsResponse): EvidenceItem | null {
  if (response.error) {
    return null;
  }

  if (response.score === null) {
    return {
      label: "Tellows",
      value: "Geen meldingen",
      highlighted: false,
    };
  }

  return {
    label: "Tellows",
    value: `Score ${response.score}/10 · ${response.numComments ?? 0} meldingen`,
    highlighted: response.score >= 6,
  };
}

export async function fetchTellows(phone: string): Promise<TellowsResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { score: null, callType: null, numComments: null, error: "tellows_unavailable" };
  }

  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("tellows-lookup", {
      body: { phone },
    });

    if (error) {
      return { score: null, callType: null, numComments: null, error: "tellows_unavailable" };
    }

    return data as TellowsResponse;
  } catch {
    return { score: null, callType: null, numComments: null, error: "tellows_unavailable" };
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All pass (previously 59 + 13 new = 72)

- [ ] **Step 5: Commit**

```bash
git add src/services/phone-reputation.ts src/services/analysis.test.ts
git commit -m "feat: add phone-reputation service with Tellows reason and evidence builders"
```

---

### Task 2: Create Tellows Edge Function

**Files:**
- Create: `supabase/functions/tellows-lookup/index.ts`

- [ ] **Step 1: Create the Edge Function**

Create `supabase/functions/tellows-lookup/index.ts`:

```typescript
Deno.serve(async (req) => {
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

  const noData = { score: null, callType: null, numComments: null, error: null };
  const unavailable = { score: null, callType: null, numComments: null, error: "tellows_unavailable" };

  try {
    const { phone } = await req.json();

    if (!phone || typeof phone !== "string") {
      return new Response(JSON.stringify(unavailable), { headers: corsHeaders });
    }

    const apiKey = Deno.env.get("TELLOWS_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify(unavailable), { headers: corsHeaders });
    }

    // Strip leading + for Tellows API (it expects digits only or local format)
    const phoneClean = phone.replace(/^\+/, "");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    let response: Response;
    try {
      response = await fetch(
        `https://www.tellows.de/api/v1/json/${phoneClean}?partner=test&password=${apiKey}`,
        {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        },
      );
    } catch {
      clearTimeout(timeout);
      return new Response(JSON.stringify(unavailable), { headers: corsHeaders });
    }
    clearTimeout(timeout);

    if (!response.ok) {
      // 404 = number not found = no data
      if (response.status === 404) {
        return new Response(JSON.stringify(noData), { headers: corsHeaders });
      }
      return new Response(JSON.stringify(unavailable), { headers: corsHeaders });
    }

    const data = await response.json();

    // Tellows returns { tellows: { score, scoreName, numComments, ... } }
    const tellows = data?.tellows;
    if (!tellows) {
      return new Response(JSON.stringify(noData), { headers: corsHeaders });
    }

    const score = typeof tellows.score === "number" ? tellows.score : null;
    const callType = typeof tellows.scoreName === "string" ? tellows.scoreName : null;
    const numComments = typeof tellows.numComments === "number" ? tellows.numComments : null;

    // score 0 with no comments = no meaningful data
    if (score === 0 && (!numComments || numComments === 0)) {
      return new Response(JSON.stringify(noData), { headers: corsHeaders });
    }

    return new Response(
      JSON.stringify({ score, callType, numComments, error: null }),
      { headers: corsHeaders },
    );
  } catch {
    return new Response(JSON.stringify(unavailable), { headers: corsHeaders });
  }
});
```

- [ ] **Step 2: Run typecheck to verify app still compiles**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No output (no errors in app code)

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/tellows-lookup/index.ts
git commit -m "feat: add Tellows lookup Supabase Edge Function"
```

---

### Task 3: Integrate Tellows into analyzePhoneFlow

**Files:**
- Modify: `src/state/app-state.tsx`

- [ ] **Step 1: Add import at the top of app-state.tsx**

Find the line (around line 32):
```typescript
import { fetchDomainAge, buildDomainAgeReasons, buildDomainAgeEvidence } from "../services/domain-age";
```

Add after it:
```typescript
import { fetchTellows, buildTellowsReasons, buildTellowsEvidence } from "../services/phone-reputation";
```

- [ ] **Step 2: Replace analyzePhoneFlow body**

Find the `analyzePhoneFlow` function (around line 679). Replace the entire body with:

```typescript
      analyzePhoneFlow: async () => {
        const prepared = preparePhoneInput(state.phone.input.raw);
        if (prepared.validationError) {
          dispatch({ type: "SET_PHONE_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_PHONE_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const localResult = analyzePhone(prepared);

          // Fetch Tellows reputation — never blocks or throws
          const tellowsResponse = await fetchTellows(prepared.normalized);
          const tellowsReasons = buildTellowsReasons(tellowsResponse);
          const tellowsEvidence = buildTellowsEvidence(tellowsResponse);

          // Merge reasons and re-derive risk
          const mergedReasons = [...localResult.reasons, ...tellowsReasons];
          const mergedRisk = deriveRiskFromReasons(mergedReasons, "caution");
          const mergedEvidence = tellowsEvidence
            ? [...localResult.evidence, tellowsEvidence]
            : localResult.evidence;

          const phoneResult: ScanResult = {
            ...localResult,
            reasons: mergedReasons,
            risk: mergedRisk,
            evidence: mergedEvidence,
            recommendedActions: buildRecommendedActions(mergedRisk, "oproep of chat"),
            headline:
              mergedRisk === "high_risk"
                ? "Dit nummer vraagt directe voorzichtigheid."
                : mergedRisk === "suspicious"
                  ? "Dit nummer verdient extra verificatie."
                  : mergedRisk === "caution"
                    ? "Controleer eerst wie je probeert te bereiken."
                    : "Het nummerformaat oogt normaal.",
            summary:
              mergedRisk === "low"
                ? "Het formaat oogt Belgisch of vertrouwd, maar geef nooit codes of betaalgegevens via telefoon."
                : "De combinatie van formaat en context kan worden misbruikt voor phishing, bankfraude of spoofing.",
          };

          dispatch({ type: "SET_PHONE_RESULT", result: phoneResult });
          void addScanResult(phoneResult);
          return true;
        } catch {
          dispatch({ type: "SET_PHONE_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
          return false;
        }
      },
```

- [ ] **Step 3: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No output (no errors)

- [ ] **Step 4: Run tests**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All 72 pass

- [ ] **Step 5: Commit**

```bash
git add src/state/app-state.tsx
git commit -m "feat: integrate Tellows reputation check into phone analysis flow"
```

---

### Task 4: Deploy Edge Function and set secret

**Files:** None (operational task)

- [ ] **Step 1: Deploy Tellows Edge Function**

Use `mcp__supabase__deploy_edge_function` with:
- name: `tellows-lookup`
- entrypoint_path: `index.ts`
- verify_jwt: `true`
- files: contents of `supabase/functions/tellows-lookup/index.ts`

- [ ] **Step 2: Remind user to set API key secret**

The user needs to set this secret in the Supabase dashboard (Settings → Edge Functions → Secrets):
- `TELLOWS_API_KEY` — from Tellows partner account

Without the secret set, the function returns `tellows_unavailable` gracefully — the app still works with local-only analysis.

---

### Task 5: Final verification + finish branch

- [ ] **Step 1: Run full typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No output

- [ ] **Step 2: Run full test suite**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All 72 tests pass

- [ ] **Step 3: Use finishing-a-development-branch skill**

Invoke the `superpowers:finishing-a-development-branch` skill to merge or create PR.
