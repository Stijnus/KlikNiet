# P5-01: URL Reputation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Google Safe Browsing and VirusTotal reputation checks to the link analysis flow via Supabase Edge Functions.

**Architecture:** Two new Edge Functions proxy external APIs with server-side secrets. A new client service builds reasons/evidence from their responses. The link analysis flow calls Safe Browsing in parallel with domain-age, then conditionally calls VirusTotal. Result screen banner check is widened to match all `*-unavailable` reason IDs.

**Tech Stack:** Supabase Edge Functions (Deno), Google Safe Browsing v4 API, VirusTotal v3 API, TypeScript, Node test runner

**Spec:** `docs/superpowers/specs/2026-04-02-p5-01-url-reputation-design.md`

---

### Task 1: Create url-reputation service with Safe Browsing reason builder + tests

**Files:**
- Create: `src/services/url-reputation.ts`
- Modify: `src/services/analysis.test.ts`

- [ ] **Step 1: Write the Safe Browsing reason builder tests**

Add to the bottom of `src/services/analysis.test.ts`:

```typescript
import {
  buildSafeBrowsingReasons,
  buildSafeBrowsingEvidence,
} from "../services/url-reputation";

// --- Safe Browsing reason builder ---

test("buildSafeBrowsingReasons returns phishing high_risk for SOCIAL_ENGINEERING", () => {
  const reasons = buildSafeBrowsingReasons({ threats: ["SOCIAL_ENGINEERING"], error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "safe-browsing-phishing");
  assert.equal(reasons[0].severity, "high_risk");
});

test("buildSafeBrowsingReasons returns malware high_risk for MALWARE", () => {
  const reasons = buildSafeBrowsingReasons({ threats: ["MALWARE"], error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "safe-browsing-malware");
  assert.equal(reasons[0].severity, "high_risk");
});

test("buildSafeBrowsingReasons returns suspicious for UNWANTED_SOFTWARE", () => {
  const reasons = buildSafeBrowsingReasons({ threats: ["UNWANTED_SOFTWARE"], error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "safe-browsing-unwanted");
  assert.equal(reasons[0].severity, "suspicious");
});

test("buildSafeBrowsingReasons returns empty for no threats", () => {
  const reasons = buildSafeBrowsingReasons({ threats: [], error: null });
  assert.equal(reasons.length, 0);
});

test("buildSafeBrowsingReasons returns safe-browsing-unavailable on error", () => {
  const reasons = buildSafeBrowsingReasons({ threats: [], error: "safe_browsing_unavailable" });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "safe-browsing-unavailable");
  assert.equal(reasons[0].severity, "low");
});

test("buildSafeBrowsingReasons returns multiple reasons for multiple threats", () => {
  const reasons = buildSafeBrowsingReasons({ threats: ["SOCIAL_ENGINEERING", "MALWARE"], error: null });
  assert.equal(reasons.length, 2);
  assert.ok(reasons.some((r) => r.id === "safe-browsing-phishing"));
  assert.ok(reasons.some((r) => r.id === "safe-browsing-malware"));
});

test("buildSafeBrowsingEvidence shows threat when flagged", () => {
  const evidence = buildSafeBrowsingEvidence({ threats: ["SOCIAL_ENGINEERING"], error: null });
  assert.ok(evidence);
  assert.equal(evidence.label, "Google Safe Browsing");
  assert.equal(evidence.highlighted, true);
});

test("buildSafeBrowsingEvidence shows clean when no threats", () => {
  const evidence = buildSafeBrowsingEvidence({ threats: [], error: null });
  assert.ok(evidence);
  assert.equal(evidence.value, "Geen meldingen");
  assert.equal(evidence.highlighted, false);
});

test("buildSafeBrowsingEvidence returns null on error", () => {
  const evidence = buildSafeBrowsingEvidence({ threats: [], error: "safe_browsing_unavailable" });
  assert.equal(evidence, null);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: FAIL — `url-reputation` module not found

- [ ] **Step 3: Implement Safe Browsing reason builder and evidence**

Create `src/services/url-reputation.ts`:

```typescript
import type { ScanReason, EvidenceItem } from "../domain/scan";

// --- Safe Browsing ---

