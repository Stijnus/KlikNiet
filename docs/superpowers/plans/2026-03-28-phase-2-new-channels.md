# Phase 2 — New Scan Channels + Scan History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand KlikNiet from 3 to 5 scan types (adding message and QR analysis), add persistent scan history, and keep every change behind the existing one-pipeline architecture (`ScanReason[] → deriveRiskFromReasons → ScanResult`).

**Architecture:** New analysis services (`message-analysis.ts`, `qr-analysis.ts`) follow the exact pattern of existing services — pure functions, no side effects, same `ScanResult` output shape. App state grows two new flow slices (message, qr) following the existing link/phone/screenshot pattern. Scan history uses AsyncStorage with a 50-record cap. All new screens follow the existing `app/<screen>.tsx` convention with `ErrorBoundary` wrapper.

**Tech Stack:** React Native, Expo Router, `expo-camera` (barcode scanning), `@react-native-async-storage/async-storage` (history persistence), TypeScript strict

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `src/domain/scan.ts` | Modify | Add `"message"` and `"qr"` to `ScanKind`; add `MessageScanInput`, `MessageSource`, `QrScanInput` |
| `src/services/message-analysis.ts` | Create | `prepareMessageInput`, `analyzeMessage` — pure text signal detection |
| `src/services/qr-analysis.ts` | Create | `prepareQrInput`, `analyzeQr` — delegates URL QRs to link analysis |
| `src/services/analysis.test.ts` | Modify | Add 8 message tests + 4 QR tests |
| `src/repositories/examples.ts` | Modify | Add `exampleMessage`, `exampleQrUrl` |
| `src/repositories/scan-history.ts` | Create | AsyncStorage CRUD, 50-record cap |
| `src/state/app-state.tsx` | Modify | Add `MessageFlowState`, `QrFlowState`; update `currentResult`; expose `analyzeMessageFlow`, `analyzeQrFlow` |
| `app.json` | Modify | Add `expo-camera` plugin with Dutch permission strings |
| `app/message-check.tsx` | Create | Multiline text input + source selector |
| `app/qr-check.tsx` | Create | Camera viewfinder + manual paste |
| `app/(tabs)/index.tsx` | Modify | Add "Bericht checken" and "QR-code" tiles |
| `app/result.tsx` | Modify | Extend `flowLabels` for message/qr; add "Scan iets anders" button |
| `app/history.tsx` | Create | Scrollable list of past scan results |

---

## Task 1: Extend domain types (P2-01)

**Files:**
- Modify: `src/domain/scan.ts`

- [ ] **Step 1: Add new types to `src/domain/scan.ts`**

Replace the `ScanKind` line and add new interfaces after the existing `ScreenshotScanInput` interface (before `AlertItem`):

Find:
```typescript
export type ScanKind = "link" | "phone" | "screenshot";
```
Replace with:
```typescript
export type ScanKind = "link" | "phone" | "screenshot" | "message" | "qr";
export type MessageSource = "sms" | "whatsapp" | "email" | "messenger" | "other";
```

Then add after the `ScreenshotScanInput` interface (after line 88):
```typescript
export interface MessageScanInput {
  raw: string;
  source: MessageSource;
  extractedLinks: LinkScanInput[];
  validationError: string | null;
}

export interface QrScanInput {
  raw: string;
  decodedUrl: LinkScanInput | null;
  contentType: "url" | "text" | "wifi" | "vcard" | "other";
  validationError: string | null;
}
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```
Expected: errors in `app/result.tsx` about `flowLabels` not covering `"message"` and `"qr"`. All other files should be clean. This is expected and will be fixed in Task 13.

- [ ] **Step 3: Run tests**

```bash
npm test
```
Expected: 10/10 pass.

- [ ] **Step 4: Commit**

```bash
git add src/domain/scan.ts
git commit -m "feat: add message and qr to ScanKind; add MessageScanInput, QrScanInput, MessageSource types"
```

---

## Task 2: Message analysis service — tests first (P2-14 + P2-02)

**Files:**
- Create: `src/services/message-analysis.ts`
- Modify: `src/services/analysis.test.ts`

- [ ] **Step 1: Write the failing tests — add to `src/services/analysis.test.ts`**

Add these 8 tests at the end of the existing file:

```typescript
import { analyzeMessage, prepareMessageInput } from "./message-analysis";
import { analyzeQr, prepareQrInput } from "./qr-analysis";

// --- Message analysis ---

test("message analysis rejects empty input", () => {
  const input = prepareMessageInput("", "sms");
  assert.ok(input.validationError);
});

test("message analysis returns low risk for a clean neutral message", () => {
  const input = prepareMessageInput("Hallo, hoe gaat het? Tot later.", "sms");
  assert.equal(input.validationError, null);
  const result = analyzeMessage(input);
  assert.equal(result.risk, "low");
  assert.equal(result.kind, "message");
});

test("message analysis detects urgency language as suspicious", () => {
  const input = prepareMessageInput("Uw rekening is geblokkeerd. Handel dringend.", "sms");
  assert.equal(input.validationError, null);
  const result = analyzeMessage(input);
  assert.ok(result.risk === "suspicious" || result.risk === "high_risk");
});

test("message analysis detects credential request as high_risk", () => {
  const input = prepareMessageInput("Geef uw itsme pincode door om uw account te beveiligen.", "whatsapp");
  const result = analyzeMessage(input);
  assert.equal(result.risk, "high_risk");
});

test("message analysis detects payment pressure as high_risk", () => {
  const input = prepareMessageInput("Koop een cadeaukaart van 100 euro en stuur de code door.", "sms");
  const result = analyzeMessage(input);
  assert.equal(result.risk, "high_risk");
});

test("message analysis detects brand impersonation as suspicious", () => {
  const input = prepareMessageInput("Dit is uw bank belfius, er is een probleem met uw account.", "sms");
  const result = analyzeMessage(input);
  assert.ok(result.risk === "suspicious" || result.risk === "high_risk");
});

test("message analysis detects suspicious link embedded in message", () => {
  const input = prepareMessageInput("Klik hier: http://secure-login-belfius-verify.com/account", "sms");
  assert.equal(input.extractedLinks.length, 1);
  const result = analyzeMessage(input);
  assert.ok(result.risk === "suspicious" || result.risk === "high_risk");
});

test("message analysis stacks multiple signals to high_risk", () => {
  const input = prepareMessageInput(
    "Dringend: uw belfius rekening wordt geblokkeerd. Geef uw pincode door via http://secure-login-belfius-verify.com",
    "sms"
  );
  const result = analyzeMessage(input);
  assert.equal(result.risk, "high_risk");
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test 2>&1 | tail -20
```
Expected: errors like "Cannot find module './message-analysis'" or similar import failures.

