# P5-04: Email Header Analysis — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a standalone email header scan flow where users paste raw email headers and receive Dutch-language reason cards covering SPF/DKIM/DMARC auth, sender mismatches, suspicious relay countries, and X-Mailer anomalies.

**Architecture:** A new Supabase Edge Function parses raw headers server-side (regex + ip-api.com geo-lookup) and returns a structured `EmailHeaderAnalysis`. The client service maps this to reason/evidence using the same builder pattern as phone-reputation.ts. A new flow slice in app-state.tsx and a new screen in app/ wire everything together.

**Tech Stack:** React Native + Expo Router, Supabase Edge Functions (Deno), ip-api.com (free, no key), Node test runner (`npx tsx --test`)

---

### Task 1: Worktree setup

**Files:**
- No file changes — environment setup only

- [ ] **Step 1: Create worktree on new branch**

```bash
git worktree add C:/Users/PVWinters/.config/superpowers/worktrees/KlikNiet/p5-04-email-header -b p5-04-email-header
cd C:/Users/PVWinters/.config/superpowers/worktrees/KlikNiet/p5-04-email-header
npm install
```

- [ ] **Step 2: Verify baseline tests pass**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All tests pass, 0 failures

---

### Task 2: Add `EmailHeaderScanInput` to domain types

**Files:**
- Modify: `src/domain/scan.ts:3`

- [ ] **Step 1: Write the failing typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/" | grep "email-header"` 
Expected: No output (type doesn't exist yet — confirms we haven't accidentally added it)

- [ ] **Step 2: Add the new ScanKind and input type**

In `src/domain/scan.ts`, change line 3:

```typescript
export type ScanKind = "link" | "phone" | "screenshot" | "message" | "qr" | "email-header";
```

Then add after the `QrScanInput` interface (after line 103):

```typescript
export interface EmailHeaderScanInput {
  raw: string;
  validationError: string | null;
}
```

- [ ] **Step 3: Run typecheck — expect no new errors**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add src/domain/scan.ts
git commit -m "feat: add email-header ScanKind and EmailHeaderScanInput type"
```

---

### Task 3: Create the client service with reason/evidence builders

**Files:**
- Create: `src/services/email-header-analysis.ts`

- [ ] **Step 1: Write the failing tests first**

Add to `src/services/analysis.test.ts` — append at the end of the file:

```typescript
import {
  buildEmailHeaderReasons,
  buildEmailHeaderEvidence,
  prepareEmailHeaderInput,
} from "./email-header-analysis";
import type { EmailHeaderAnalysis } from "./email-header-analysis";

// Reason builder tests

test("email header: DMARC fail → email-dmarc-fail (high_risk)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "fail",
    fromDomain: "belfius.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-dmarc-fail" && r.severity === "high_risk"));
});

test("email header: Reply-To mismatch → email-replyto-mismatch (high_risk)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "belfius.be", replyToDomain: "belfius-info.net", returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-replyto-mismatch" && r.severity === "high_risk"));
});

test("email header: SPF fail → email-spf-fail (suspicious)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "fail", dkim: "pass", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-spf-fail" && r.severity === "suspicious"));
});

test("email header: SPF softfail → email-spf-fail (caution)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "softfail", dkim: "pass", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  const reason = reasons.find((r) => r.id === "email-spf-fail");
  assert.ok(reason);
  assert.equal(reason.severity, "caution");
});

test("email header: DKIM fail → email-dkim-fail (suspicious)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "fail", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-dkim-fail" && r.severity === "suspicious"));
});

test("email header: Return-Path mismatch → email-returnpath-mismatch (suspicious)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "belfius.be", replyToDomain: null, returnPathDomain: "mailer99.biz",
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-returnpath-mismatch" && r.severity === "suspicious"));
});

test("email header: Reply-To same as From domain → no replyto reason", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "belfius.be", replyToDomain: "belfius.be", returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(!reasons.some((r) => r.id === "email-replyto-mismatch"));
});

test("email header: suspicious relay country (RU) → email-suspicious-relay (caution)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: ["BE", "RU"], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-suspicious-relay" && r.severity === "caution"));
});