export interface SafeBrowsingResponse {
  threats: string[];
  error: string | null;
}

export function buildSafeBrowsingReasons(response: SafeBrowsingResponse): ScanReason[] {
  if (response.error) {
    return [
      {
        id: "safe-browsing-unavailable",
        label: "Google Safe Browsing niet beschikbaar",
        detail:
          "De reputatiecontrole via Google kon niet worden uitgevoerd. De analyse is gebaseerd op lokale controles.",
        severity: "low",
      },
    ];
  }

  const reasons: ScanReason[] = [];

  if (response.threats.includes("SOCIAL_ENGINEERING")) {
    reasons.push({
      id: "safe-browsing-phishing",
      label: "Phishing gemeld door Google",
      detail:
        "Google Safe Browsing heeft deze URL gemarkeerd als phishing. Dit is een sterk signaal dat de link gevaarlijk is.",
      severity: "high_risk",
    });
  }

  if (response.threats.includes("MALWARE")) {
    reasons.push({
      id: "safe-browsing-malware",
      label: "Malware gemeld door Google",
      detail:
        "Google Safe Browsing heeft deze URL gemarkeerd als malware. De link kan schadelijke software bevatten.",
      severity: "high_risk",
    });
  }

  if (response.threats.includes("UNWANTED_SOFTWARE")) {
    reasons.push({
      id: "safe-browsing-unwanted",
      label: "Ongewenste software gemeld",
      detail:
        "Google Safe Browsing meldt dat deze URL gelinkt is aan ongewenste software.",
      severity: "suspicious",
    });
  }

  return reasons;
}