- [ ] **Step 3: Create `src/services/message-analysis.ts`**

```typescript
import type { LinkScanInput, MessageScanInput, MessageSource, ScanReason, ScanResult } from "../domain/scan";
import { prepareLinkInput, analyzeLink } from "./link-analysis";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";

const URL_REGEX = /https?:\/\/[^\s]+|www\.[^\s]+/gi;

const URGENCY_KEYWORDS = [
  "dringend", "onmiddellijk", "geblokkeerd", "laatste kans",
  "verlopen", "deadline", "nu meteen", "blokkeer", "vervallen",
  "direct actie", "onverwijld",
];

const CREDENTIAL_KEYWORDS = [
  "paswoord", "wachtwoord", "pincode", "pin code", "rekeningnummer",
  "kaartgegevens", "itsme", "beveiligingscode", "verificatiecode",
  "sms-code", "toegangscode",
];

const PAYMENT_KEYWORDS = [
  "overschrijven", "overboeking", "betalen", "cadeaukaart",
  "gift card", "boete", "belasting", "terugstorten", "storting",
  "betaling uitvoeren",
];

const BRAND_KEYWORDS = [
  "belfius", "kbc", "ing ", "bnp paribas", "argenta", "beobank",
  "itsme", "bancontact", "bpost", "belastingdienst",
  "politie", "justitie", "overheid",
];

const GOOD_OFFER_KEYWORDS = [
  "gewonnen", "je hebt gewonnen", "prijs ontvangen", "gratis",
  "terugbetaling", "teruggave", "lotterij", "geld terug", "cash prijs",
];

function extractUrls(text: string): string[] {
  return text.match(URL_REGEX) ?? [];
}

function containsAny(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

export function prepareMessageInput(raw: string, source: MessageSource): MessageScanInput {
  if (!raw.trim()) {
    return { raw, source, extractedLinks: [], validationError: "Plak eerst een berichtinhoud om te controleren." };
  }
  if (raw.trim().length < 10) {
    return { raw, source, extractedLinks: [], validationError: "Het bericht is te kort om zinvol te analyseren." };
  }

  const urls = extractUrls(raw);
  const extractedLinks: LinkScanInput[] = urls.map((url) => prepareLinkInput(url));

  return { raw, source, extractedLinks, validationError: null };
}

export function analyzeMessage(input: MessageScanInput): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  const reasons: ScanReason[] = [];
  const text = input.raw;

  if (containsAny(text, URGENCY_KEYWORDS)) {
    reasons.push({
      id: "urgency_language",
      label: "Druk- of urgentietaal",
      detail: "Het bericht gebruikt urgentie of dreiging om snel handelen af te dwingen — een klassiek phishingpatroon.",
      severity: "suspicious",
    });
  }

  if (containsAny(text, CREDENTIAL_KEYWORDS)) {
    reasons.push({
      id: "credential_request",
      label: "Vraag om inloggegevens of codes",
      detail: "Het bericht vraagt naar wachtwoorden, pincodes of beveiligingscodes. Legitieme organisaties doen dit nooit via bericht.",
      severity: "high_risk",
    });
  }

  if (containsAny(text, PAYMENT_KEYWORDS)) {
    reasons.push({
      id: "payment_pressure",
      label: "Betaaldruk",
      detail: "Het bericht probeert je naar een overboeking, boete of cadeaukaart te sturen.",
      severity: "high_risk",
    });
  }

  if (containsAny(text, BRAND_KEYWORDS)) {
    reasons.push({
      id: "brand_impersonation",
      label: "Bekende naam of autoriteit",
      detail: "Het bericht vermeldt een bank, overheid of bekende dienst. Controleer of het bericht via het echte kanaal is verstuurd.",
      severity: "suspicious",
    });
  }

  if (containsAny(text, GOOD_OFFER_KEYWORDS)) {
    reasons.push({
      id: "too_good_offer",
      label: "Te mooi om waar te zijn",
      detail: "Onverwachte prijzen, terugbetalingen of gratis aanbiedingen zijn een veelgebruikte lokvogel.",
      severity: "suspicious",
    });
  }

  const validLinks = input.extractedLinks.filter((l) => !l.validationError);
  if (validLinks.length > 0) {
    try {
      const linkResults = validLinks.map((l) => analyzeLink(l));
      const riskyLinks = linkResults.filter((r) => r.risk === "high_risk" || r.risk === "suspicious");
      if (riskyLinks.length > 0) {
        reasons.push({
          id: "suspicious_links",
          label: "Verdachte link(s) in bericht",
          detail: `Het bericht bevat ${riskyLinks.length} verdachte link(s) die apart als risicovol zijn beoordeeld.`,
          severity: riskyLinks.some((r) => r.risk === "high_risk") ? "high_risk" : "suspicious",
        });
      }
    } catch {
      // link analysis errors don't block message analysis
    }
  }

  if (reasons.length === 0) {
    reasons.push({
      id: "neutral_message",
      label: "Geen directe phishingpatronen gevonden",
      detail: "De tekst bevat geen directe alarmsignalen, maar controleer altijd afzender en context.",
      severity: "low",
    });
  }

  const risk = deriveRiskFromReasons(reasons, "low");

  const sourceLabels: Record<MessageSource, string> = {
    sms: "sms",
    whatsapp: "WhatsApp-bericht",
    email: "e-mail",
    messenger: "Messenger-bericht",
    other: "bericht",
  };

  return {
    kind: "message",
    risk,
    headline:
      risk === "high_risk" ? "Dit bericht lijkt sterk op phishing." :
      risk === "suspicious" ? "Dit bericht verdient extra wantrouwen." :
      risk === "caution" ? "Controleer dit bericht zorgvuldig." :
      "We zien weinig directe alarmsignalen in dit bericht.",
    summary:
      risk === "low"
        ? "De tekst bevat geen directe phishingpatronen, maar blijf alert op afzender en context."
        : "De inhoud van dit bericht bevat patronen die vaak voorkomen bij oplichting of phishing.",
    reasons,
    recommendedActions: buildRecommendedActions(risk, sourceLabels[input.source]),
    evidence: [
      { label: "Kanaal", value: sourceLabels[input.source] },
      { label: "Links gevonden", value: String(input.extractedLinks.length) },
      { label: "Tekst (begin)", value: text.slice(0, 80) + (text.length > 80 ? "…" : "") },
    ],
    createdAt: new Date().toISOString(),
  };
}
```