test("email header: safe relay country (BE) → no relay reason", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: ["BE", "NL"], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(!reasons.some((r) => r.id === "email-suspicious-relay"));
});

test("email header: known bulk mailer → email-bulk-mailer (caution)", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: "PHPMailer v6.5.0", error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-bulk-mailer" && r.severity === "caution"));
});

test("email header: all pass, no mismatches → empty reasons", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "belfius.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: ["BE"], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.deepEqual(reasons, []);
});

test("email header: error → email-header-unavailable (low)", () => {
  const response: EmailHeaderAnalysis = {
    spf: null, dkim: null, dmarc: null,
    fromDomain: null, replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: "parse_error",
  };
  const reasons = buildEmailHeaderReasons(response);
  assert.ok(reasons.some((r) => r.id === "email-header-unavailable" && r.severity === "low"));
});

test("email header evidence: SPF pass shows pass, not highlighted", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "pass",
    fromDomain: "belfius.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const evidence = buildEmailHeaderEvidence(response);
  const spfItem = evidence.find((e) => e.label === "SPF");
  assert.equal(spfItem?.value, "pass");
  assert.equal(spfItem?.highlighted, false);
});

test("email header evidence: DKIM fail is highlighted", () => {
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "fail", dmarc: "pass",
    fromDomain: "bank.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const evidence = buildEmailHeaderEvidence(response);
  const dkimItem = evidence.find((e) => e.label === "DKIM");
  assert.equal(dkimItem?.highlighted, true);
});

// Input prep tests

test("email header input: empty string → validationError", () => {
  const input = prepareEmailHeaderInput("");
  assert.ok(input.validationError);
});

test("email header input: string < 20 chars → validationError", () => {
  const input = prepareEmailHeaderInput("From: x@y.com");
  assert.ok(input.validationError);
});

test("email header input: no colon lines → validationError", () => {
  const input = prepareEmailHeaderInput("this is not a header block at all really no colons");
  assert.ok(input.validationError);
});

test("email header input: valid header block → no validationError", () => {
  const raw = `From: Belfius <noreply@belfius-info.com>
To: user@example.com
Subject: Uw rekening
Authentication-Results: mx.google.com;
   dkim=pass header.i=@belfius-info.com;
   spf=pass smtp.mailfrom=belfius-info.com`;
  const input = prepareEmailHeaderInput(raw);
  assert.equal(input.validationError, null);
  assert.equal(input.raw, raw);
});

// Integration test
test("email header integration: DMARC fail → high_risk overall", () => {
  const { deriveRiskFromReasons } = require("./analysis-helpers");
  const response: EmailHeaderAnalysis = {
    spf: "pass", dkim: "pass", dmarc: "fail",
    fromDomain: "belfius.be", replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null, error: null,
  };
  const reasons = buildEmailHeaderReasons(response);
  const risk = deriveRiskFromReasons(reasons, "low");
  assert.equal(risk, "high_risk");
});
```

- [ ] **Step 2: Run tests — confirm they fail (module not found)**

Run: `npx tsx --test src/services/analysis.test.ts 2>&1 | tail -20`
Expected: Errors like `Cannot find module './email-header-analysis'`

- [ ] **Step 3: Create `src/services/email-header-analysis.ts`**

```typescript
import type { ScanReason, EvidenceItem, EmailHeaderScanInput } from "../domain/scan";

export interface EmailHeaderAnalysis {
  spf: "pass" | "fail" | "softfail" | "neutral" | "none" | null;
  dkim: "pass" | "fail" | "none" | null;
  dmarc: "pass" | "fail" | "none" | null;
  fromDomain: string | null;
  replyToDomain: string | null;
  returnPathDomain: string | null;
  receivedCountries: string[];
  xMailer: string | null;
  error: string | null;
}

const HIGH_RISK_RELAY_COUNTRIES = ["RU", "CN", "NG", "PK", "KP", "BY", "IR"];
const BULK_MAILER_PATTERNS = ["phpmailer", "sendgrid", "mailchimp", "bulkmailer", "massmailer", "smtp2go"];