export function buildSafeBrowsingEvidence(response: SafeBrowsingResponse): EvidenceItem | null {
  if (response.error) {
    return null;
  }

  return {
    label: "Google Safe Browsing",
    value: response.threats.length > 0 ? "Phishing gedetecteerd" : "Geen meldingen",
    highlighted: response.threats.length > 0,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All pass (previous 41 + 9 new = 50)

- [ ] **Step 5: Commit**

```bash
git add src/services/url-reputation.ts src/services/analysis.test.ts
git commit -m "feat: add Safe Browsing reason builder and evidence"
```

---

### Task 2: Add VirusTotal reason builder + tests

**Files:**
- Modify: `src/services/url-reputation.ts`
- Modify: `src/services/analysis.test.ts`

- [ ] **Step 1: Write the VirusTotal reason builder tests**

Add to the bottom of `src/services/analysis.test.ts`:

```typescript
import {
  buildVirusTotalReasons,
  buildVirusTotalEvidence,
} from "../services/url-reputation";
```

Note: merge this import with the existing `url-reputation` import from Task 1. The combined import should be:

```typescript
import {
  buildSafeBrowsingReasons,
  buildSafeBrowsingEvidence,
  buildVirusTotalReasons,
  buildVirusTotalEvidence,
} from "../services/url-reputation";
```

Then add tests:

```typescript
// --- VirusTotal reason builder ---

test("buildVirusTotalReasons returns high_risk for maliciousCount >= 5", () => {
  const reasons = buildVirusTotalReasons({ maliciousCount: 7, suspiciousCount: 1, totalVendors: 70, error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "virustotal-dangerous");
  assert.equal(reasons[0].severity, "high_risk");
});

test("buildVirusTotalReasons returns suspicious for maliciousCount 3-4", () => {
  const reasons = buildVirusTotalReasons({ maliciousCount: 3, suspiciousCount: 0, totalVendors: 70, error: null });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "virustotal-flagged");
  assert.equal(reasons[0].severity, "suspicious");
});

test("buildVirusTotalReasons ignores maliciousCount 1-2 as false positive", () => {
  const reasons = buildVirusTotalReasons({ maliciousCount: 2, suspiciousCount: 0, totalVendors: 70, error: null });
  assert.equal(reasons.length, 0);
});

test("buildVirusTotalReasons returns empty for maliciousCount 0", () => {
  const reasons = buildVirusTotalReasons({ maliciousCount: 0, suspiciousCount: 0, totalVendors: 70, error: null });
  assert.equal(reasons.length, 0);
});

test("buildVirusTotalReasons returns virustotal-unavailable on error", () => {
  const reasons = buildVirusTotalReasons({ maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" });
  assert.equal(reasons.length, 1);
  assert.equal(reasons[0].id, "virustotal-unavailable");
  assert.equal(reasons[0].severity, "low");
});

test("buildVirusTotalEvidence shows vendor count", () => {
  const evidence = buildVirusTotalEvidence({ maliciousCount: 3, suspiciousCount: 1, totalVendors: 70, error: null });
  assert.ok(evidence);
  assert.equal(evidence.label, "VirusTotal");
  assert.equal(evidence.value, "3/70 vendors");
  assert.equal(evidence.highlighted, true);
});

test("buildVirusTotalEvidence returns null on error", () => {
  const evidence = buildVirusTotalEvidence({ maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" });
  assert.equal(evidence, null);
});
```

- [ ] **Step 2: Run tests to verify the new ones fail**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: FAIL — `buildVirusTotalReasons` not exported

- [ ] **Step 3: Implement VirusTotal reason builder and evidence**

Add to the bottom of `src/services/url-reputation.ts`:

```typescript
// --- VirusTotal ---

export interface VirusTotalResponse {
  maliciousCount: number | null;
  suspiciousCount: number | null;
  totalVendors: number | null;
  error: string | null;
}

export function buildVirusTotalReasons(response: VirusTotalResponse): ScanReason[] {
  if (response.error) {
    return [
      {
        id: "virustotal-unavailable",
        label: "VirusTotal niet beschikbaar",
        detail:
          "De VirusTotal-controle kon niet worden uitgevoerd. De analyse is gebaseerd op andere beschikbare controles.",
        severity: "low",
      },
    ];
  }

  if (response.maliciousCount === null) {
    return [];
  }

  if (response.maliciousCount >= 5) {
    return [
      {
        id: "virustotal-dangerous",
        label: "Meerdere beveiligingsdiensten melden gevaar",
        detail: `${response.maliciousCount} van ${response.totalVendors} beveiligingsdiensten markeren deze URL als gevaarlijk.`,
        severity: "high_risk",
      },
    ];
  }

  if (response.maliciousCount >= 3) {
    return [
      {
        id: "virustotal-flagged",
        label: "Enkele beveiligingsdiensten melden verdachte link",
        detail: `${response.maliciousCount} van ${response.totalVendors} beveiligingsdiensten hebben deze URL gemarkeerd.`,
        severity: "suspicious",
      },
    ];
  }

  return [];
}

export function buildVirusTotalEvidence(response: VirusTotalResponse): EvidenceItem | null {
  if (response.error || response.maliciousCount === null || response.totalVendors === null) {
    return null;
  }

  return {
    label: "VirusTotal",
    value: `${response.maliciousCount}/${response.totalVendors} vendors`,
    highlighted: response.maliciousCount >= 3,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All pass (50 + 7 new = 57)

- [ ] **Step 5: Commit**

```bash
git add src/services/url-reputation.ts src/services/analysis.test.ts
git commit -m "feat: add VirusTotal reason builder and evidence"
```

---

### Task 3: Add fetch functions to url-reputation service

**Files:**
- Modify: `src/services/url-reputation.ts`

- [ ] **Step 1: Add fetchSafeBrowsing and fetchVirusTotal**

Add to the bottom of `src/services/url-reputation.ts`:

```typescript
// --- Fetch functions ---

export async function fetchSafeBrowsing(url: string): Promise<SafeBrowsingResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { threats: [], error: "safe_browsing_unavailable" };
  }

  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("safe-browsing", {
      body: { url },
    });

    if (error) {
      return { threats: [], error: "safe_browsing_unavailable" };
    }

    return data as SafeBrowsingResponse;
  } catch {
    return { threats: [], error: "safe_browsing_unavailable" };
  }
}