- [ ] **Step 4: Run tests**

```bash
npm test
```
Expected: the 8 new message tests pass, but QR tests still fail (module not found). That's fine — QR tests will pass after Task 3. All 10 original tests still pass.

- [ ] **Step 5: Commit**

```bash
git add src/services/message-analysis.ts src/services/analysis.test.ts
git commit -m "feat: add message analysis service with 8 passing tests (prepareMessageInput, analyzeMessage)"
```

---

## Task 3: QR analysis service — tests first (P2-15 + P2-03)

**Files:**
- Create: `src/services/qr-analysis.ts`
- (tests already written in Task 2 step 1)

- [ ] **Step 1: Confirm QR tests are already in the test file**

```bash
grep -n "analyzeQr\|prepareQrInput" src/services/analysis.test.ts
```
Expected: lines found (added in Task 2).

- [ ] **Step 2: Create `src/services/qr-analysis.ts`**

```typescript
import type { QrScanInput, ScanResult } from "../domain/scan";
import { prepareLinkInput, analyzeLink } from "./link-analysis";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";

export function prepareQrInput(raw: string): QrScanInput {
  const trimmed = raw.trim();

  if (!trimmed) {
    return { raw, decodedUrl: null, contentType: "other", validationError: "Geen QR-inhoud ontvangen." };
  }

  if (/^WIFI:/i.test(trimmed)) {
    return { raw, decodedUrl: null, contentType: "wifi", validationError: null };
  }

  if (/^BEGIN:VCARD/i.test(trimmed)) {
    return { raw, decodedUrl: null, contentType: "vcard", validationError: null };
  }

  if (/^https?:\/\//i.test(trimmed) || /^www\./i.test(trimmed)) {
    const link = prepareLinkInput(trimmed);
    return { raw, decodedUrl: link, contentType: "url", validationError: link.validationError };
  }

  // Try parsing as implicit URL (e.g. "example.com/path")
  if (trimmed.includes(".") && !trimmed.includes(" ")) {
    const link = prepareLinkInput(trimmed);
    if (!link.validationError) {
      return { raw, decodedUrl: link, contentType: "url", validationError: null };
    }
  }

  return { raw, decodedUrl: null, contentType: "text", validationError: null };
}

export function analyzeQr(input: QrScanInput): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  if (input.contentType === "url" && input.decodedUrl) {
    if (input.decodedUrl.validationError) {
      const reasons = [
        {
          id: "unreadable_url",
          label: "QR-link kon niet worden gelezen",
          detail: "De URL in de QR-code kon niet worden geanalyseerd. Wees voorzichtig met onleesbare links.",
          severity: "suspicious" as const,
        },
      ];
      return {
        kind: "qr",
        risk: "suspicious",
        headline: "Deze QR-code bevat een onleesbare link.",
        summary: "De URL kon niet volledig worden geparsed. Scan de QR-code niet opnieuw zonder verificatie.",
        reasons,
        recommendedActions: buildRecommendedActions("suspicious", "QR-link"),
        evidence: [{ label: "Inhoud (begin)", value: input.raw.slice(0, 80) }],
        createdAt: new Date().toISOString(),
      };
    }

    const linkResult = analyzeLink(input.decodedUrl);
    return {
      ...linkResult,
      kind: "qr",
      evidence: [{ label: "QR-type", value: "URL" }, ...linkResult.evidence],
    };
  }

  const contentLabels: Record<QrScanInput["contentType"], string> = {
    wifi: "WiFi-netwerk",
    vcard: "Contactkaart (vCard)",
    text: "Platte tekst",
    other: "Onbekend formaat",
    url: "URL",
  };

  return {
    kind: "qr",
    risk: "low",
    headline: "Deze QR-code bevat geen link.",
    summary: `De QR-code bevat ${contentLabels[input.contentType].toLowerCase()} — geen URL om te analyseren.`,
    reasons: [
      {
        id: "non_url_qr",
        label: `QR bevat ${contentLabels[input.contentType].toLowerCase()}`,
        detail: "De QR-code bevat geen URL, dus er is geen linkanalyse uitgevoerd. Controleer de inhoud zelf.",
        severity: "low",
      },
    ],
    recommendedActions: buildRecommendedActions("low", "QR-inhoud"),
    evidence: [
      { label: "QR-type", value: contentLabels[input.contentType] },
      { label: "Inhoud (begin)", value: input.raw.slice(0, 80) + (input.raw.length > 80 ? "…" : "") },
    ],
    createdAt: new Date().toISOString(),
  };
}
```

Now add the 4 QR tests to `src/services/analysis.test.ts` (after the message tests):

```typescript
// --- QR analysis ---

test("qr analysis delegates URL QR to link analysis and returns qr kind", () => {
  const input = prepareQrInput("https://bit.ly/suspicious-qr");
  assert.equal(input.contentType, "url");
  const result = analyzeQr(input);
  assert.equal(result.kind, "qr");
  assert.ok(result.risk === "suspicious" || result.risk === "high_risk");
});

test("qr analysis returns low risk informational result for wifi QR", () => {
  const input = prepareQrInput("WIFI:S:MyNetwork;T:WPA;P:password123;;");
  assert.equal(input.contentType, "wifi");
  const result = analyzeQr(input);
  assert.equal(result.risk, "low");
  assert.equal(result.kind, "qr");
});

test("qr analysis rejects empty content", () => {
  const input = prepareQrInput("");
  assert.ok(input.validationError);
});

test("qr analysis returns suspicious for URL QR with unreadable link", () => {
  const input = prepareQrInput("https://bad url with spaces");
  assert.equal(input.contentType, "url");
  assert.ok(input.decodedUrl?.validationError);
  const result = analyzeQr(input);
  assert.equal(result.risk, "suspicious");
});
```

- [ ] **Step 3: Run all tests**

```bash
npm test
```
Expected: all 22 tests pass (10 original + 8 message + 4 QR).

- [ ] **Step 4: Commit**

```bash
git add src/services/qr-analysis.ts src/services/analysis.test.ts
git commit -m "feat: add QR analysis service with 4 passing tests (prepareQrInput, analyzeQr)"
```