export function buildEmailHeaderReasons(response: EmailHeaderAnalysis): ScanReason[] {
  if (response.error) {
    return [
      {
        id: "email-header-unavailable",
        label: "E-mailheaderanalyse niet beschikbaar",
        detail:
          "De analyse van e-mailheaders kon niet worden uitgevoerd. Controleer de headers handmatig of probeer later opnieuw.",
        severity: "low",
      },
    ];
  }

  const reasons: ScanReason[] = [];

  if (response.dmarc === "fail") {
    reasons.push({
      id: "email-dmarc-fail",
      label: "DMARC-authenticatie mislukt",
      detail:
        "De e-mail is afgewezen door DMARC-verificatie. Dit is een sterk signaal dat de afzender vervalst of niet geautoriseerd is.",
      severity: "high_risk",
    });
  }

  if (response.replyToDomain && response.fromDomain && response.replyToDomain !== response.fromDomain) {
    reasons.push({
      id: "email-replyto-mismatch",
      label: "Antwoordadres wijkt af van afzender",
      detail: `De e-mail komt van ${response.fromDomain}, maar antwoorden gaan naar ${response.replyToDomain}. Dit is een klassiek phishingtechniek.`,
      severity: "high_risk",
    });
  }

  if (response.spf === "fail") {
    reasons.push({
      id: "email-spf-fail",
      label: "SPF-authenticatie mislukt",
      detail:
        "De verzendserver is niet geautoriseerd om e-mails te sturen namens dit domein. Dit kan duiden op spoofing.",
      severity: "suspicious",
    });
  }

  if (response.dkim === "fail") {
    reasons.push({
      id: "email-dkim-fail",
      label: "DKIM-handtekening ongeldig",
      detail:
        "De digitale handtekening van de e-mail is ongeldig. De inhoud kan gewijzigd zijn na verzending.",
      severity: "suspicious",
    });
  }

  if (response.returnPathDomain && response.fromDomain && response.returnPathDomain !== response.fromDomain) {
    reasons.push({
      id: "email-returnpath-mismatch",
      label: "Terugkeeradres wijkt af van afzender",
      detail: `Het afzenderdomein is ${response.fromDomain}, maar het return-path verwijst naar ${response.returnPathDomain}. Dit kan op spoofing duiden.`,
      severity: "suspicious",
    });
  }

  if (response.spf === "softfail") {
    reasons.push({
      id: "email-spf-fail",
      label: "SPF-authenticatie niet geslaagd",
      detail:
        "De verzendserver is mogelijk niet geautoriseerd voor dit domein (softfail). Wees extra voorzichtig.",
      severity: "caution",
    });
  }

  const suspiciousCountry = response.receivedCountries.find((c) =>
    HIGH_RISK_RELAY_COUNTRIES.includes(c)
  );
  if (suspiciousCountry) {
    reasons.push({
      id: "email-suspicious-relay",
      label: "E-mail doorgezonden via verdacht land",
      detail: `De e-mail is doorgezonden via een server in ${suspiciousCountry}, een land dat vaak voorkomt bij spam- en phishingcampagnes.`,
      severity: "caution",
    });
  }

  if (response.xMailer) {
    const mailerLower = response.xMailer.toLowerCase();
    const isBulk = BULK_MAILER_PATTERNS.some((pattern) => mailerLower.includes(pattern));
    if (isBulk) {
      reasons.push({
        id: "email-bulk-mailer",
        label: "Bulkverzendtool herkend",
        detail: `De e-mail is verstuurd via ${response.xMailer}, een tool die vaak gebruikt wordt voor massamail en phishingcampagnes.`,
        severity: "caution",
      });
    }
  }

  return reasons;
}

export function buildEmailHeaderEvidence(response: EmailHeaderAnalysis): EvidenceItem[] {
  if (response.error) {
    return [];
  }

  const spfValue = response.spf ?? "Onbekend";
  const dkimValue = response.dkim ?? "Onbekend";
  const dmarcValue = response.dmarc ?? "Onbekend";

  return [
    {
      label: "SPF",
      value: spfValue,
      highlighted: response.spf !== "pass" && response.spf !== null,
    },
    {
      label: "DKIM",
      value: dkimValue,
      highlighted: response.dkim === "fail",
    },
    {
      label: "DMARC",
      value: dmarcValue,
      highlighted: response.dmarc === "fail",
    },
    {
      label: "Afzender",
      value: response.fromDomain ?? "Onbekend",
    },
    {
      label: "Reply-To",
      value: response.replyToDomain ?? "–",
    },
  ];
}