export async function fetchVirusTotal(url: string): Promise<VirusTotalResponse> {
  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" };
  }

  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("virus-total", {
      body: { url },
    });

    if (error) {
      return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" };
    }

    return data as VirusTotalResponse;
  } catch {
    return { maliciousCount: null, suspiciousCount: null, totalVendors: null, error: "virustotal_unavailable" };
  }
}
```

- [ ] **Step 2: Run typecheck**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Run tests to verify nothing broke**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All 57 pass

- [ ] **Step 4: Commit**

```bash
git add src/services/url-reputation.ts
git commit -m "feat: add fetchSafeBrowsing and fetchVirusTotal with lazy imports"
```

---

### Task 4: Create Safe Browsing Edge Function

**Files:**
- Create: `supabase/functions/safe-browsing/index.ts`

- [ ] **Step 1: Create the Edge Function**

Create `supabase/functions/safe-browsing/index.ts`:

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

  try {
    const { url } = await req.json();

    if (!url || typeof url !== "string") {
      return new Response(
        JSON.stringify({ threats: [], error: "invalid_url" }),
        { headers: corsHeaders },
      );
    }

    const apiKey = Deno.env.get("GOOGLE_SAFE_BROWSING_API_KEY");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ threats: [], error: "safe_browsing_unavailable" }),
        { headers: corsHeaders },
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    let response: Response;
    try {
      response = await fetch(
        `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${apiKey}`,
        {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            client: { clientId: "klikniet", clientVersion: "1.0" },
            threatInfo: {
              threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
              platformTypes: ["ANY_PLATFORM"],
              threatEntryTypes: ["URL"],
              threatEntries: [{ url }],
            },
          }),
        },
      );
    } catch {
      clearTimeout(timeout);
      return new Response(
        JSON.stringify({ threats: [], error: "safe_browsing_unavailable" }),
        { headers: corsHeaders },
      );
    }
    clearTimeout(timeout);

    if (!response.ok) {
      return new Response(
        JSON.stringify({ threats: [], error: "safe_browsing_unavailable" }),
        { headers: corsHeaders },
      );
    }

    const data = await response.json();

    const threats: string[] = [];
    if (data.matches && Array.isArray(data.matches)) {
      for (const match of data.matches) {
        if (match.threatType && !threats.includes(match.threatType)) {
          threats.push(match.threatType);
        }
      }
    }

    return new Response(
      JSON.stringify({ threats, error: null }),
      { headers: corsHeaders },
    );
  } catch {
    return new Response(
      JSON.stringify({ threats: [], error: "safe_browsing_unavailable" }),
      { headers: corsHeaders },
    );
  }
});
```

- [ ] **Step 2: Run typecheck to verify app still compiles**

Run: `npx tsc --noEmit`
Expected: No errors (Deno files are outside tsconfig scope)

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/safe-browsing/index.ts
git commit -m "feat: add Safe Browsing Supabase Edge Function"
```

---

### Task 5: Create VirusTotal Edge Function

**Files:**
- Create: `supabase/functions/virus-total/index.ts`

- [ ] **Step 1: Create the Edge Function**

Create `supabase/functions/virus-total/index.ts`:

```typescript
function urlToBase64Id(url: string): string {
  const encoded = btoa(url);
  return encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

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

  const errorResponse = {
    maliciousCount: null,
    suspiciousCount: null,
    totalVendors: null,
    error: "virustotal_unavailable",
  };

  try {
    const { url } = await req.json();

    if (!url || typeof url !== "string") {
      return new Response(
        JSON.stringify({ ...errorResponse, error: "invalid_url" }),
        { headers: corsHeaders },
      );
    }

    const apiKey = Deno.env.get("VIRUSTOTAL_API_KEY");
    if (!apiKey) {
      return new Response(
        JSON.stringify(errorResponse),
        { headers: corsHeaders },
      );
    }

    const urlId = urlToBase64Id(url);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    let response: Response;
    try {
      response = await fetch(
        `https://www.virustotal.com/api/v3/urls/${urlId}`,
        {
          signal: controller.signal,
          headers: { "x-apikey": apiKey },
        },
      );
    } catch {
      clearTimeout(timeout);
      return new Response(
        JSON.stringify(errorResponse),
        { headers: corsHeaders },
      );
    }
    clearTimeout(timeout);

    // 404 = URL not yet scanned — no data, not an error
    if (response.status === 404) {
      return new Response(
        JSON.stringify({
          maliciousCount: 0,
          suspiciousCount: 0,
          totalVendors: 0,
          error: null,
        }),
        { headers: corsHeaders },
      );
    }

    if (!response.ok) {
      return new Response(
        JSON.stringify(errorResponse),
        { headers: corsHeaders },
      );
    }

    const data = await response.json();
    const stats = data?.data?.attributes?.last_analysis_stats;

    if (!stats) {
      return new Response(
        JSON.stringify(errorResponse),
        { headers: corsHeaders },
      );
    }

    const maliciousCount = stats.malicious ?? 0;
    const suspiciousCount = stats.suspicious ?? 0;
    const totalVendors =
      (stats.malicious ?? 0) +
      (stats.suspicious ?? 0) +
      (stats.harmless ?? 0) +
      (stats.undetected ?? 0);

    return new Response(
      JSON.stringify({
        maliciousCount,
        suspiciousCount,
        totalVendors,
        error: null,
      }),
      { headers: corsHeaders },
    );
  } catch {
    return new Response(
      JSON.stringify(errorResponse),
      { headers: corsHeaders },
    );
  }
});
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/virus-total/index.ts
git commit -m "feat: add VirusTotal Supabase Edge Function"
```

---

### Task 6: Integrate reputation checks into analyzeLinkFlow

**Files:**
- Modify: `src/state/app-state.tsx`
- Modify: `src/services/analysis.test.ts`

- [ ] **Step 1: Write integration test**

Add to the bottom of `src/services/analysis.test.ts`:

```typescript
import { buildSafeBrowsingReasons, buildVirusTotalReasons } from "../services/url-reputation";