---

## Task 4: Add example inputs (P2-16)

**Files:**
- Modify: `src/repositories/examples.ts`

- [ ] **Step 1: Add message and QR examples**

Replace full content of `src/repositories/examples.ts`:

```typescript
export const exampleLink = "http://secure-login-belfius-verify.com";
export const examplePhoneNumber = "+44 7700 900123";
export const exampleMessage =
  "Dringend: uw Belfius rekening is tijdelijk geblokkeerd. Bevestig uw identiteit via http://secure-login-belfius-verify.com/verify anders wordt uw rekening permanent gesloten.";
export const exampleQrUrl = "http://secure-login-belfius-verify.com";
```

- [ ] **Step 2: Run typecheck + tests**

```bash
npm run typecheck && npm test
```
Expected: clean + 22/22 pass.

- [ ] **Step 3: Commit**

```bash
git add src/repositories/examples.ts
git commit -m "feat: add exampleMessage and exampleQrUrl to examples repository"
```

---

## Task 5: Install dependencies (P2-13)

**Files:**
- `package.json` (via npm install)
- `app.json`

- [ ] **Step 1: Install expo-camera and async-storage**

```bash
npx expo install expo-camera @react-native-async-storage/async-storage
```
Expected: packages added to `package.json` dependencies, `package-lock.json` updated.

- [ ] **Step 2: Add expo-camera plugin to `app.json`**

In `app.json`, find the `"plugins"` array and add the expo-camera entry:

```json
    "plugins": [
      "expo-router",
      "expo-asset",
      [
        "expo-image-picker",
        {
          "photosPermission": "KlikNiet gebruikt je fotobibliotheek om screenshots te controleren op phishingkenmerken.",
          "cameraPermission": "KlikNiet gebruikt je camera om een foto te maken van een verdacht bericht of scherm."
        }
      ],
      [
        "expo-camera",
        {
          "cameraPermission": "KlikNiet gebruikt je camera om QR-codes te scannen op verdachte links."
        }
      ]
    ],
```

Also add the camera QR permission to the iOS `infoPlist` — add inside the existing `"infoPlist"` object:
```json
"NSCameraUsageDescription": "KlikNiet gebruikt je camera om foto's te maken en QR-codes te scannen."
```
(Replace the existing `NSCameraUsageDescription` line with this updated Dutch text.)

- [ ] **Step 3: Run typecheck**

```bash
npm run typecheck
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json app.json
git commit -m "feat: install expo-camera and async-storage; add expo-camera plugin to app.json"
```

---

## Task 6: Extend app state with message + QR flows (P2-04 + P2-08)

**Files:**
- Modify: `src/state/app-state.tsx`

This is the largest state change. Follow the existing pattern exactly — `LinkFlowState` is the template.

- [ ] **Step 1: Add imports and new types at the top of `src/state/app-state.tsx`**

Add to the existing import from `"../domain/scan"`:
```typescript
import type {
  LinkScanInput,
  MessageScanInput,
  MessageSource,
  PhoneScanInput,
  QrScanInput,
  ScanKind,
  ScanResult,
  ScanStatus,
  ScreenshotAsset,
  ScreenshotScanInput,
  ScreenshotSignalKey,
} from "../domain/scan";
```

Add imports for the new analysis functions after the existing service imports:
```typescript
import { prepareMessageInput, analyzeMessage } from "../services/message-analysis";
import { prepareQrInput, analyzeQr } from "../services/qr-analysis";
import { exampleMessage, exampleQrUrl } from "../repositories/examples";
```

- [ ] **Step 2: Add `MessageFlowState` and `QrFlowState` type definitions**

After the existing `ScreenshotFlowState` type, add:

```typescript
type MessageFlowState = {
  status: ScanStatus;
  input: MessageScanInput;
  error: string | null;
  result: ScanResult | null;
};

type QrFlowState = {
  status: ScanStatus;
  input: QrScanInput;
  error: string | null;
  result: ScanResult | null;
};
```

- [ ] **Step 3: Extend `AppState` to include message and qr**

Find:
```typescript
type AppState = {
  activeKind: ScanKind;
  lastCompletedKind: ScanKind | null;
  link: LinkFlowState;
  phone: PhoneFlowState;
  screenshot: ScreenshotFlowState;
};
```
Replace with:
```typescript
type AppState = {
  activeKind: ScanKind;
  lastCompletedKind: ScanKind | null;
  link: LinkFlowState;
  phone: PhoneFlowState;
  screenshot: ScreenshotFlowState;
  message: MessageFlowState;
  qr: QrFlowState;
};
```

- [ ] **Step 4: Extend `AppStateValue` to expose new flows and actions**

Add to `AppStateValue` after `screenshotFlow`:
```typescript
  messageFlow: MessageFlowState;
  qrFlow: QrFlowState;
  setMessageInput: (value: string) => void;
  setMessageSource: (source: MessageSource) => void;
  loadExampleMessage: () => void;
  analyzeMessageFlow: () => Promise<boolean>;
  setQrInput: (value: string) => void;
  loadExampleQrUrl: () => void;
  analyzeQrFlow: () => Promise<boolean>;
  clearQr: () => void;
```

- [ ] **Step 5: Extend `AppAction` union**

Add to the `AppAction` union:
```typescript
  | { type: "SET_MESSAGE_RAW"; value: string }
  | { type: "SET_MESSAGE_SOURCE"; source: MessageSource }
  | { type: "SET_MESSAGE_ERROR"; error: string | null }
  | { type: "SET_MESSAGE_VALIDATING" }
  | { type: "SET_MESSAGE_RESULT"; result: ScanResult }
  | { type: "SET_QR_RAW"; value: string }
  | { type: "SET_QR_ERROR"; error: string | null }
  | { type: "SET_QR_VALIDATING" }
  | { type: "SET_QR_RESULT"; result: ScanResult }
  | { type: "CLEAR_QR" }
```

- [ ] **Step 6: Add factory functions for empty inputs**

After `createEmptyScreenshotInput`, add:

```typescript
function createEmptyMessageInput(): MessageScanInput {
  return {
    raw: "",
    source: "sms",
    extractedLinks: [],
    validationError: null,
  };
}

function createEmptyQrInput(): QrScanInput {
  return {
    raw: "",
    decodedUrl: null,
    contentType: "other",
    validationError: null,
  };
}
```

- [ ] **Step 7: Add message and qr to `initialState`**