export function prepareEmailHeaderInput(raw: string): EmailHeaderScanInput {
  if (!raw.trim() || raw.trim().length < 20) {
    return {
      raw,
      validationError: "Plak de volledige e-mailheaders (minimaal 20 tekens).",
    };
  }

  const hasHeaderPattern = raw.includes(":");
  if (!hasHeaderPattern) {
    return {
      raw,
      validationError: "Dit lijkt geen geldige headerblok. Zorg dat de tekst e-mailheaders bevat (regels met een dubbele punt).",
    };
  }

  return { raw, validationError: null };
}

export async function fetchEmailHeaderAnalysis(raw: string): Promise<EmailHeaderAnalysis> {
  const unavailable: EmailHeaderAnalysis = {
    spf: null, dkim: null, dmarc: null,
    fromDomain: null, replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null,
    error: "email_header_unavailable",
  };

  if (process.env.EXPO_PUBLIC_USE_REMOTE !== "true") {
    return unavailable;
  }

  try {
    const { supabase } = await import("../lib/supabase");
    const { data, error } = await supabase.functions.invoke("email-header", {
      body: { headers: raw },
    });

    if (error) {
      return unavailable;
    }

    return data as EmailHeaderAnalysis;
  } catch {
    return unavailable;
  }
}
```

- [ ] **Step 4: Run tests — confirm they all pass**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All tests pass including the new email header tests

- [ ] **Step 5: Commit**

```bash
git add src/services/email-header-analysis.ts src/services/analysis.test.ts
git commit -m "feat: add email header reason/evidence builders and input prep (TDD)"
```

---

### Task 4: Supabase Edge Function

**Files:**
- Create: `supabase/functions/email-header/index.ts`

- [ ] **Step 1: Create the Edge Function file**

Create `supabase/functions/email-header/index.ts`:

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

  const unavailable = {
    spf: null, dkim: null, dmarc: null,
    fromDomain: null, replyToDomain: null, returnPathDomain: null,
    receivedCountries: [], xMailer: null,
    error: "email_header_unavailable",
  };

  try {
    const { headers: rawHeaders } = await req.json();

    if (!rawHeaders || typeof rawHeaders !== "string") {
      return new Response(JSON.stringify(unavailable), { headers: corsHeaders });
    }

    // --- Parse Authentication-Results ---
    const authResultsMatch = rawHeaders.match(/Authentication-Results:[^\n]*(?:\n[ \t][^\n]*)*/i);
    const authBlock = authResultsMatch ? authResultsMatch[0] : "";

    function extractAuth(field: string): string | null {
      const m = authBlock.match(new RegExp(`${field}=(\\S+)`, "i"));
      return m ? m[1].toLowerCase().replace(/;$/, "") : null;
    }

    const spfRaw = extractAuth("spf");
    const dkimRaw = extractAuth("dkim");
    const dmarcRaw = extractAuth("dmarc");

    type SpfValue = "pass" | "fail" | "softfail" | "neutral" | "none" | null;
    type DkimValue = "pass" | "fail" | "none" | null;
    type DmarcValue = "pass" | "fail" | "none" | null;

    const VALID_SPF: SpfValue[] = ["pass", "fail", "softfail", "neutral", "none"];
    const VALID_DKIM: DkimValue[] = ["pass", "fail", "none"];
    const VALID_DMARC: DmarcValue[] = ["pass", "fail", "none"];

    const spf: SpfValue = VALID_SPF.includes(spfRaw as SpfValue) ? (spfRaw as SpfValue) : null;
    const dkim: DkimValue = VALID_DKIM.includes(dkimRaw as DkimValue) ? (dkimRaw as DkimValue) : null;
    const dmarc: DmarcValue = VALID_DMARC.includes(dmarcRaw as DmarcValue) ? (dmarcRaw as DmarcValue) : null;

    // --- Extract domain from email address ---
    function extractDomain(headerName: string): string | null {
      const lineMatch = rawHeaders.match(new RegExp(`^${headerName}:(.*)$`, "im"));
      if (!lineMatch) return null;
      const emailMatch = lineMatch[1].match(/<([^>]+)>/) || lineMatch[1].match(/\S+@\S+/);
      if (!emailMatch) return null;
      const email = emailMatch[1] ?? emailMatch[0];
      const atIdx = email.lastIndexOf("@");
      if (atIdx < 0) return null;
      return email.slice(atIdx + 1).trim().toLowerCase();
    }

    const fromDomain = extractDomain("From");
    const replyToDomain = extractDomain("Reply-To");
    const returnPathDomain = extractDomain("Return-Path");

    // --- Extract IPs from Received: headers ---
    const receivedLines: string[] = [];
    let remaining = rawHeaders;
    const receivedRe = /^Received:(.*)$/gim;
    let m: RegExpExecArray | null;
    while ((m = receivedRe.exec(rawHeaders)) !== null) {
      receivedLines.push(m[1]);
    }

    const ipRe = /\b(\d{1,3}(?:\.\d{1,3}){3})\b/;
    const ips: string[] = [];
    for (const line of receivedLines.slice(-3)) {
      const ipMatch = line.match(ipRe);
      if (ipMatch && !["127.0.0.1", "::1"].includes(ipMatch[1])) {
        ips.push(ipMatch[1]);
      }
    }

    // --- Geo-lookup via ip-api.com/batch ---
    let receivedCountries: string[] = [];
    if (ips.length > 0) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      try {
        const geoResponse = await fetch("http://ip-api.com/batch?fields=countryCode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(ips.slice(0, 3).map((q) => ({ query: q }))),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (geoResponse.ok) {
          const geoData = await geoResponse.json();
          receivedCountries = (geoData as Array<{ countryCode?: string }>)
            .map((r) => r.countryCode ?? "")
            .filter((c) => c.length === 2);
        }
      } catch {
        clearTimeout(timeout);
        // geo-lookup failure is non-fatal
      }
    }

    // --- X-Mailer ---
    const xMailerMatch = rawHeaders.match(/^X-Mailer:(.*)$/im);
    const xMailer = xMailerMatch ? xMailerMatch[1].trim() : null;

    return new Response(
      JSON.stringify({
        spf, dkim, dmarc,
        fromDomain, replyToDomain, returnPathDomain,
        receivedCountries, xMailer,
        error: null,
      }),
      { headers: corsHeaders },
    );
  } catch {
    return new Response(JSON.stringify(unavailable), { headers: corsHeaders });
  }
});
```