test("Safe Browsing high_risk merged with local caution yields high_risk overall", () => {
  const localReasons: ScanReason[] = [
    { id: "http", label: "Geen beveiligde verbinding", detail: "test", severity: "caution" },
  ];
  const sbReasons = buildSafeBrowsingReasons({ threats: ["SOCIAL_ENGINEERING"], error: null });
  const merged = [...localReasons, ...sbReasons];
  const risk = deriveRiskFromReasons(merged, "low");
  assert.equal(risk, "high_risk");
});

test("VirusTotal threshold: 2 vendors produces no reason, 3 does", () => {
  const noReason = buildVirusTotalReasons({ maliciousCount: 2, suspiciousCount: 0, totalVendors: 70, error: null });
  assert.equal(noReason.length, 0);
  const hasReason = buildVirusTotalReasons({ maliciousCount: 3, suspiciousCount: 0, totalVendors: 70, error: null });
  assert.equal(hasReason.length, 1);
  assert.equal(hasReason[0].id, "virustotal-flagged");
});
```

Note: The `ScanReason` type and `deriveRiskFromReasons` are already imported earlier in the test file. The `buildSafeBrowsingReasons` and `buildVirusTotalReasons` imports should be merged with the existing import from Task 1/2. The combined import at the top of the url-reputation section should be:

```typescript
import {
  buildSafeBrowsingReasons,
  buildSafeBrowsingEvidence,
  buildVirusTotalReasons,
  buildVirusTotalEvidence,
} from "../services/url-reputation";
```

- [ ] **Step 2: Run tests to verify new ones pass** (these test pure functions, no fetch)

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All pass (57 + 2 new = 59)

- [ ] **Step 3: Update analyzeLinkFlow in app-state.tsx**

Add new imports at the top of `src/state/app-state.tsx` (alongside existing domain-age imports):

```typescript
import {
  fetchSafeBrowsing,
  buildSafeBrowsingReasons,
  buildSafeBrowsingEvidence,
  fetchVirusTotal,
  buildVirusTotalReasons,
  buildVirusTotalEvidence,
} from "../services/url-reputation";
```

Then replace the `analyzeLinkFlow` body (lines 592-642) with:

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

          // Fetch domain age and Safe Browsing in parallel — never blocks or throws
          const [domainAgeResponse, safeBrowsingResponse] = await Promise.all([
            fetchDomainAge(prepared.hostname),
            fetchSafeBrowsing(prepared.normalized),
          ]);

          const domainAgeReasons = buildDomainAgeReasons(domainAgeResponse);
          const domainAgeEvidence = buildDomainAgeEvidence(domainAgeResponse);
          const sbReasons = buildSafeBrowsingReasons(safeBrowsingResponse);
          const sbEvidence = buildSafeBrowsingEvidence(safeBrowsingResponse);

          // Conditional VirusTotal: only if Safe Browsing clean AND local risk >= caution
          let vtReasons: import("../domain/scan").ScanReason[] = [];
          let vtEvidence: import("../domain/scan").EvidenceItem | null = null;
          const localRisk = localResult.risk;
          const sbClean = safeBrowsingResponse.threats.length === 0 && !safeBrowsingResponse.error;

          if (sbClean && (localRisk === "caution" || localRisk === "suspicious" || localRisk === "high_risk")) {
            const vtResponse = await fetchVirusTotal(prepared.normalized);
            vtReasons = buildVirusTotalReasons(vtResponse);
            vtEvidence = buildVirusTotalEvidence(vtResponse);
          }

          // Merge all reasons and re-derive risk
          const mergedReasons = [
            ...localResult.reasons,
            ...domainAgeReasons,
            ...sbReasons,
            ...vtReasons,
          ];
          const mergedRisk = deriveRiskFromReasons(mergedReasons, "low");

          const mergedEvidence = [
            ...localResult.evidence,
            ...(domainAgeEvidence ? [domainAgeEvidence] : []),
            ...(sbEvidence ? [sbEvidence] : []),
            ...(vtEvidence ? [vtEvidence] : []),
          ];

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

- [ ] **Step 4: Run typecheck**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 5: Run tests**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All 59 pass

- [ ] **Step 6: Commit**

```bash
git add src/state/app-state.tsx src/services/analysis.test.ts
git commit -m "feat: integrate Safe Browsing + conditional VirusTotal into link analysis"
```

---

### Task 7: Update result.tsx banner and icon logic for new unavailable IDs

**Files:**
- Modify: `app/result.tsx`

- [ ] **Step 1: Update ServiceBanner check**

In `app/result.tsx`, find the banner check (line ~125):

```tsx
{currentResult.reasons.some((r) => r.id === "service-unavailable") ? (
```

Replace with:

```tsx
{currentResult.reasons.some((r) => r.id.endsWith("-unavailable")) ? (
```

- [ ] **Step 2: Update reason icon logic**

Find the icon check in the reasons map (line ~151):

```tsx
icon={reason.id === "service-unavailable" ? "information-circle-outline" : "alert-circle"}
iconColor={
  reason.id === "service-unavailable"
    ? colors.textSoft
    : reason.severity === "high_risk"
```

Replace with:

```tsx
icon={reason.id.endsWith("-unavailable") ? "information-circle-outline" : "alert-circle"}
iconColor={
  reason.id.endsWith("-unavailable")
    ? colors.textSoft
    : reason.severity === "high_risk"
```

- [ ] **Step 3: Run typecheck**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Run tests**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All 59 pass

- [ ] **Step 5: Commit**

```bash
git add app/result.tsx
git commit -m "feat: widen ServiceBanner and icon check to match all *-unavailable reasons"
```

---

### Task 8: Deploy Edge Functions and set secrets

**Files:** None (operational task)

- [ ] **Step 1: Deploy Safe Browsing Edge Function**

Use `mcp__supabase__deploy_edge_function` with:
- name: `safe-browsing`
- entrypoint_path: `index.ts`
- verify_jwt: `true`
- files: contents of `supabase/functions/safe-browsing/index.ts`

- [ ] **Step 2: Deploy VirusTotal Edge Function**

Use `mcp__supabase__deploy_edge_function` with:
- name: `virus-total`
- entrypoint_path: `index.ts`
- verify_jwt: `true`
- files: contents of `supabase/functions/virus-total/index.ts`

- [ ] **Step 3: Remind user to set API key secrets**

The user needs to set these secrets in the Supabase dashboard (Settings → Edge Functions → Secrets):
- `GOOGLE_SAFE_BROWSING_API_KEY`
- `VIRUSTOTAL_API_KEY`

- [ ] **Step 4: Commit is not needed** (no file changes)

---

### Task 9: Final verification

- [ ] **Step 1: Run full typecheck**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 2: Run full test suite**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All 59 tests pass

- [ ] **Step 3: Use finishing-a-development-branch skill**

Invoke the `superpowers:finishing-a-development-branch` skill to merge or create PR.