Find the `initialState` object and add:
```typescript
  message: {
    status: "idle",
    input: createEmptyMessageInput(),
    error: null,
    result: null,
  },
  qr: {
    status: "idle",
    input: createEmptyQrInput(),
    error: null,
    result: null,
  },
```

- [ ] **Step 8: Add reducer cases for message and qr**

Before the `default:` case in the reducer, add:

```typescript
    case "SET_MESSAGE_RAW": {
      const source = state.message.input.source;
      const prepared = action.value.trim()
        ? prepareMessageInput(action.value, source)
        : createEmptyMessageInput();
      return {
        ...state,
        activeKind: "message",
        message: {
          status: getDraftStatus(action.value, prepared.validationError),
          input: { ...prepared, validationError: null },
          error: null,
          result: null,
        },
      };
    }
    case "SET_MESSAGE_SOURCE":
      return {
        ...state,
        message: {
          ...state.message,
          input: { ...state.message.input, source: action.source },
        },
      };
    case "SET_MESSAGE_ERROR":
      return {
        ...state,
        message: {
          ...state.message,
          status: action.error ? "error" : state.message.status,
          error: action.error,
        },
      };
    case "SET_MESSAGE_VALIDATING":
      return {
        ...state,
        activeKind: "message",
        message: { ...state.message, status: "validating", error: null },
      };
    case "SET_MESSAGE_RESULT":
      return {
        ...state,
        activeKind: "message",
        lastCompletedKind: "message",
        message: { ...state.message, status: "result", error: null, result: action.result },
      };
    case "SET_QR_RAW": {
      const prepared = action.value.trim()
        ? prepareQrInput(action.value)
        : createEmptyQrInput();
      return {
        ...state,
        activeKind: "qr",
        qr: {
          status: getDraftStatus(action.value, prepared.validationError),
          input: { ...prepared, validationError: null },
          error: null,
          result: null,
        },
      };
    }
    case "SET_QR_ERROR":
      return {
        ...state,
        qr: {
          ...state.qr,
          status: action.error ? "error" : state.qr.status,
          error: action.error,
        },
      };
    case "SET_QR_VALIDATING":
      return {
        ...state,
        activeKind: "qr",
        qr: { ...state.qr, status: "validating", error: null },
      };
    case "SET_QR_RESULT":
      return {
        ...state,
        activeKind: "qr",
        lastCompletedKind: "qr",
        qr: { ...state.qr, status: "result", error: null, result: action.result },
      };
    case "CLEAR_QR":
      return {
        ...state,
        qr: { status: "idle", input: createEmptyQrInput(), error: null, result: null },
      };
```

- [ ] **Step 9: Update `currentResult` derivation (P2-08)**

Find:
```typescript
  const currentResult =
    state.lastCompletedKind === "link"
      ? state.link.result
      : state.lastCompletedKind === "phone"
        ? state.phone.result
        : state.lastCompletedKind === "screenshot"
          ? state.screenshot.result
          : null;
```
Replace with:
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
              : null;