- [ ] **Step 2: Deploy the Edge Function**

```bash
npx supabase functions deploy email-header --project-ref ifshbttiyofgqrebsmyh
```

Expected: `Deployed: email-header`

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/email-header/index.ts
git commit -m "feat: add email-header Supabase Edge Function (SPF/DKIM/DMARC + geo + X-Mailer)"
```

---

### Task 5: Add emailHeader flow slice to app-state.tsx

**Files:**
- Modify: `src/state/app-state.tsx`

This task has multiple targeted edits. Apply them in order.

- [ ] **Step 1: Add import for new types and service functions**

In `src/state/app-state.tsx`, add `EmailHeaderScanInput` to the domain import block:

```typescript
// Change this line (around line 8):
import type {
  LinkScanInput,
  MessageScanInput,
  MessageSource,
  PhoneScanInput,
  QrScanInput,
  ScanKind,
  ScanReason,
  ScanResult,
  ScanStatus,
  ScreenshotAsset,
  ScreenshotScanInput,
  ScreenshotSignalKey,
} from "../domain/scan";
```

Replace with:

```typescript
import type {
  EmailHeaderScanInput,
  LinkScanInput,
  MessageScanInput,
  MessageSource,
  PhoneScanInput,
  QrScanInput,
  ScanKind,
  ScanReason,
  ScanResult,
  ScanStatus,
  ScreenshotAsset,
  ScreenshotScanInput,
  ScreenshotSignalKey,
} from "../domain/scan";
```

- [ ] **Step 2: Add service import for email-header-analysis**

After the `fetchTellows` import line (around line 41), add:

```typescript
import {
  fetchEmailHeaderAnalysis,
  buildEmailHeaderReasons,
  buildEmailHeaderEvidence,
  prepareEmailHeaderInput,
} from "../services/email-header-analysis";
```

- [ ] **Step 3: Add EmailHeaderFlowState type and update AppState**

After the `QrFlowState` type definition (after the `qr:` closing `};` around line 78), add:

```typescript
type EmailHeaderFlowState = {
  status: ScanStatus;
  input: EmailHeaderScanInput;
  error: string | null;
  result: ScanResult | null;
};
```

Then in the `AppState` type, add `emailHeader: EmailHeaderFlowState;` after `qr: QrFlowState;`:

```typescript
type AppState = {
  activeKind: ScanKind;
  lastCompletedKind: ScanKind | null;
  link: LinkFlowState;
  phone: PhoneFlowState;
  screenshot: ScreenshotFlowState;
  message: MessageFlowState;
  qr: QrFlowState;
  emailHeader: EmailHeaderFlowState;
};
```

- [ ] **Step 4: Update AppStateValue with emailHeader flow and actions**

In `AppStateValue`, add after `qrFlow: QrFlowState;`:

```typescript
  emailHeaderFlow: EmailHeaderFlowState;
