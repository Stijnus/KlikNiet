# Code Review Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all Important and Minor issues found in code review of `1394c33..f649598`

**Architecture:** Six independent fixes across four files — no shared state between tasks. Tasks 1-4 are trivial. Task 5 (reducer decoupling) touches both `app-state-reducer.ts` and `app-state.tsx` to move input preparation out of the pure reducer back into the context layer.

**Tech Stack:** TypeScript, React Native, Supabase client

---

### Task 1: Delete dead `.eslintrc.json`

**Files:**
- Delete: `.eslintrc.json`

- [ ] **Step 1: Remove the file**

```bash
rm .eslintrc.json
```

- [ ] **Step 2: Verify eslint still resolves to flat config**

```bash
npx eslint --print-config src/state/app-state-reducer.ts 2>&1 | head -5
```
Expected: Shows config from `eslint.config.js` (no errors).

- [ ] **Step 3: Commit**

```bash
git add .eslintrc.json
git commit -m "chore: remove dead .eslintrc.json (flat config is active)"
```

---

### Task 2: Type `getSupabaseClient` return properly

**Files:**
- Modify: `src/lib/supabase.ts:5`

- [ ] **Step 1: Replace `any` with `ReturnType<typeof createClient>`**

In `src/lib/supabase.ts`, change line 5 from:
```ts
export function getSupabaseClient(): any {
```
to:
```ts
export type SupabaseClient = ReturnType<typeof createClient>;

export function getSupabaseClient(): SupabaseClient {
```

- [ ] **Step 2: Type-check**

```bash
npm run typecheck
```
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/lib/supabase.ts
git commit -m "fix: type getSupabaseClient return as SupabaseClient instead of any"
```

---

### Task 3: Fix hardcoded app version in analytics

**Files:**
- Modify: `src/services/analytics.ts:1,48`

- [ ] **Step 1: Import `expo-constants` and use version**

In `src/services/analytics.ts`, add import at top:
```ts
import Constants from "expo-constants";
```

Change line 49 from:
```ts
app_version: "1.0.0",
```
to:
```ts
app_version: String(Constants.expoConfig?.version ?? "1.0.0"),
```

- [ ] **Step 2: Type-check**

```bash
npm run typecheck
```
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/services/analytics.ts
git commit -m "fix: use expo-constants for app_version instead of hardcoded string"
```

---

### Task 4: Fix mixed promise styles in alerts screen

**Files:**
- Modify: `app/(tabs)/alerts.tsx:22-35`

- [ ] **Step 1: Convert `loadAlerts` to async/await**

Replace lines 22-35:
```tsx
  const loadAlerts = () => {
    setStatus("loading");
    alertRepo.getAlerts()
      .then((items) => {
        setAlerts(items);
        setStatus("ready");
      })
      .catch(() => {
        setAlerts([]);
        setStatus("error");
      });
  };
```

with:
```tsx
  const loadAlerts = async () => {
    setStatus("loading");
    try {
      const items = await alertRepo.getAlerts();
      setAlerts(items);
      setStatus("ready");
    } catch {
      setAlerts([]);
      setStatus("error");
    }
  };
```

- [ ] **Step 2: Type-check**