```

- [ ] **Step 10: Add new flow values and actions to the `useMemo` value**

In the `useMemo` value object, add after `screenshotFlow`:

```typescript
      messageFlow: state.message,
      qrFlow: state.qr,
      setMessageInput: (value) => dispatch({ type: "SET_MESSAGE_RAW", value }),
      setMessageSource: (source) => dispatch({ type: "SET_MESSAGE_SOURCE", source }),
      loadExampleMessage: () => dispatch({ type: "SET_MESSAGE_RAW", value: exampleMessage }),
      analyzeMessageFlow: async () => {
        const prepared = prepareMessageInput(state.message.input.raw, state.message.input.source);
        if (prepared.validationError) {
          dispatch({ type: "SET_MESSAGE_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_MESSAGE_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          dispatch({ type: "SET_MESSAGE_RESULT", result: analyzeMessage(prepared) });
          return true;
        } catch {
          dispatch({ type: "SET_MESSAGE_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
          return false;
        }
      },
      setQrInput: (value) => dispatch({ type: "SET_QR_RAW", value }),
      loadExampleQrUrl: () => dispatch({ type: "SET_QR_RAW", value: exampleQrUrl }),
      analyzeQrFlow: async () => {
        const prepared = prepareQrInput(state.qr.input.raw);
        if (prepared.validationError) {
          dispatch({ type: "SET_QR_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_QR_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          dispatch({ type: "SET_QR_RESULT", result: analyzeQr(prepared) });
          return true;
        } catch {
          dispatch({ type: "SET_QR_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
          return false;
        }
      },
      clearQr: () => dispatch({ type: "CLEAR_QR" }),
```

Also update the `useMemo` dependency array to include `state.message` and `state.qr`:
```typescript
    [currentResult, state.activeKind, state.lastCompletedKind, state.link, state.phone, state.screenshot, state.message, state.qr],
```

- [ ] **Step 11: Run typecheck**

```bash
npm run typecheck
```
Expected: errors only in `app/result.tsx` about `flowLabels` (will be fixed in Task 13). No errors in `app-state.tsx`.

- [ ] **Step 12: Run tests**

```bash
npm test
```
Expected: 22/22 pass.

- [ ] **Step 13: Commit**

```bash
git add src/state/app-state.tsx
git commit -m "feat: add message and qr flow slices to app state; update currentResult derivation"
```

---

## Task 7: Scan history repository (P2-09)

**Files:**
- Create: `src/repositories/scan-history.ts`

- [ ] **Step 1: Create `src/repositories/scan-history.ts`**

```typescript
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ScanResult } from "../domain/scan";

const HISTORY_KEY = "@klikniet/scan-history";
const MAX_RECORDS = 50;

export async function getScanHistory(): Promise<ScanResult[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as ScanResult[];
  } catch {
    return [];
  }
}

export async function addScanResult(result: ScanResult): Promise<void> {
  try {
    const existing = await getScanHistory();
    const updated = [result, ...existing].slice(0, MAX_RECORDS);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Storage errors are non-fatal — silently ignore
  }
}

export async function clearScanHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(HISTORY_KEY);
  } catch {
    // Storage errors are non-fatal — silently ignore
  }
}
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add src/repositories/scan-history.ts
git commit -m "feat: add scan history repository with AsyncStorage persistence (50-record cap)"
```

---

## Task 8: Auto-save scan results to history (P2-12)

**Files:**
- Modify: `src/state/app-state.tsx`

After each `SET_*_RESULT` dispatch in the `useMemo` value, call `addScanResult`. This keeps history in sync without the UI needing to know about it.

- [ ] **Step 1: Import `addScanResult` in `src/state/app-state.tsx`**

Add to the imports at the top:
```typescript
import { addScanResult } from "../repositories/scan-history";
```

- [ ] **Step 2: Call `addScanResult` after each flow result dispatch**

In `analyzeLinkFlow`, after `dispatch({ type: "SET_LINK_RESULT", result: analyzeLink(prepared) })`:
```typescript
          const linkResult = analyzeLink(prepared);
          dispatch({ type: "SET_LINK_RESULT", result: linkResult });
          void addScanResult(linkResult);
          return true;
```

In `analyzePhoneFlow`, after the phone result dispatch:
```typescript
          const phoneResult = analyzePhone(prepared);
          dispatch({ type: "SET_PHONE_RESULT", result: phoneResult });
          void addScanResult(phoneResult);
          return true;
```

In `analyzeScreenshotFlow`, after the screenshot result dispatch:
```typescript
          const screenshotResult = analyzeScreenshotChecklist(state.screenshot.input);
          dispatch({ type: "SET_SCREENSHOT_RESULT", result: screenshotResult });
          void addScanResult(screenshotResult);
          return true;
```

In `analyzeMessageFlow`, after the message result dispatch:
```typescript
          const messageResult = analyzeMessage(prepared);
          dispatch({ type: "SET_MESSAGE_RESULT", result: messageResult });
          void addScanResult(messageResult);
          return true;
```

In `analyzeQrFlow`, after the qr result dispatch:
```typescript
          const qrResult = analyzeQr(prepared);
          dispatch({ type: "SET_QR_RESULT", result: qrResult });
          void addScanResult(qrResult);
          return true;
```

- [ ] **Step 3: Run typecheck + tests**

```bash
npm run typecheck && npm test
```
Expected: clean + 22/22 pass.

- [ ] **Step 4: Commit**

```bash
git add src/state/app-state.tsx
git commit -m "feat: auto-save scan results to history after each analysis"
```

---

## Task 9: Message check screen (P2-05)

**Files:**
- Create: `app/message-check.tsx`

- [ ] **Step 1: Create `app/message-check.tsx`**

```typescript
import { useCallback, useState } from "react";
import { ActivityIndicator, BackHandler, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Label, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { useAppState } from "../src/state/app-state";
import { colors, radii, spacing } from "../src/theme/tokens";
import type { MessageSource } from "../src/domain/scan";

const SOURCE_OPTIONS: { value: MessageSource; label: string; icon: string }[] = [
  { value: "sms", label: "SMS", icon: "chatbubble-outline" },
  { value: "whatsapp", label: "WhatsApp", icon: "logo-whatsapp" },
  { value: "email", label: "E-mail", icon: "mail-outline" },
  { value: "messenger", label: "Messenger", icon: "chatbubbles-outline" },
  { value: "other", label: "Anders", icon: "ellipsis-horizontal-outline" },
];

function MessageCheckScreen() {
  const { messageFlow, setMessageInput, setMessageSource, loadExampleMessage, analyzeMessageFlow } = useAppState();
  const isValidating = messageFlow.status === "validating";
  const canAnalyze = !!messageFlow.input.raw.trim() && !isValidating;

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
      title="Controleer een bericht"
      description="Plak de tekst van een verdacht SMS, WhatsApp-bericht of e-mail. Wij analyseren de inhoud op phishingpatronen."
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <Box background={colors.secondaryContainer} radius={22} width={44} height={44} align="center" justify="center">
            <Ionicons name="chatbubble-outline" size={22} color={colors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>Bericht plakken</Title>
            <Meta color={colors.textSoft}>Kopieer de volledige berichttekst en plak die hieronder.</Meta>
          </Stack>
        </Row>

        <Stack gap="sm">
          <Label color={colors.textSoft}>Kanaal</Label>
          <Row gap="xs" style={styles.sourceRow}>
            {SOURCE_OPTIONS.map((opt) => {
              const active = messageFlow.input.source === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => setMessageSource(opt.value)}
                  accessibilityRole="button"
                  accessibilityLabel={`Kanaal: ${opt.label}`}
                  style={[styles.sourceChip, active && styles.sourceChipActive]}
                >
                  <Meta color={active ? colors.primary : colors.textSoft}>{opt.label}</Meta>
                </TouchableOpacity>
              );
            })}
          </Row>
        </Stack>

        <InputField
          label="Berichttekst"
          placeholder="Plak hier de volledige tekst van het verdachte bericht…"
          value={messageFlow.input.raw}
          onChangeText={setMessageInput}
          error={messageFlow.error}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={4000}
        />

        <Stack gap="xs">
          <Button variant="ghost" onPress={loadExampleMessage}>
            Gebruik voorbeeldbericht
          </Button>
          {isValidating ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ alignSelf: "center", marginVertical: 8 }} />
          ) : null}
          <Button
            icon="search"
            disabled={!canAnalyze}
            onPress={async () => {
              if (await analyzeMessageFlow()) {
                router.push("/result");
              }
            }}
          >
            Analyseer bericht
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
            "Druk- en urgentietaal",
            "Vragen om codes, wachtwoorden of betalingen",
            "Imitatie van banken, overheid of itsme",
            "Verdachte links in de berichttekst",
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

const styles = StyleSheet.create({
  sourceRow: {
    flexWrap: "wrap",
  },
  sourceChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHigh,
  },
  sourceChipActive: {
    backgroundColor: colors.secondaryContainer,
  },
});

export default function MessageCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <MessageCheckScreen />
    </ErrorBoundary>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```
Expected: no errors in this file. Still the `result.tsx` flowLabels error from Task 1.

- [ ] **Step 3: Commit**

```bash
git add app/message-check.tsx
git commit -m "feat: add message check screen with source selector and multiline text input"
```

---

## Task 10: QR check screen (P2-06)

**Files:**
- Create: `app/qr-check.tsx`

- [ ] **Step 1: Create `app/qr-check.tsx`**

```typescript
import { useCallback, useState } from "react";
import { ActivityIndicator, BackHandler, StyleSheet } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { useAppState } from "../src/state/app-state";
import { colors, radii, spacing } from "../src/theme/tokens";

function QrCheckScreen() {
  const { qrFlow, setQrInput, loadExampleQrUrl, analyzeQrFlow, clearQr } = useAppState();
  const [permission, requestPermission] = useCameraPermissions();
  const [showCamera, setShowCamera] = useState(false);
  const isValidating = qrFlow.status === "validating";
  const canAnalyze = !!qrFlow.input.raw.trim() && !isValidating;

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        if (showCamera) {
          setShowCamera(false);
          return true;
        }
        router.replace("/");
        return true;
      });
      return () => subscription.remove();
    }, [showCamera])
  );

  const handleScanQr = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) return;
    }
    setShowCamera(true);
  };

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Controleer nu"
      title="Controleer een QR-code"
      description="Scan een QR-code met de camera of plak de inhoud handmatig. Verdachte links worden volledig geanalyseerd."
    >
      {showCamera ? (
        <Surface tone="default" variant="panel" gap="md">
          <CameraView
            style={styles.camera}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={(scanned) => {
              setShowCamera(false);
              setQrInput(scanned.data);
            }}
          />
          <Button variant="ghost" onPress={() => setShowCamera(false)}>
            Annuleren
          </Button>
        </Surface>
      ) : (
        <Surface tone="default" variant="editorial" gap="md">
          <Row gap="sm">
            <Box background={colors.secondaryContainer} radius={22} width={44} height={44} align="center" justify="center">
              <Ionicons name="qr-code-outline" size={22} color={colors.primary} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>QR-code scannen of plakken</Title>
              <Meta color={colors.textSoft}>Scan met camera of plak de gedecodeerde inhoud hieronder.</Meta>
            </Stack>
          </Row>

          <Button variant="secondary" icon="camera-outline" onPress={handleScanQr}>
            Scan QR-code met camera
          </Button>

          {!permission?.granted && permission?.canAskAgain === false ? (
            <Meta color={colors.danger}>
              Cameratoegang is permanent geweigerd. Ga naar Instellingen om dit te wijzigen.
            </Meta>
          ) : null}

          <InputField
            label="Of plak QR-inhoud"
            placeholder="https://voorbeeld.be of andere QR-inhoud"
            value={qrFlow.input.raw}
            onChangeText={setQrInput}
            error={qrFlow.error}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={2048}
          />

          <Stack gap="xs">
            <Button variant="ghost" onPress={loadExampleQrUrl}>
              Gebruik voorbeeld QR-inhoud
            </Button>
            {isValidating ? (
              <ActivityIndicator size="small" color={colors.primary} style={{ alignSelf: "center", marginVertical: 8 }} />
            ) : null}
            <Button
              icon="search"
              disabled={!canAnalyze}
              onPress={async () => {
                if (await analyzeQrFlow()) {
                  router.push("/result");
                }
              }}
            >
              Analyseer QR-code
            </Button>
          </Stack>
        </Surface>
      )}

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="xs">
          <Ionicons name="eye-outline" size={16} color={colors.primary} />
          <Title>Wat we controleren</Title>
        </Row>
        <Stack gap="sm">
          {[
            "Als de QR een link bevat: volledige linkanalyse",
            "WiFi- en vCard-QR's worden herkend maar bevatten geen link",
            "Onleesbare of verdacht gevormde QR-inhoud",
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

const styles = StyleSheet.create({
  camera: {
    width: "100%",
    height: 280,
    borderRadius: radii.lg,
    overflow: "hidden",
    backgroundColor: colors.surfaceContainerHigh,
  },
});

export default function QrCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <QrCheckScreen />
    </ErrorBoundary>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```
Expected: no errors in this file.

- [ ] **Step 3: Commit**

```bash
git add app/qr-check.tsx
git commit -m "feat: add QR check screen with camera barcode scanning and manual paste"
```

---

## Task 11: Update home screen with new ActionTiles (P2-07)

**Files:**
- Modify: `app/(tabs)/index.tsx`

The current tools grid has 4 tiles in a 2×2 layout. We're adding 2 more (message + QR), giving us a 2×3 grid.

- [ ] **Step 1: Update `app/(tabs)/index.tsx`**

Find the tools grid section (the two `<Row gap="md">` blocks inside "Essentiële tools") and replace with:

```typescript
        <Stack gap="md">
          <Headline>Essentiële tools</Headline>
          <Stack gap="md">
            <Row gap="md">
              <ActionTile
                icon="link-outline"
                title="Link checken"
                description="Plak een URL en controleer de structuur"
                onPress={() => router.push("/link-check")}
                accessibilityLabel="Link checken: controleer een verdachte URL"
                style={styles.toolWide}
              />
              <ActionTile
                icon="keypad-outline"
                title="Nummer"
                onPress={() => router.push("/number-check")}
                accessibilityLabel="Nummer checken: controleer een verdacht telefoonnummer"
                compact
                muted
                style={styles.toolSlim}
              />
            </Row>
            <Row gap="md">
              <ActionTile
                icon="chatbubble-outline"
                title="Bericht"
                description="Analyseer een SMS of chat"
                onPress={() => router.push("/message-check")}
                accessibilityLabel="Bericht checken: analyseer een verdacht SMS of chatbericht"
                muted
                style={styles.toolHalf}
              />
              <ActionTile
                icon="qr-code-outline"
                title="QR-code"
                description="Scan of plak QR-inhoud"
                onPress={() => router.push("/qr-check")}
                accessibilityLabel="QR-code checken: scan of analyseer een verdachte QR-code"
                muted
                style={styles.toolHalf}
              />
            </Row>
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
                icon="sparkles-outline"
                title="Geklikt?"
                description="Open noodstappen en officiële hulp"
                onPress={() => router.push("/nood")}
                accessibilityLabel="Al geklikt? Open noodstappen en officiële hulpbronnen"
                warning
                style={styles.toolHalf}
              />
            </Row>
          </Stack>
        </Stack>
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add "app/(tabs)/index.tsx"
git commit -m "feat: add Bericht and QR-code ActionTiles to home screen tools grid"
```

---

## Task 12: Update result screen (P2-11 + fix flowLabels)

**Files:**
- Modify: `app/result.tsx`

Two changes: extend `flowLabels` for the new kinds (fixes the typecheck error from Task 1), and add a "Scan iets anders" secondary button.

- [ ] **Step 1: Update `app/result.tsx`**

Find:
```typescript
const flowLabels = {
  link: "Linkscan",
  phone: "Nummercheck",
  screenshot: "Screenshotcheck",
};
```
Replace with:
```typescript
const flowLabels: Record<import("../src/domain/scan").ScanKind, string> = {
  link: "Linkscan",
  phone: "Nummercheck",
  screenshot: "Screenshotcheck",
  message: "Berichtcheck",
  qr: "QR-check",
};
```

Find the bottom `<Stack gap="xs">` with the action buttons:
```typescript
      <Stack gap="xs">
        {requiresEmergency ? (
          <Button variant={currentResult.risk === "high_risk" ? "danger" : "primary"} onPress={() => router.push("/nood")}>
            Open noodstappen
          </Button>
        ) : (
          <Button onPress={() => router.replace("/")}>Terug naar home</Button>
        )}
        {emergencyActions.length > 0 ? (
          <Button variant="ghost" onPress={() => router.push("/nood")}>
            Officiële hulpkanalen
          </Button>
        ) : null}
      </Stack>
```
Replace with:
```typescript
      <Stack gap="xs">
        {requiresEmergency ? (
          <Button variant={currentResult.risk === "high_risk" ? "danger" : "primary"} onPress={() => router.push("/nood")}>
            Open noodstappen
          </Button>
        ) : (
          <Button onPress={() => router.replace("/")}>Terug naar home</Button>
        )}
        <Button variant="secondary" onPress={() => router.replace("/")}>
          Scan iets anders
        </Button>
        {emergencyActions.length > 0 ? (
          <Button variant="ghost" onPress={() => router.push("/nood")}>
            Officiële hulpkanalen
          </Button>
        ) : null}
      </Stack>
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```
Expected: **clean** — the `flowLabels` error from Task 1 is now resolved.

- [ ] **Step 3: Run tests**

```bash
npm test
```
Expected: 22/22 pass.

- [ ] **Step 4: Commit**

```bash
git add app/result.tsx
git commit -m "feat: extend result screen flowLabels for message/qr; add 'Scan iets anders' button"
```

---

## Task 13: Scan history screen (P2-10)

**Files:**
- Create: `app/history.tsx`

- [ ] **Step 1: Create `app/history.tsx`**

```typescript
import { useEffect, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { RiskBadge } from "../src/components/RiskBadge";
import { getScanHistory } from "../src/repositories/scan-history";
import { colors, layout, radii, spacing } from "../src/theme/tokens";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Headline, Label, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import type { ScanResult } from "../src/domain/scan";

const KIND_ICONS: Record<ScanResult["kind"], string> = {
  link: "link-outline",
  phone: "keypad-outline",
  screenshot: "camera-outline",
  message: "chatbubble-outline",
  qr: "qr-code-outline",
};

const KIND_LABELS: Record<ScanResult["kind"], string> = {
  link: "Link",
  phone: "Nummer",
  screenshot: "Screenshot",
  message: "Bericht",
  qr: "QR-code",
};

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("nl-BE", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
}

function HistoryScreen() {
  const [history, setHistory] = useState<ScanResult[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getScanHistory().then((results) => {
      setHistory(results);
      setLoaded(true);
    });
  }, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <FlowHeader />
      </View>
      <FlatList
        data={history}
        keyExtractor={(item, index) => `${item.createdAt}-${index}`}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <Stack gap="xs" style={styles.titleBlock}>
            <Headline>Mijn controles</Headline>
            <Body color={colors.textSecondary}>
              {loaded && history.length === 0
                ? "Je hebt nog geen scans uitgevoerd."
                : `${history.length} scan${history.length !== 1 ? "s" : ""} opgeslagen`}
            </Body>
          </Stack>
        }
        ListEmptyComponent={
          loaded ? (
            <Surface tone="muted" variant="panel" gap="md" style={styles.emptyState}>
              <Stack align="center" gap="sm">
                <Box background={colors.surfaceContainerHigh} radius={32} width={64} height={64} align="center" justify="center">
                  <Ionicons name="search-outline" size={28} color={colors.textSoft} />
                </Box>
                <Title align="center">Nog geen scans</Title>
                <Body color={colors.textSecondary} align="center">
                  Voer een eerste controle uit via het startscherm om je geschiedenis op te bouwen.
                </Body>
              </Stack>
            </Surface>
          ) : null
        }
        renderItem={({ item }) => (
          <Surface tone="default" variant="panel" gap="sm" style={styles.card}>
            <Row justify="space-between" align="flex-start">
              <Row gap="sm" align="center">
                <Box background={colors.surfaceContainerHigh} radius={12} width={32} height={32} align="center" justify="center">
                  <Ionicons
                    name={KIND_ICONS[item.kind] as any}
                    size={16}
                    color={colors.primary}
                  />
                </Box>
                <Stack gap={2}>
                  <Label color={colors.textSoft}>{KIND_LABELS[item.kind]}</Label>
                  <Meta color={colors.textMuted}>{formatDate(item.createdAt)}</Meta>
                </Stack>
              </Row>
              <RiskBadge risk={item.risk} />
            </Row>
            <Body>{item.headline}</Body>
          </Surface>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  titleBlock: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  emptyState: {
    marginTop: spacing.xl,
  },
  card: {
    // Surface handles background
  },
  separator: {
    height: 0,
  },
});

export default function HistoryScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <HistoryScreen />
    </ErrorBoundary>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```
Expected: clean.

- [ ] **Step 3: Run tests**

```bash
npm test
```
Expected: 22/22 pass.

- [ ] **Step 4: Commit**

```bash
git add app/history.tsx
git commit -m "feat: add scan history screen with empty state and risk-badged result list"
```

---

## Summary

After this plan completes, Phase 2 exit criteria are satisfied:

| Criterion | Task(s) |
|-----------|---------|
| `"message"` and `"qr"` added to `ScanKind` | Task 1 |
| Message analysis service with 8 tests | Tasks 2 |
| QR analysis service with 4 tests | Task 3 |
| Example inputs for both new flows | Task 4 |
| `expo-camera` + `async-storage` installed | Task 5 |
| Message + QR flow slices in app state | Task 6 |
| `currentResult` handles all 5 scan kinds | Task 6 |
| Scan history persists across restarts | Task 7 |
| Auto-save after every scan result | Task 8 |
| Message check screen | Task 9 |
| QR check screen with camera | Task 10 |
| Home screen shows 6 tool tiles | Task 11 |
| Result screen covers all 5 kinds | Task 12 |
| Scan history screen | Task 13 |
| Typecheck clean, 22 tests passing | All tasks |