```

And add the actions after `clearQr: () => void;`:

```typescript
  setEmailHeaderInput: (value: string) => void;
  analyzeEmailHeaderFlow: () => Promise<boolean>;
```

- [ ] **Step 5: Add email-header actions to AppAction union**

In the `AppAction` type, add after `| { type: "CLEAR_QR" };`:

```typescript
  | { type: "SET_EMAIL_HEADER_RAW"; value: string }
  | { type: "SET_EMAIL_HEADER_ERROR"; error: string | null }
  | { type: "SET_EMAIL_HEADER_VALIDATING" }
  | { type: "SET_EMAIL_HEADER_RESULT"; result: ScanResult };
```

- [ ] **Step 6: Add createEmptyEmailHeaderInput helper**

After `createEmptyQrInput()` function, add:

```typescript
function createEmptyEmailHeaderInput(): EmailHeaderScanInput {
  return {
    raw: "",
    validationError: null,
  };
}
```

- [ ] **Step 7: Add emailHeader to initialState**

In `initialState`, add after the `qr` slice:

```typescript
  emailHeader: {
    status: "idle",
    input: createEmptyEmailHeaderInput(),
    error: null,
    result: null,
  },
```

- [ ] **Step 8: Add reducer cases for email-header actions**

In the `reducer` switch, add before the `default:` case:

```typescript
    case "SET_EMAIL_HEADER_RAW": {
      const prepared = action.value.trim()
        ? prepareEmailHeaderInput(action.value)
        : createEmptyEmailHeaderInput();
      return {
        ...state,
        activeKind: "email-header",
        emailHeader: {
          status: getDraftStatus(action.value, prepared.validationError),
          input: { ...prepared, validationError: null },
          error: null,
          result: null,
        },
      };
    }
    case "SET_EMAIL_HEADER_ERROR":
      return {
        ...state,
        emailHeader: {
          ...state.emailHeader,
          status: action.error ? "error" : state.emailHeader.status,
          error: action.error,
        },
      };
    case "SET_EMAIL_HEADER_VALIDATING":
      return {
        ...state,
        activeKind: "email-header",
        emailHeader: { ...state.emailHeader, status: "validating", error: null },
      };
    case "SET_EMAIL_HEADER_RESULT":
      return {
        ...state,
        activeKind: "email-header",
        lastCompletedKind: "email-header",
        emailHeader: { ...state.emailHeader, status: "result", error: null, result: action.result },
      };
```

- [ ] **Step 9: Update currentResult chain**

The `currentResult` expression currently ends with `state.qr.result : null`. Change its final branch:

```typescript
  const currentResult =
    state.lastCompletedKind === "link"
      ? state.link.result
      : state.lastCompletedKind === "phone"
        ? state.phone.result
        : state.lastCompletedKind === "screenshot"
          ? state.screenshot.result
          : state.lastCompletedKind === "message"
            ? state.message.result
            : state.lastCompletedKind === "qr"
              ? state.qr.result
              : state.lastCompletedKind === "email-header"
                ? state.emailHeader.result
                : null;