```bash
npm run typecheck
```
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add "app/(tabs)/alerts.tsx"
git commit -m "refactor: convert loadAlerts to async/await for consistency"
```

---

### Task 5: Decouple reducer from service imports

**Files:**
- Modify: `src/state/app-state-reducer.ts:1-275`
- Modify: `src/state/app-state.tsx:136-302`
- Modify: `src/state/app-state.test.ts:1-389`

**Goal:** The reducer must be a pure function with zero imports from `../services/*`. Input preparation moves to the context's dispatch wrappers.

**Current imports to remove from reducer:**
```ts
import { prepareLinkInput } from "../services/link-analysis";
import { preparePhoneInput } from "../services/phone-analysis";
import { createInitialScreenshotSignalSelection } from "../services/screenshot-analysis";
import { prepareMessageInput } from "../services/message-analysis";
import { prepareQrInput } from "../services/qr-analysis";
import { prepareEmailHeaderInput } from "../services/email-header-analysis";
```

#### Task 5a: Rewrite reducer action types and handlers

**File:** `src/state/app-state-reducer.ts`

Remove the six service imports (lines 15-22).

Change `SET_*_RAW` action types from `value: string` to `input: PreparedInput`:

```ts
  | { type: "SET_LINK_RAW"; input: LinkScanInput }
  | { type: "SET_PHONE_RAW"; input: PhoneScanInput }
  | { type: "SET_MESSAGE_RAW"; input: MessageScanInput }
  | { type: "SET_QR_RAW"; input: QrScanInput }
  | { type: "SET_EMAIL_HEADER_RAW"; input: EmailHeaderScanInput }
```

Change `SET_SCREENSHOT_ASSET` to include `signalSelections`:
```ts
  | { type: "SET_SCREENSHOT_ASSET"; asset: ScreenshotAsset; signalSelections: ScreenshotScanInput["signalSelections"] }
```

Rewrite each `SET_*_RAW` handler to compute status from the pre-prepared input:

```ts
    case "SET_LINK_RAW": {
      return { ...state, activeKind: "link", link: { status: getDraftStatus(action.input.raw, action.input.validationError), input: { ...action.input, validationError: null }, error: null, result: null } };
    }
    case "SET_PHONE_RAW": {
      return { ...state, activeKind: "phone", phone: { status: getDraftStatus(action.input.raw, action.input.validationError), input: { ...action.input, validationError: null }, error: null, result: null } };
    }
    case "SET_MESSAGE_RAW": {
      return { ...state, activeKind: "message", message: { status: getDraftStatus(action.input.raw, action.input.validationError), input: { ...action.input, validationError: null }, error: null, result: null } };
    }
    case "SET_QR_RAW": {
      return { ...state, activeKind: "qr", qr: { status: getDraftStatus(action.input.raw, action.input.validationError), input: { ...action.input, validationError: null }, error: null, result: null } };
    }
    case "SET_EMAIL_HEADER_RAW": {
      return { ...state, activeKind: "email-header", emailHeader: { status: getDraftStatus(action.input.raw, action.input.validationError), input: { ...action.input, validationError: null }, error: null, result: null } };
    }
```

Update `SET_SCREENSHOT_ASSET` to use `action.signalSelections`:
```ts
    case "SET_SCREENSHOT_ASSET":
      return { ...state, activeKind: "screenshot", screenshot: { status: "ready", input: { asset: action.asset, signalSelections: action.signalSelections, validationError: null }, error: null, result: null, permissionDeniedPermanently: false } };
```

Export the `createEmpty*` factory functions (add `export` keyword to each).

#### Task 5b: Update context dispatch wrappers in app-state.tsx

Update imports from reducer:
```ts
import {
  reducer, initialState,
  createEmptyLinkInput, createEmptyPhoneInput, createEmptyScreenshotInput,
  createEmptyMessageInput, createEmptyQrInput, createEmptyEmailHeaderInput,
  type AppState, type AppAction,
  type LinkFlowState, type PhoneFlowState, type ScreenshotFlowState,
  type MessageFlowState, type QrFlowState, type EmailHeaderFlowState,
} from "./app-state-reducer";
```

Add missing import for `createInitialScreenshotSignalSelection`:
```ts
import { createInitialScreenshotSignalSelection } from "../services/screenshot-analysis";
```

Update all `set*Input` dispatch wrappers to prepare input before dispatching:

```ts
setLinkInput: (value) => {
  const prepared = value.trim() ? prepareLinkInput(value) : createEmptyLinkInput();
  dispatch({ type: "SET_LINK_RAW", input: prepared });
},
setPhoneInput: (value) => {
  const prepared = value.trim() ? preparePhoneInput(value) : createEmptyPhoneInput();
  dispatch({ type: "SET_PHONE_RAW", input: prepared });
},
setMessageInput: (value) => {
  const source = state.message.input.source;
  const prepared = value.trim() ? prepareMessageInput(value, source) : createEmptyMessageInput();
  dispatch({ type: "SET_MESSAGE_RAW", input: prepared });
},
setQrInput: (value) => {
  const prepared = value.trim() ? prepareQrInput(value) : createEmptyQrInput();
  dispatch({ type: "SET_QR_RAW", input: prepared });
},
setEmailHeaderInput: (value) => {
  const prepared = value.trim() ? prepareEmailHeaderInput(value) : createEmptyEmailHeaderInput();
  dispatch({ type: "SET_EMAIL_HEADER_RAW", input: prepared });
},
```

Update `loadExampleLink`, `pasteLinkFromClipboard`, etc. to prepare input:
```ts
loadExampleLink: () => dispatch({ type: "SET_LINK_RAW", input: prepareLinkInput(exampleLink) }),
pasteLinkFromClipboard: async () => {
  try {
    const text = await Clipboard.getStringAsync();
    if (!text.trim()) {
      dispatch({ type: "SET_LINK_ERROR", error: "Je klembord bevat momenteel geen link." });
      return;
    }
    dispatch({ type: "SET_LINK_RAW", input: prepareLinkInput(text) });
  } catch {
    dispatch({ type: "SET_LINK_ERROR", error: "Je klembord kon niet worden gelezen. Plak de link handmatig in." });
  }
},
```

Update `selectScreenshotAsset` to pass `signalSelections`:
```ts
selectScreenshotAsset: async () => {
  // ... permission check unchanged ...
  const asset = createScreenshotAsset(result.assets![0]);
  dispatch({ type: "SET_SCREENSHOT_ASSET", asset, signalSelections: createInitialScreenshotSignalSelection() });
},
```

#### Task 5c: Update tests

Update `app-state.test.ts` to use pre-prepared inputs in dispatches:
```ts
import { prepareLinkInput } from "../services/link-analysis";
import { preparePhoneInput } from "../services/phone-analysis";
// etc.

// Then replace:
// { type: "SET_LINK_RAW", value: "https://kbc.be/login" }
// with:
// { type: "SET_LINK_RAW", input: prepareLinkInput("https://kbc.be/login") }
```

Update `SET_SCREENSHOT_ASSET` dispatches:
```ts
// Add import: import { createInitialScreenshotSignalSelection } from "../services/screenshot-analysis";
// Replace:
// { type: "SET_SCREENSHOT_ASSET", asset }
// with:
// { type: "SET_SCREENSHOT_ASSET", asset, signalSelections: createInitialScreenshotSignalSelection() }
```

- [ ] **Step 1: Run typecheck**

```bash
npm run typecheck
```
Expected: PASS

- [ ] **Step 2: Run tests**

```bash
npm test
```
Expected: all tests PASS

- [ ] **Step 3: Commit**

```bash
git add src/state/app-state-reducer.ts src/state/app-state.tsx src/state/app-state.test.ts
git commit -m "refactor: decouple reducer from service imports by preparing input in context layer"
```