```

- [ ] **Step 10: Add emailHeaderFlow and actions to useMemo value**

Inside the `useMemo`, add `emailHeaderFlow: state.emailHeader,` alongside the other flow state properties.

Then add `setEmailHeaderInput` and `analyzeEmailHeaderFlow` in the value object:

```typescript
      setEmailHeaderInput: (value) => dispatch({ type: "SET_EMAIL_HEADER_RAW", value }),
      analyzeEmailHeaderFlow: async () => {
        const prepared = prepareEmailHeaderInput(state.emailHeader.input.raw);
        if (prepared.validationError) {
          dispatch({ type: "SET_EMAIL_HEADER_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_EMAIL_HEADER_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const response = await fetchEmailHeaderAnalysis(state.emailHeader.input.raw);
          const reasons = buildEmailHeaderReasons(response);
          const evidence = buildEmailHeaderEvidence(response);
          const risk = deriveRiskFromReasons(reasons, "low");
          const emailHeaderResult: ScanResult = {
            kind: "email-header",
            risk,
            reasons,
            evidence,
            recommendedActions: buildRecommendedActions(risk, "e-mail"),
            headline:
              risk === "high_risk"
                ? "Deze e-mail vertoont sterke phishingsignalen."
                : risk === "suspicious"
                  ? "De headers van deze e-mail verdienen extra aandacht."
                  : risk === "caution"
                    ? "Er zijn lichte signalen in de e-mailheaders gevonden."
                    : "De e-mailheaders zien er normaal uit.",
            summary:
              risk === "low"
                ? "De authenticatieresultaten en afzenderinformatie lijken in orde."
                : "De headerinformatie bevat signalen die regelmatig voorkomen bij phishing of spoofing.",
            createdAt: new Date().toISOString(),
          };
          dispatch({ type: "SET_EMAIL_HEADER_RESULT", result: emailHeaderResult });
          void addScanResult(emailHeaderResult);
          return true;
        } catch {
          dispatch({ type: "SET_EMAIL_HEADER_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
          return false;
        }
      },
```

- [ ] **Step 11: Add `state.emailHeader` to useMemo dependency array**

The current `useMemo` dependency array ends with `...config]`. Add `state.emailHeader`:

```typescript
    [currentResult, state.activeKind, state.lastCompletedKind, state.link, state.phone, state.screenshot, state.message, state.qr, state.emailHeader, config],
```

- [ ] **Step 12: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No errors

- [ ] **Step 13: Commit**

```bash
git add src/state/app-state.tsx
git commit -m "feat: add emailHeader flow slice and analyzeEmailHeaderFlow to app-state"
```

---

### Task 6: Create the email-header-check screen

**Files:**
- Create: `app/email-header-check.tsx`

- [ ] **Step 1: Create the screen**

```typescript
import { useCallback } from "react";
import { BackHandler } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { ValidatingSkeleton } from "../src/components/ValidatingSkeleton";
import { useAppState } from "../src/state/app-state";
import { colors } from "../src/theme/tokens";

function EmailHeaderCheckScreen() {
  const { emailHeaderFlow, setEmailHeaderInput, analyzeEmailHeaderFlow } = useAppState();
  const isValidating = emailHeaderFlow.status === "validating";
  const canAnalyze = !!emailHeaderFlow.input.raw.trim() && !isValidating;

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        router.replace("/");
        return true;
      });
      return () => subscription.remove();
    }, [])
  );

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Controleer nu"
      title="Controleer e-mailheaders"
      description="Plak de volledige e-mailheaders. Je vindt deze in de 'toon origineel' of 'headerinformatie' van je e-mailclient."
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <Box background={colors.secondaryContainer} radius={22} width={44} height={44} align="center" justify="center">
            <Ionicons name="mail-outline" size={22} color={colors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>Headers plakken</Title>
            <Meta color={colors.textSoft}>Kopieer de ruwe e-mailheaders en plak die hieronder.</Meta>
          </Stack>
        </Row>

        <InputField
          label="E-mailheaders"
          placeholder="Plak hier de volledige e-mailheaders (vanaf 'Delivered-To:' of 'Received:')…"
          value={emailHeaderFlow.input.raw}
          onChangeText={setEmailHeaderInput}
          error={emailHeaderFlow.error}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={10000}
        />

        <Stack gap="xs">
          {emailHeaderFlow.status === "error" ? (
            <Button
              variant="ghost"
              icon="refresh-outline"
              onPress={() => setEmailHeaderInput(emailHeaderFlow.input.raw)}
              accessibilityLabel="Probeer opnieuw"
            >
              Probeer opnieuw
            </Button>
          ) : null}
          {isValidating ? <ValidatingSkeleton /> : null}
          <Button
            icon="search"
            disabled={!canAnalyze}
            onPress={async () => {
              if (await analyzeEmailHeaderFlow()) {
                router.push("/result");
              }
            }}
          >
            Controleer headers
          </Button>
        </Stack>
      </Surface>

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="xs">
          <Ionicons name="eye-outline" size={16} color={colors.primary} />
          <Title>Waar we op letten</Title>
        </Row>
        <Stack gap="sm">
          {[
            "SPF-, DKIM- en DMARC-authenticatie",
            "Afwijkend antwoord- of terugkeeradres",
            "Doorstuur via verdachte landen",
            "Bekende bulkverzendtools (X-Mailer)",
          ].map((item) => (
            <Row key={item} gap="xs" align="center">
              <Ionicons name="checkmark" size={14} color={colors.primary} />
              <Body color={colors.textSecondary}>{item}</Body>
            </Row>
          ))}
        </Stack>
      </Surface>
    </Screen>
  );
}

export default function EmailHeaderCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <EmailHeaderCheckScreen />
    </ErrorBoundary>
  );
}
```

- [ ] **Step 2: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add app/email-header-check.tsx
git commit -m "feat: add email-header-check screen"
```

---

### Task 7: Add entry point in the home tab

**Files:**
- Modify: `app/(tabs)/index.tsx`

- [ ] **Step 1: Add the ActionTile for email header check**

In `app/(tabs)/index.tsx`, find the last `<Row gap="md">` block (the one with Screenshot and "Geklikt?"). Replace it with two rows — the existing one and a new one for email headers:

```tsx
            <Row gap="md">
              <ActionTile
                icon="camera-outline"
                title="Screenshot"
                description="Loop door een begeleide checklist"
                onPress={() => router.push("/screenshot-check")}
                accessibilityLabel="Screenshot checken: loop door een begeleide checklist"
                muted
                style={styles.toolHalf}
              />
              <ActionTile
                icon="mail-outline"
                title="E-mailheaders"
                description="Analyseer authenticatie en afzender"
                onPress={() => router.push("/email-header-check")}
                accessibilityLabel="E-mailheaders checken: analyseer SPF, DKIM, DMARC en afzenderinfo"
                muted
                style={styles.toolHalf}
              />
            </Row>
            <Row gap="md">
              <ActionTile
                icon="sparkles-outline"
                title="Geklikt?"
                description="Open noodstappen en officiële hulp"
                onPress={() => router.push("/nood")}
                accessibilityLabel="Al geklikt? Open noodstappen en officiële hulpbronnen"
                warning
                style={styles.toolHalf}
              />
            </Row>
```

- [ ] **Step 2: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No errors

- [ ] **Step 3: Run tests to confirm no regressions**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All tests pass

- [ ] **Step 4: Commit**

```bash
git add app/(tabs)/index.tsx
git commit -m "feat: add email-header-check entry point to home tab"
```

---

### Task 8: Final verification and finish branch

- [ ] **Step 1: Run full test suite**

Run: `npx tsx --test src/services/analysis.test.ts`
Expected: All tests pass

- [ ] **Step 2: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | grep -v "supabase/"`
Expected: No errors

- [ ] **Step 3: Invoke finishing-a-development-branch skill**

Use `superpowers:finishing-a-development-branch` to merge or create PR.
