# Phase 4A: Supabase Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect KlikNiet to Supabase for live alerts, remote config (trusted domains + emergency contacts), and anonymous phishing report submission — with local mock data as the offline fallback.

**Architecture:** Repository interface pattern with local and remote implementations selected via `EXPO_PUBLIC_USE_REMOTE` env var. Stale-while-revalidate caching via AsyncStorage. React context (`ConfigContext`) provides `AppConfig` (trusted domains + emergency contacts) to all consumers.

**Tech Stack:** `@supabase/supabase-js`, `@react-native-async-storage/async-storage` (already installed), Expo Router, TypeScript strict mode.

---

## File Map

### New files
| File | Role |
|------|------|
| `src/domain/config.ts` | `AppConfig` interface + `defaultConfig` |
| `src/repositories/interfaces/IAlertRepository.ts` | Alert repo contract |
| `src/repositories/interfaces/IConfigRepository.ts` | Config repo contract |
| `src/repositories/local/alerts.ts` | Local mock alert repo |
| `src/repositories/local/config.ts` | Local config repo (returns defaultConfig) |
| `src/lib/supabase.ts` | Supabase singleton client |
| `src/repositories/remote/alerts.ts` | Remote alert repo with stale-while-revalidate |
| `src/repositories/remote/config.ts` | Remote config repo with stale-while-revalidate |
| `src/repositories/remote/reports.ts` | Anonymous report submission |
| `src/repositories/factory.ts` | Picks local vs remote based on env var |
| `src/state/ConfigContext.tsx` | React context providing AppConfig |

### Modified files
| File | Change |
|------|--------|
| `src/repositories/alerts.ts` | Replace with re-export shim |
| `src/services/link-analysis.ts` | Add `config: AppConfig` param (default `defaultConfig`) |
| `src/repositories/emergency.ts` | Replace `commonActions` const with config lookup |
| `src/state/app-state.tsx` | `useConfig()` + pass config to `analyzeLink` |
| `app/(tabs)/alerts.tsx` | Make alerts load async via `useEffect` |
| `app/(tabs)/nood.tsx` | Pass `useConfig()` to `getEmergencyActions` |
| `app/result.tsx` | Add "Meld dit" ghost button + pass config to `getEmergencyActions` |
| `app/_layout.tsx` | Wrap `AppStateProvider` with `ConfigProvider` |
| `src/services/analysis.test.ts` | Update `analyzeLink` call sites to pass config |

---

## Task 1: Install `@supabase/supabase-js` and create `.env.local`

**Files:**
- Install: `node_modules/@supabase/supabase-js`
- Create: `.env.local` (gitignored — already in `.gitignore`)

- [ ] **Step 1: Install the Supabase client**

```bash
npm install @supabase/supabase-js --legacy-peer-deps
```

Expected: resolves with no errors. `package.json` gains `"@supabase/supabase-js"` in dependencies.

- [ ] **Step 2: Verify `.gitignore` already ignores `.env.local`**

```bash
grep -n ".env" .gitignore
```

Expected: a line matching `.env.local` or `.env*`. If missing, add `.env.local` to `.gitignore` and commit.

- [ ] **Step 3: Create `.env.local` with placeholder values**

Create the file `.env.local` at the project root:

```
EXPO_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=placeholder-anon-key
EXPO_PUBLIC_USE_REMOTE=false
```

The placeholder values keep the app functional locally without a real Supabase project. Leave `USE_REMOTE=false` during development — the real values go in when the Supabase project is set up by the developer.

- [ ] **Step 4: Run typecheck to confirm baseline still passes**

```bash
npm run typecheck
```

Expected: 0 errors.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json
git commit -m "feat: install @supabase/supabase-js"
```

Do NOT commit `.env.local`.

---

## Task 2: Create `src/domain/config.ts`

**Files:**
- Create: `src/domain/config.ts`

- [ ] **Step 1: Write the failing test**

Add to `src/services/analysis.test.ts`:

```typescript
import { defaultConfig } from "../domain/config";

test("defaultConfig contains expected Belgian bank domains", () => {
  assert.ok(Array.isArray(defaultConfig.trustedDomains));
  assert.ok(defaultConfig.trustedDomains.includes("belfius.be"));
  assert.ok(defaultConfig.trustedDomains.includes("kbc.be"));
  assert.ok(defaultConfig.trustedDomains.includes("ing.be"));
  assert.equal(defaultConfig.schemaVersion, 1);
});

test("defaultConfig emergency contacts include safeonweb and police", () => {
  const ids = defaultConfig.emergencyContacts.map((c) => c.id);
  assert.ok(ids.includes("safeonweb"));
  assert.ok(ids.includes("police"));
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: FAIL — `Cannot find module '../domain/config'`

- [ ] **Step 3: Create `src/domain/config.ts`**

```typescript
import type { EmergencyAction } from "./scan";

export interface AppConfig {
  schemaVersion: number;
  trustedDomains: string[];
  emergencyContacts: EmergencyAction[];
}

export const defaultConfig: AppConfig = {
  schemaVersion: 1,
  trustedDomains: [
    "belfius.be",
    "kbc.be",
    "ing.be",
    "bnpparibasfortis.be",
    "argenta.be",
    "beobank.be",
    "keytradebank.be",
  ],
  emergencyContacts: [
    {
      id: "safeonweb",
      label: "Open Safeonweb",
      description: "Officiële Belgische cybersecuritydienst",
      kind: "web",
      href: "https://safeonweb.be/nl",
      variant: "primary",
    },
    {
      id: "police",
      label: "Bel lokale politie",
      description: "Meld phishing bij de politie",
      kind: "phone",
      href: "tel:101",
      variant: "secondary",
    },
  ],
};
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/domain/config.ts src/services/analysis.test.ts
git commit -m "feat: add AppConfig domain type and defaultConfig"
```

---

## Task 3: Create repository interfaces

**Files:**
- Create: `src/repositories/interfaces/IAlertRepository.ts`
- Create: `src/repositories/interfaces/IConfigRepository.ts`

- [ ] **Step 1: Create `src/repositories/interfaces/IAlertRepository.ts`**

```typescript
import type { AlertItem } from "../../domain/scan";

export interface IAlertRepository {
  getAlerts(): Promise<AlertItem[]>;
}
```

- [ ] **Step 2: Create `src/repositories/interfaces/IConfigRepository.ts`**

```typescript
import type { AppConfig } from "../../domain/config";

export interface IConfigRepository {
  getConfig(): Promise<AppConfig>;
}
```

- [ ] **Step 3: Run typecheck**

```bash
npm run typecheck
```

Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add src/repositories/interfaces/
git commit -m "feat: add IAlertRepository and IConfigRepository interfaces"
```

---

## Task 4: Create local repository implementations

**Files:**
- Create: `src/repositories/local/alerts.ts`
- Create: `src/repositories/local/config.ts`

- [ ] **Step 1: Write failing tests**

Add to `src/services/analysis.test.ts`:

```typescript
import { LocalAlertRepository } from "../repositories/local/alerts";
import { LocalConfigRepository } from "../repositories/local/config";
import { defaultConfig } from "../domain/config";

test("LocalAlertRepository.getAlerts returns non-empty AlertItem array", async () => {
  const repo = new LocalAlertRepository();
  const alerts = await repo.getAlerts();
  assert.ok(Array.isArray(alerts));
  assert.ok(alerts.length > 0);
  assert.ok(typeof alerts[0].id === "string");
  assert.ok(typeof alerts[0].title === "string");
  assert.ok(typeof alerts[0].createdAt === "string");
});

test("LocalConfigRepository.getConfig returns defaultConfig", async () => {
  const repo = new LocalConfigRepository();
  const config = await repo.getConfig();
  assert.deepEqual(config, defaultConfig);
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: FAIL — `Cannot find module '../repositories/local/alerts'`

- [ ] **Step 3: Create `src/repositories/local/alerts.ts`**

Move the mock data from `src/repositories/alerts.ts` into this file and wrap it in a class:

```typescript
import type { AlertItem } from "../../domain/scan";
import type { IAlertRepository } from "../interfaces/IAlertRepository";

const now = Date.now();

const mockAlerts: AlertItem[] = [
  {
    id: "banking-copycat",
    title: "Golf van bankmails",
    summary:
      'Valse "account geblokkeerd"-berichten richten zich opnieuw op klanten van Belgische banken. Log nooit in via een link uit een bericht.',
    tag: "Banken",
    risk: "high_risk",
    createdAt: new Date(now - 2 * 3_600_000).toISOString(),
    source: "KlikNiet redactie",
  },
  {
    id: "phishing-calls",
    title: "Trend: phishingtelefoons",
    summary:
      "Automatische oproepen spelen in op stress en vragen daarna om bank- of identiteitsgegevens via telefoon of WhatsApp.",
    tag: "Telefoon",
    risk: "caution",
    createdAt: new Date(now - 5 * 3_600_000).toISOString(),
    source: "KlikNiet redactie",
  },
  {
    id: "marketplace-payment",
    title: "Valse betaalpagina's op verkoopplatformen",
    summary:
      "Kopers en verkopers worden naar nep-betaalflows geleid die kaartgegevens of bankcodes onderscheppen.",
    tag: "Marketplace",
    risk: "suspicious",
    createdAt: new Date(now - 24 * 3_600_000).toISOString(),
    source: "KlikNiet redactie",
  },
];

export class LocalAlertRepository implements IAlertRepository {
  async getAlerts(): Promise<AlertItem[]> {
    return mockAlerts;
  }
}
```

- [ ] **Step 4: Create `src/repositories/local/config.ts`**

```typescript
import type { AppConfig } from "../../domain/config";
import { defaultConfig } from "../../domain/config";
import type { IConfigRepository } from "../interfaces/IConfigRepository";

export class LocalConfigRepository implements IConfigRepository {
  async getConfig(): Promise<AppConfig> {
    return defaultConfig;
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/repositories/local/ src/services/analysis.test.ts
git commit -m "feat: add local alert and config repository implementations"
```

---

## Task 5: Create Supabase client singleton

**Files:**
- Create: `src/lib/supabase.ts`

- [ ] **Step 1: Create `src/lib/supabase.ts`**

```typescript
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/supabase.ts
git commit -m "feat: add Supabase client singleton"
```

---

## Task 6: Create remote alert repository

**Files:**
- Create: `src/repositories/remote/alerts.ts`

The cache key is `@klikniet/cache/alerts`. Strategy: return cached data immediately if available, fetch fresh data in the background, update cache, return fresh data. If Supabase fails and there's no cache, fall back to local mock.

- [ ] **Step 1: Create `src/repositories/remote/alerts.ts`**

```typescript
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AlertItem } from "../../domain/scan";
import type { IAlertRepository } from "../interfaces/IAlertRepository";
import { LocalAlertRepository } from "../local/alerts";
import { supabase } from "../../lib/supabase";

const CACHE_KEY = "@klikniet/cache/alerts";

function mapRow(row: Record<string, unknown>): AlertItem {
  return {
    id: String(row.id),
    title: String(row.title),
    summary: String(row.summary),
    tag: String(row.tag),
    risk: row.risk as AlertItem["risk"],
    createdAt: String(row.created_at),
    source: String(row.source),
  };
}

export class RemoteAlertRepository implements IAlertRepository {
  async getAlerts(): Promise<AlertItem[]> {
    let cached: AlertItem[] | null = null;

    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      if (raw) {
        cached = JSON.parse(raw) as AlertItem[];
      }
    } catch {
      // cache unreadable — proceed without it
    }

    try {
      const { data, error } = await supabase
        .from("alerts")
        .select("id, title, summary, tag, risk, source, created_at")
        .eq("published", true)
        .order("created_at", { ascending: false });

      if (error || !data) {
        throw new Error(error?.message ?? "No data");
      }

      const fresh = data.map(mapRow);
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
      return fresh;
    } catch {
      if (cached) return cached;
      return new LocalAlertRepository().getAlerts();
    }
  }
}
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add src/repositories/remote/alerts.ts
git commit -m "feat: add remote alert repository with stale-while-revalidate"
```

---

## Task 7: Create remote config repository

**Files:**
- Create: `src/repositories/remote/config.ts`

The cache key is `@klikniet/cache/config`. Same stale-while-revalidate strategy. Assembles `AppConfig` from key-value rows, ignoring unknown keys and falling back to `defaultConfig` values for missing ones.

- [ ] **Step 1: Create `src/repositories/remote/config.ts`**

```typescript
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AppConfig } from "../../domain/config";
import { defaultConfig } from "../../domain/config";
import type { IConfigRepository } from "../interfaces/IConfigRepository";
import type { EmergencyAction } from "../../domain/scan";
import { supabase } from "../../lib/supabase";

const CACHE_KEY = "@klikniet/cache/config";

function assembleConfig(rows: Array<{ key: string; value: unknown }>): AppConfig {
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    schemaVersion:
      typeof map["schema_version"] === "number"
        ? map["schema_version"]
        : defaultConfig.schemaVersion,
    trustedDomains:
      Array.isArray(map["trusted_domains"])
        ? (map["trusted_domains"] as string[])
        : defaultConfig.trustedDomains,
    emergencyContacts:
      Array.isArray(map["emergency_contacts"])
        ? (map["emergency_contacts"] as EmergencyAction[])
        : defaultConfig.emergencyContacts,
  };
}

export class RemoteConfigRepository implements IConfigRepository {
  async getConfig(): Promise<AppConfig> {
    let cached: AppConfig | null = null;

    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      if (raw) {
        cached = JSON.parse(raw) as AppConfig;
      }
    } catch {
      // cache unreadable — proceed without it
    }

    try {
      const { data, error } = await supabase
        .from("config")
        .select("key, value");

      if (error || !data) {
        throw new Error(error?.message ?? "No data");
      }

      const assembled = assembleConfig(data);
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(assembled));
      return assembled;
    } catch {
      if (cached) return cached;
      return defaultConfig;
    }
  }
}
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add src/repositories/remote/config.ts
git commit -m "feat: add remote config repository with stale-while-revalidate"
```

---

## Task 8: Create remote report submission

**Files:**
- Create: `src/repositories/remote/reports.ts`

Fire-and-forget INSERT. Errors silently swallowed. No interface needed — insert only, no local fallback.

- [ ] **Step 1: Create `src/repositories/remote/reports.ts`**

```typescript
import type { ScanResult } from "../../domain/scan";
import { supabase } from "../../lib/supabase";

export async function submitReport(result: ScanResult, inputRaw: string): Promise<void> {
  try {
    await supabase.from("reports").insert({
      scan_kind: result.kind,
      risk_level: result.risk,
      headline: result.headline,
      summary: result.summary,
      reasons: result.reasons,
      input_raw: inputRaw,
    });
  } catch {
    // fire-and-forget — never surfaces to the user
  }
}
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add src/repositories/remote/reports.ts
git commit -m "feat: add anonymous report submission to Supabase"
```

---

## Task 9: Create factory and update re-export shims

**Files:**
- Create: `src/repositories/factory.ts`
- Modify: `src/repositories/alerts.ts` (replace content with re-export shim)
- Create: `src/repositories/config.ts` (new file, consumer shim)

- [ ] **Step 1: Create `src/repositories/factory.ts`**

```typescript
import type { IAlertRepository } from "./interfaces/IAlertRepository";
import type { IConfigRepository } from "./interfaces/IConfigRepository";
import { LocalAlertRepository } from "./local/alerts";
import { LocalConfigRepository } from "./local/config";
import { RemoteAlertRepository } from "./remote/alerts";
import { RemoteConfigRepository } from "./remote/config";

const useRemote = process.env.EXPO_PUBLIC_USE_REMOTE === "true";

export const alertRepository: IAlertRepository = useRemote
  ? new RemoteAlertRepository()
  : new LocalAlertRepository();

export const configRepository: IConfigRepository = useRemote
  ? new RemoteConfigRepository()
  : new LocalConfigRepository();
```

- [ ] **Step 2: Replace `src/repositories/alerts.ts` with a re-export shim**

The current content of `src/repositories/alerts.ts` is the mock data and `getAlerts()` function. Replace the entire file:

```typescript
export { alertRepository as alertRepo } from "./factory";
```

- [ ] **Step 3: Create `src/repositories/config.ts`**

```typescript
export { configRepository as configRepo } from "./factory";
```

- [ ] **Step 4: Run typecheck**

```bash
npm run typecheck
```

Expected: errors on `app/(tabs)/alerts.tsx` which imports `getAlerts` from the old shim — that import will break. This is expected at this point; it will be fixed in Task 14.

If the only errors are about `getAlerts` no longer being exported, that's correct — proceed.

- [ ] **Step 5: Commit**

```bash
git add src/repositories/factory.ts src/repositories/alerts.ts src/repositories/config.ts
git commit -m "feat: add repository factory and re-export shims"
```

---

## Task 10: Create ConfigContext and wire into `_layout.tsx`

**Files:**
- Create: `src/state/ConfigContext.tsx`
- Modify: `app/_layout.tsx`

- [ ] **Step 1: Create `src/state/ConfigContext.tsx`**

```typescript
import { createContext, useContext, useEffect, useState, type PropsWithChildren } from "react";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { configRepo } from "../repositories/config";

const ConfigContext = createContext<AppConfig>(defaultConfig);

export function ConfigProvider({ children }: PropsWithChildren) {
  const [config, setConfig] = useState<AppConfig>(defaultConfig);

  useEffect(() => {
    configRepo.getConfig().then(setConfig).catch(() => {
      // defaultConfig already set as initial state
    });
  }, []);

  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>;
}

export function useConfig(): AppConfig {
  return useContext(ConfigContext);
}
```

- [ ] **Step 2: Update `app/_layout.tsx` to wrap `AppStateProvider` with `ConfigProvider`**

Current content of `app/_layout.tsx`:

```typescript
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useFonts } from "expo-font";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from "@expo-google-fonts/inter";
import {
  PublicSans_600SemiBold,
  PublicSans_700Bold,
} from "@expo-google-fonts/public-sans";

import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { AppStateProvider } from "../src/state/app-state";
import {
  hasSeenOnboarding,
  subscribeToOnboarding,
} from "../src/repositories/onboarding";
import { colors } from "../src/theme/tokens";

export default function RootLayout() {
  ...
  return (
    <AppStateProvider>
      <ErrorBoundary>
        ...
      </ErrorBoundary>
    </AppStateProvider>
  );
}
```

Add the `ConfigProvider` import and wrap `AppStateProvider` with it:

```typescript
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useFonts } from "expo-font";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from "@expo-google-fonts/inter";
import {
  PublicSans_600SemiBold,
  PublicSans_700Bold,
} from "@expo-google-fonts/public-sans";

import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { AppStateProvider } from "../src/state/app-state";
import { ConfigProvider } from "../src/state/ConfigContext";
import {
  hasSeenOnboarding,
  subscribeToOnboarding,
} from "../src/repositories/onboarding";
import { colors } from "../src/theme/tokens";

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
  });

  const [onboardingReady, setOnboardingReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToOnboarding((seen) => {
      setNeedsOnboarding(!seen);
      setOnboardingReady(true);
    });

    hasSeenOnboarding()
      .then((seen) => {
        setNeedsOnboarding(!seen);
        setOnboardingReady(true);
      })
      .catch(() => {
        setNeedsOnboarding(false);
        setOnboardingReady(true);
      });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if ((!fontsLoaded && !fontError) || !onboardingReady) {
      return;
    }

    const onOnboardingScreen = segments[0] === "onboarding";

    if (needsOnboarding && !onOnboardingScreen) {
      router.replace("/onboarding");
      return;
    }

    if (!needsOnboarding && onOnboardingScreen) {
      router.replace("/");
    }
  }, [fontError, fontsLoaded, needsOnboarding, onboardingReady, router, segments]);

  if ((!fontsLoaded && !fontError) || !onboardingReady) {
    return null;
  }

  return (
    <ConfigProvider>
      <AppStateProvider>
        <ErrorBoundary>
          <StatusBar style="dark" backgroundColor={colors.background} />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
              animation: "fade",
            }}
          />
        </ErrorBoundary>
      </AppStateProvider>
    </ConfigProvider>
  );
}
```

- [ ] **Step 3: Run typecheck**

```bash
npm run typecheck
```

Expected: 0 errors (or only the pre-existing `getAlerts` error from Task 9 if not yet fixed).

- [ ] **Step 4: Commit**

```bash
git add src/state/ConfigContext.tsx app/_layout.tsx
git commit -m "feat: add ConfigContext and wire ConfigProvider into root layout"
```

---

## Task 11: Update `analyzeLink` to accept `config` and update tests

**Files:**
- Modify: `src/services/link-analysis.ts`
- Modify: `src/services/analysis.test.ts`

The `TRUSTED_BELGIAN_DOMAINS` constant is removed. `analyzeLink` accepts a second `config: AppConfig` parameter with `defaultConfig` as default. `isTrustedDomain` is updated to use `config.trustedDomains`.

- [ ] **Step 1: Write the new test**

Add to `src/services/analysis.test.ts`:

```typescript
import { defaultConfig } from "../domain/config";
import type { AppConfig } from "../domain/config";

test("analyzeLink respects custom trustedDomains from config", () => {
  const customConfig: AppConfig = {
    ...defaultConfig,
    trustedDomains: ["custom-bank.be"],
  };
  // custom-bank.be should be low risk with custom config
  const trusted = analyzeLink(prepareLinkInput("https://custom-bank.be/login"), customConfig);
  assert.equal(trusted.risk, "low");

  // kbc.be should NOT be in trusted list with custom config
  const notTrusted = analyzeLink(prepareLinkInput("https://kbc.be/login"), customConfig);
  // kbc has brand keyword, so it will get brand-impersonation → high_risk
  assert.equal(notTrusted.risk, "high_risk");
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: FAIL — `analyzeLink` doesn't accept a second argument yet.

- [ ] **Step 3: Update `src/services/link-analysis.ts`**

Remove the `TRUSTED_BELGIAN_DOMAINS` constant. Add `config` parameter with default. Pass `config.trustedDomains` into `isTrustedDomain`.

Replace the top of the file (lines 1–25) with:

```typescript
import type { LinkScanInput, ScanReason, ScanResult } from "../domain/scan";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";

const BRAND_KEYWORDS = ["belfius", "kbc", "ing", "itsme", "bancontact", "bank", "visa", "mastercard"];
const SUSPICIOUS_TERMS = ["verify", "secure", "update", "wallet", "gift", "reward", "login", "account", "unlock"];
const SHORTENER_HOSTS = ["bit.ly", "tinyurl.com", "t.co", "shorturl.at", "tiny.cc", "cutt.ly"];
const SUSPICIOUS_TLDS = [".click", ".top", ".xyz", ".ru", ".zip"];

function normalizeHostname(hostname: string) {
  return hostname.toLowerCase().replace(/\.$/, "");
}

function isTrustedDomain(hostname: string, trustedDomains: string[]) {
  return trustedDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}
```

Change the `analyzeLink` signature and internal usage:

```typescript
export function analyzeLink(input: LinkScanInput, config: AppConfig = defaultConfig): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  const parsed = new URL(input.normalized);
  const host = input.hostname;
  const trustedDomain = isTrustedDomain(host, config.trustedDomains);
  // ... rest of function unchanged ...
```

The full updated `src/services/link-analysis.ts`:

```typescript
import type { LinkScanInput, ScanReason, ScanResult } from "../domain/scan";
import type { AppConfig } from "../domain/config";
import { defaultConfig } from "../domain/config";
import { buildRecommendedActions, deriveRiskFromReasons } from "./analysis-helpers";

const BRAND_KEYWORDS = ["belfius", "kbc", "ing", "itsme", "bancontact", "bank", "visa", "mastercard"];
const SUSPICIOUS_TERMS = ["verify", "secure", "update", "wallet", "gift", "reward", "login", "account", "unlock"];
const SHORTENER_HOSTS = ["bit.ly", "tinyurl.com", "t.co", "shorturl.at", "tiny.cc", "cutt.ly"];
const SUSPICIOUS_TLDS = [".click", ".top", ".xyz", ".ru", ".zip"];

function normalizeHostname(hostname: string) {
  return hostname.toLowerCase().replace(/\.$/, "");
}

function isTrustedDomain(hostname: string, trustedDomains: string[]) {
  return trustedDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}

function hasBrandKeyword(hostname: string) {
  return BRAND_KEYWORDS.some((keyword) => hostname.includes(keyword));
}

function hasSuspiciousTerm(value: string) {
  return SUSPICIOUS_TERMS.some((term) => value.includes(term));
}

function hasSuspiciousTld(hostname: string) {
  return SUSPICIOUS_TLDS.some((tld) => hostname.endsWith(tld));
}

function isIpHost(hostname: string) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
}

export function prepareLinkInput(raw: string): LinkScanInput {
  const trimmed = raw.trim();

  if (!trimmed) {
    return {
      raw,
      normalized: "",
      hostname: "",
      protocol: "",
      hadImplicitProtocol: false,
      validationError: "Plak eerst een link om te controleren.",
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      raw,
      normalized: "",
      hostname: "",
      protocol: "",
      hadImplicitProtocol: false,
      validationError: "Deze link bevat spaties en lijkt daardoor onvolledig of onjuist.",
    };
  }

  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    const hostname = normalizeHostname(parsed.hostname);

    if (!hostname || !hostname.includes(".")) {
      return {
        raw,
        normalized: "",
        hostname: "",
        protocol: "",
        hadImplicitProtocol: !hasScheme,
        validationError: "We herkennen geen volledig domein in deze link.",
      };
    }

    return {
      raw,
      normalized: parsed.toString(),
      hostname,
      protocol: parsed.protocol.replace(":", "").toLowerCase(),
      hadImplicitProtocol: !hasScheme,
      validationError: null,
    };
  } catch {
    return {
      raw,
      normalized: "",
      hostname: "",
      protocol: "",
      hadImplicitProtocol: !hasScheme,
      validationError: "Deze link kon niet veilig worden gelezen. Controleer of de URL volledig is.",
    };
  }
}

export function analyzeLink(input: LinkScanInput, config: AppConfig = defaultConfig): ScanResult {
  if (input.validationError) {
    throw new Error(input.validationError);
  }

  const parsed = new URL(input.normalized);
  const host = input.hostname;
  const trustedDomain = isTrustedDomain(host, config.trustedDomains);
  const rawLower = input.raw.toLowerCase();
  const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();
  const reasons: ScanReason[] = [];
  const evidence = [
    { label: "Domein", value: host },
    { label: "Protocol", value: input.protocol.toUpperCase(), highlighted: input.protocol !== "https" },
    { label: "Pad + query", value: `${parsed.pathname}${parsed.search}` || "/" },
  ];

  if (input.protocol === "http") {
    reasons.push({
      id: "http",
      label: "Geen beveiligde verbinding",
      detail: "De link gebruikt geen HTTPS. Dat is ongebruikelijk voor een betrouwbare login- of betaalpagina.",
      severity: "caution",
    });
  }

  if (SHORTENER_HOSTS.some((item) => host === item || host.endsWith(`.${item}`))) {
    reasons.push({
      id: "shortener",
      label: "Verkorte link",
      detail: "Verkorte links verbergen het echte doel en worden vaak misbruikt in phishingcampagnes.",
      severity: "suspicious",
    });
  }

  if (hasSuspiciousTld(host) || isIpHost(host) || host.startsWith("xn--")) {
    reasons.push({
      id: "host-shape",
      label: "Ongebruikelijk domein",
      detail: "De domeinvorm wijkt af van wat je verwacht bij een officiële organisatie.",
      severity: "suspicious",
    });
  }

  if (parsed.username || parsed.password || rawLower.includes("@")) {
    reasons.push({
      id: "at-sign",
      label: "Misleidende login-structuur",
      detail: "Deze link gebruikt een vorm die het echte doel kan verbergen voor de gebruiker.",
      severity: "high_risk",
    });
  }

  if (host.split(".").length > 4) {
    reasons.push({
      id: "subdomains",
      label: "Veel subdomeinen",
      detail: "Een lange keten van subdomeinen komt vaak voor bij imitatie- of omleidingslinks.",
      severity: "caution",
    });
  }

  if (hasBrandKeyword(host) && !trustedDomain) {
    reasons.push({
      id: "brand-impersonation",
      label: "Merknaam in verdacht domein",
      detail: "De link verwijst naar een merk of banknaam, maar niet via het verwachte officiële domein.",
      severity: "high_risk",
    });
  }

  if (hasSuspiciousTerm(host) || (!trustedDomain && hasSuspiciousTerm(pathAndQuery))) {
    reasons.push({
      id: "manipulative-terms",
      label: "Druk- of verificatietaal in de link",
      detail: "Woorden zoals verify, secure of update worden vaak gebruikt om vertrouwen of urgentie te forceren.",
      severity: "suspicious",
    });
  }

  if (parsed.search.length > 90 || parsed.searchParams.size >= 4 || parsed.pathname.length > 40) {
    reasons.push({
      id: "long-query",
      label: "Onnodig complexe link",
      detail: "Een lange query of ongewone padstructuur kan wijzen op tracking, omleiding of imitatie.",
      severity: "caution",
    });
  }

  if (input.hadImplicitProtocol) {
    reasons.push({
      id: "implicit-protocol",
      label: "Link was onvolledig geplakt",
      detail: "Er stond geen protocol bij de invoer. Controleer extra zorgvuldig of de bron en het domein kloppen.",
      severity: "caution",
    });
  }

  if (reasons.length === 0 && trustedDomain && input.protocol === "https") {
    reasons.push({
      id: "trusted-domain",
      label: "Officieel ogend domein",
      detail: "De link gebruikt HTTPS en het domein past bij een bekende Belgische organisatie of bank.",
      severity: "low",
    });
  }

  if (reasons.length === 0) {
    reasons.push({
      id: "neutral-link",
      label: "Beperkte technische signalen",
      detail: "De link valt niet direct op als phishing, maar controleer nog steeds afzender en context.",
      severity: "low",
    });
  }

  const risk = deriveRiskFromReasons(reasons, "low");

  return {
    kind: "link",
    risk,
    headline:
      risk === "high_risk"
        ? "Deze link lijkt sterk op phishing."
        : risk === "suspicious"
          ? "Deze link verdient extra wantrouwen."
          : risk === "caution"
            ? "Controleer deze link zorgvuldig."
            : "We zien weinig directe alarmsignalen in de link.",
    summary:
      risk === "low"
        ? "De URL oogt technisch rustig, maar verifieer nog steeds via een officieel kanaal."
        : "De structuur van deze URL bevat signalen die vaak samengaan met misleiding of omleiding.",
    reasons,
    recommendedActions: buildRecommendedActions(risk, "link"),
    evidence,
    createdAt: new Date().toISOString(),
  };
}
```

- [ ] **Step 4: Run all tests**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: all tests pass. The existing tests that call `analyzeLink(prepareLinkInput(...))` continue to work because `config` defaults to `defaultConfig`.

- [ ] **Step 5: Run typecheck**

```bash
npm run typecheck
```

Expected: 0 errors.

- [ ] **Step 6: Commit**

```bash
git add src/services/link-analysis.ts src/services/analysis.test.ts
git commit -m "feat: pass AppConfig to analyzeLink for configurable trusted domains"
```

---

## Task 12: Update `emergency.ts` and all call sites

**Files:**
- Modify: `src/repositories/emergency.ts`
- Modify: `app/(tabs)/nood.tsx`

The result.tsx emergency action call site will be updated in Task 15 together with the "Meld dit" button.

- [ ] **Step 1: Write the failing test**

Add to `src/services/analysis.test.ts`:

```typescript
import { getEmergencyActions } from "../repositories/emergency";

test("getEmergencyActions returns safeonweb contact for low risk", () => {
  const actions = getEmergencyActions("low", "link", defaultConfig);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].id, "safeonweb");
});

test("getEmergencyActions returns police and safeonweb for high_risk link", () => {
  const actions = getEmergencyActions("high_risk", "link", defaultConfig);
  const ids = actions.map((a) => a.id);
  assert.ok(ids.includes("police"));
  assert.ok(ids.includes("safeonweb"));
});

test("getEmergencyActions uses contacts from provided config", () => {
  const customConfig: AppConfig = {
    ...defaultConfig,
    emergencyContacts: [
      { id: "safeonweb", label: "Safeonweb", description: "", kind: "web", href: "https://safeonweb.be/nl", variant: "primary" },
    ],
  };
  // No police contact → high_risk still returns what's available
  const actions = getEmergencyActions("high_risk", "link", customConfig);
  assert.ok(actions.every((a) => a.id === "safeonweb"));
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: FAIL — `getEmergencyActions` doesn't accept a third argument yet.

- [ ] **Step 3: Replace `src/repositories/emergency.ts`**

```typescript
import type { EmergencyAction, ScanKind } from "../domain/scan";
import type { RiskLevel } from "../domain/risk";
import type { AppConfig } from "../domain/config";

const defaultChecklist: Record<ScanKind, string[]> = {
  link: [
    "Open de link niet opnieuw en sluit het bericht.",
    "Ga zelf naar de officiële website of app van de organisatie.",
    "Wijzig wachtwoorden als je toch al gegevens hebt ingevuld.",
    "Controleer je bank- en accountmeldingen op misbruik.",
  ],
  phone: [
    "Stop het gesprek of antwoord niet meer op het bericht.",
    "Deel geen codes, betaalgegevens of identiteitsinformatie.",
    "Bel de organisatie terug via een officieel nummer dat je zelf opzoekt.",
    "Blokkeer het nummer als het gesprek manipulatief of herhaald is.",
  ],
  screenshot: [
    "Klik nergens op vanuit het bericht of de afgebeelde pagina.",
    "Controleer afzender, kanaal en timing via officiële kanalen.",
    "Verwijder het bericht pas nadat je het veilig hebt gemeld.",
    "Waarschuw huisgenoten of collega's als het om een lopende campagne lijkt te gaan.",
  ],
  message: [
    "Open links in het bericht niet opnieuw en verwijder het bericht.",
    "Ga zelf naar de officiële website of app van de organisatie.",
    "Wijzig wachtwoorden als je toch al gegevens hebt ingevuld.",
    "Controleer je bank- en accountmeldingen op misbruik.",
  ],
  qr: [
    "Scan de QR-code niet opnieuw en verwijder het bericht.",
    "Ga zelf naar de officiële website of app van de organisatie.",
    "Wijzig wachtwoorden als je toch al gegevens hebt ingevuld.",
    "Controleer je bank- en accountmeldingen op misbruik.",
  ],
};

const bankAppAction: EmergencyAction = {
  id: "bank-app",
  label: "Controleer je bankapp",
  description: "Open alleen de officiële app of website om te controleren of er acties nodig zijn.",
  kind: "web",
  href: "https://safeonweb.be/nl",
  variant: "primary",
};

export function getEmergencyChecklist(kind: ScanKind) {
  return defaultChecklist[kind];
}

export function getEmergencyActions(
  risk: RiskLevel,
  kind: ScanKind,
  config: AppConfig,
): EmergencyAction[] {
  const safeonweb = config.emergencyContacts.find((c) => c.id === "safeonweb");
  const police = config.emergencyContacts.find((c) => c.id === "police");

  if (risk === "low") {
    return safeonweb ? [safeonweb] : [];
  }

  if (kind === "phone") {
    return [safeonweb, bankAppAction].filter((a): a is EmergencyAction => a !== undefined);
  }

  if (risk === "high_risk") {
    return [police, safeonweb].filter((a): a is EmergencyAction => a !== undefined);
  }

  return safeonweb ? [safeonweb] : [];
}
```

- [ ] **Step 4: Run tests**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: all tests pass.

- [ ] **Step 5: Update `app/(tabs)/nood.tsx` to pass config**

In `nood.tsx`, add `useConfig` import and pass config to `getEmergencyActions`:

```typescript
import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";

import { Button } from "../../src/components/Button";
import { Cell } from "../../src/components/Cell";
import { Screen } from "../../src/components/Screen";
import { TopBar } from "../../src/components/TopBar";
import { getEmergencyActions, getEmergencyChecklist } from "../../src/repositories/emergency";
import { useAppState } from "../../src/state/app-state";
import { useConfig } from "../../src/state/ConfigContext";
import { colors } from "../../src/theme/tokens";
import { Row, Stack } from "../../src/components/ui/Layout";
import { Body, Meta, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";

export default function EmergencyScreen() {
  const { currentResult } = useAppState();
  const config = useConfig();
  const scanKind = currentResult?.kind ?? "link";
  const risk = currentResult?.risk ?? "high_risk";
  const checklist = getEmergencyChecklist(scanKind);
  const actions = getEmergencyActions(risk, scanKind, config);

  // ... rest of the component unchanged
```

- [ ] **Step 6: Run typecheck**

```bash
npm run typecheck
```

Expected: 0 errors (or only the pre-existing alerts.tsx import error from Task 9).

- [ ] **Step 7: Commit**

```bash
git add src/repositories/emergency.ts app/(tabs)/nood.tsx src/services/analysis.test.ts
git commit -m "feat: pass AppConfig to getEmergencyActions for configurable emergency contacts"
```

---

## Task 13: Update `app-state.tsx` to pass `config` to `analyzeLink`

**Files:**
- Modify: `src/state/app-state.tsx`

`AppStateProvider` now calls `useConfig()` and passes the result to `analyzeLink` inside `analyzeLinkFlow`.

- [ ] **Step 1: Update `src/state/app-state.tsx`**

Add the `useConfig` import at the top:

```typescript
import { useConfig } from "./ConfigContext";
```

At the top of `AppStateProvider` function body, call the hook:

```typescript
export function AppStateProvider({ children }: PropsWithChildren) {
  const config = useConfig();
  const [state, dispatch] = useReducer(reducer, initialState);
  ...
```

Inside `analyzeLinkFlow`, pass `config` to `analyzeLink`:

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
    const linkResult = analyzeLink(prepared, config);  // ← add config here
    dispatch({ type: "SET_LINK_RESULT", result: linkResult });
    void addScanResult(linkResult);
    return true;
  } catch {
    dispatch({ type: "SET_LINK_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
    return false;
  }
},
```

Also add `config` to the `useMemo` dependency array at the end:

```typescript
[currentResult, state.activeKind, state.lastCompletedKind, state.link, state.phone, state.screenshot, state.message, state.qr, config],
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add src/state/app-state.tsx
git commit -m "feat: pass AppConfig from ConfigContext to analyzeLink in app state"
```

---

## Task 14: Make alerts screen async

**Files:**
- Modify: `app/(tabs)/alerts.tsx`

Replace module-level synchronous `getAlerts()` call with `useEffect` + `useState`. Remove the "lokaal gecureerd" info box. The empty state shows while loading.

- [ ] **Step 1: Replace `app/(tabs)/alerts.tsx`**

```typescript
import { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";

import { AlertCard } from "../../src/components/AlertCard";
import { Screen } from "../../src/components/Screen";
import { TopBar } from "../../src/components/TopBar";
import { alertRepo } from "../../src/repositories/alerts";
import { colors } from "../../src/theme/tokens";
import { Stack } from "../../src/components/ui/Layout";
import { Body, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import type { AlertItem } from "../../src/domain/scan";

export default function AlertsScreen() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);

  useEffect(() => {
    alertRepo.getAlerts().then(setAlerts).catch(() => {
      // empty state already shown
    });
  }, []);

  const isEmpty = alerts.length === 0;

  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow="Live updates"
      title="Recente meldingen"
      description="Een gecureerde feed met phishingpatronen die nu extra aandacht vragen."
    >
      {isEmpty ? (
        <Surface tone="muted" variant="panel" gap="md">
          <Stack align="center" gap="sm">
            <Ionicons name="checkmark-circle-outline" size={32} color={colors.primary} />
            <Title>Geen actieve meldingen</Title>
            <Body color={colors.textSoft} align="center">
              Er zijn momenteel geen phishingmeldingen voor België. Geen nieuws is goed nieuws.
            </Body>
          </Stack>
        </Surface>
      ) : (
        <Stack gap="md">
          {alerts.map((alert, index) => (
            <AlertCard key={alert.id} alert={alert} variant={index === 0 ? "lead" : "brief"} />
          ))}
        </Stack>
      )}
    </Screen>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```

Expected: 0 errors.

- [ ] **Step 3: Run all tests**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: all tests pass.

- [ ] **Step 4: Commit**

```bash
git add app/(tabs)/alerts.tsx
git commit -m "feat: make alerts screen async with repository pattern"
```

---

## Task 15: Add "Meld dit" button to result screen

**Files:**
- Modify: `app/result.tsx`

Add `useConfig()`, pass config to `getEmergencyActions`, extract `rawInput` from the correct flow state, add "Meld dit" ghost button with 2-second confirmation feedback.

- [ ] **Step 1: Replace `app/result.tsx`**

```typescript
import { useEffect, useRef, useState } from "react";
import { Share, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import ViewShot from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { ResultShareCard } from "../src/components/ResultShareCard";

import { Button } from "../src/components/Button";
import { Cell } from "../src/components/Cell";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { RiskBadge } from "../src/components/RiskBadge";
import { Screen } from "../src/components/Screen";
import { getEmergencyActions } from "../src/repositories/emergency";
import { submitReport } from "../src/repositories/remote/reports";
import { useAppState } from "../src/state/app-state";
import { useConfig } from "../src/state/ConfigContext";
import { colors } from "../src/theme/tokens";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Headline, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";

const flowLabels: Record<import("../src/domain/scan").ScanKind, string> = {
  link: "Linkcontrole",
  phone: "Nummercontrole",
  screenshot: "Schermafbeelding",
  message: "Berichtcontrole",
  qr: "QR-controle",
};

function ResultScreen() {
  const { currentResult, linkFlow, phoneFlow, screenshotFlow, messageFlow, qrFlow } = useAppState();
  const config = useConfig();
  const cardRef = useRef<any>(null);
  const [reported, setReported] = useState(false);

  const handleShareCard = async () => {
    if (!cardRef.current) return;
    try {
      const uri = await (cardRef.current as any).capture();
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "image/png" });
      }
    } catch {
      // Sharing failed silently
    }
  };

  useEffect(() => {
    if (!currentResult) {
      router.replace("/");
    }
  }, [currentResult]);

  useEffect(() => {
    if (!currentResult) return;
    if (currentResult.risk === "high_risk") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } else if (currentResult.risk === "suspicious") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [currentResult]);

  if (!currentResult) {
    return null;
  }

  const RISK_LABELS: Record<string, string> = {
    low: "Laag risico",
    caution: "Let op",
    suspicious: "Verdacht",
    high_risk: "Hoog risico",
  };

  const rawInput =
    currentResult.kind === "link"
      ? linkFlow.input.raw
      : currentResult.kind === "phone"
        ? phoneFlow.input.raw
        : currentResult.kind === "screenshot"
          ? (screenshotFlow.input.asset?.uri ?? "")
          : currentResult.kind === "message"
            ? messageFlow.input.raw
            : qrFlow.input.raw;

  const handleShare = async () => {
    await Share.share({
      message: `${RISK_LABELS[currentResult.risk] ?? currentResult.risk}: ${currentResult.headline}\n\n${currentResult.summary}\n\nGecontroleerd met KlikNiet — bescherm jezelf tegen phishing.`,
    });
  };

  const handleMeldDit = () => {
    if (process.env.EXPO_PUBLIC_USE_REMOTE === "true") {
      void submitReport(currentResult, rawInput);
    }
    setReported(true);
    setTimeout(() => setReported(false), 2000);
  };

  const emergencyActions = getEmergencyActions(currentResult.risk, currentResult.kind, config);
  const requiresEmergency = currentResult.risk === "high_risk" || currentResult.risk === "suspicious";

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Analyse voltooid"
      title="Resultaat van de controle"
      description="Gebruik het resultaat als veiligheidscheck, niet als juridisch of forensisch oordeel."
      headerRight={
        <Pressable
          onPress={() => void handleShare()}
          accessibilityRole="button"
          accessibilityLabel="Resultaat delen"
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <Ionicons name="share-outline" size={22} color={colors.primary} />
        </Pressable>
      }
    >
      <Surface tone={requiresEmergency ? "critical" : "tint"} variant="hero" gap="md">
        <Row justify="space-between" align="center">
          <RiskBadge risk={currentResult.risk} />
          <Meta color={requiresEmergency ? colors.danger : colors.textSoft}>{flowLabels[currentResult.kind]}</Meta>
        </Row>
        <Stack gap="xs">
          <Headline>{currentResult.headline}</Headline>
          <Body color={colors.textSecondary}>{currentResult.summary}</Body>
        </Stack>
      </Surface>

      <Surface tone="default" variant="panel" gap="md">
        <Row gap="xs">
          <Ionicons name="search-outline" size={16} color={colors.primary} />
          <Title>Waarom we dit denken</Title>
        </Row>
        <Stack gap="sm">
          {currentResult.reasons.map((reason) => (
            <Cell
              key={reason.id}
              title={reason.label}
              subtitle={reason.detail}
              icon="alert-circle"
              iconColor={reason.severity === "high_risk" ? colors.danger : colors.primary}
              style={{ alignItems: "flex-start" }}
            />
          ))}
        </Stack>
      </Surface>

      <Surface tone="default" variant="panel" gap="md">
        <Title>Waargenomen details</Title>
        <Stack gap="sm">
          {currentResult.evidence.map((item) => (
            <Row key={`${item.label}-${item.value}`} justify="space-between" align="flex-start">
              <Meta color={colors.textSoft}>{item.label}</Meta>
              <Body color={item.highlighted ? colors.danger : colors.text} style={{ flex: 1, textAlign: "right" }}>
                {item.value}
              </Body>
            </Row>
          ))}
        </Stack>
      </Surface>

      <Surface tone="default" variant="panel" gap="md">
        <Title>Wat je nu best doet</Title>
        <Stack gap="sm">
          {currentResult.recommendedActions.map((action) => (
            <Cell
              key={action.id}
              title={action.label}
              subtitle={action.detail}
              icon={action.tone === "danger" ? "warning-outline" : "checkmark-circle-outline"}
              iconColor={action.tone === "danger" ? colors.danger : colors.primary}
              style={{ alignItems: "flex-start" }}
            />
          ))}
        </Stack>
      </Surface>

      <Stack gap="xs">
        {requiresEmergency ? (
          <Button variant={currentResult.risk === "high_risk" ? "danger" : "primary"} onPress={() => router.push("/nood")}>
            Bekijk noodstappen
          </Button>
        ) : (
          <Button onPress={() => router.replace("/")}>Terug naar home</Button>
        )}
        <Button variant="secondary" onPress={() => router.replace("/")}>
          Controleer iets anders
        </Button>
        {emergencyActions.length > 0 ? (
          <Button variant="ghost" onPress={() => router.push("/nood")}>
            Officiële hulpkanalen
          </Button>
        ) : null}
        {reported ? (
          <Body color={colors.textSoft} align="center">Melding verzonden — bedankt</Body>
        ) : (
          <Button variant="ghost" onPress={handleMeldDit}>
            Meld dit
          </Button>
        )}
        <Button
          variant="ghost"
          icon="image-outline"
          onPress={() => void handleShareCard()}
        >
          Deel als afbeelding
        </Button>
      </Stack>

      {/* Off-screen capture target */}
      <ViewShot
        ref={cardRef}
        options={{ format: "png", quality: 1 }}
        style={styles.offscreen}
      >
        <ResultShareCard result={currentResult} />
      </ViewShot>
    </Screen>
  );
}

export default function ResultScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <ResultScreen />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  offscreen: {
    position: "absolute",
    top: -9999,
    left: 0,
  },
});
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```

Expected: 0 errors.

- [ ] **Step 3: Run all tests**

```bash
npx tsx --test src/services/analysis.test.ts
```

Expected: all tests pass.

- [ ] **Step 4: Commit**

```bash
git add app/result.tsx
git commit -m "feat: add Meld dit report button and wire config into result screen"
```

---

## Developer Setup Note (manual steps, not automated)

Before setting `EXPO_PUBLIC_USE_REMOTE=true`, the developer must:

1. Create a Supabase project at supabase.com
2. Create these tables with the exact schema from the design doc (`docs/superpowers/specs/2026-03-29-phase-4a-supabase-backend-design.md`):
   - `alerts` table — Section 3.1
   - `config` table — Section 3.2 (with initial rows for `schema_version`, `trusted_domains`, `emergency_contacts`)
   - `reports` table — Section 3.3
3. Set RLS policies as described in the spec
4. Replace the placeholder values in `.env.local` with real credentials
5. Set `EXPO_PUBLIC_USE_REMOTE=true`

The app works fully with `USE_REMOTE=false` (local mock data, defaultConfig) until this setup is complete.

---

## Self-Review

**Spec coverage check:**

| Spec requirement | Task |
|-----------------|------|
| `alerts` table schema | Task 6 (mapRow) |
| `config` table schema | Task 7 (assembleConfig) |
| `reports` table schema | Task 8 (submitReport) |
| RLS (read-only alerts/config, insert-only reports) | Developer setup note |
| `IAlertRepository` interface | Task 3 |
| `IConfigRepository` interface | Task 3 |
| `AppConfig` domain type + `defaultConfig` | Task 2 |
| Local alert repo | Task 4 |
| Local config repo | Task 4 |
| Supabase singleton | Task 5 |
| Remote alert repo (stale-while-revalidate) | Task 6 |
| Remote config repo (stale-while-revalidate) | Task 7 |
| Report submission (fire-and-forget) | Task 8 |
| Factory (env var selection) | Task 9 |
| `alertRepository` re-export shim | Task 9 |
| `configRepository` re-export shim | Task 9 |
| `ConfigContext` + `useConfig` + `ConfigProvider` | Task 10 |
| `ConfigProvider` wraps `AppStateProvider` in root layout | Task 10 |
| `analyzeLink` accepts `config` param | Task 11 |
| `getEmergencyActions` accepts `config` param | Task 12 |
| `nood.tsx` passes `useConfig()` to `getEmergencyActions` | Task 12 |
| `app-state.tsx` passes config to `analyzeLink` | Task 13 |
| `alerts.tsx` async load | Task 14 |
| "lokaal gecureerd" info box removed | Task 14 |
| `result.tsx` "Meld dit" ghost button | Task 15 |
| "Melding verzonden — bedankt" for 2s | Task 15 |
| `result.tsx` passes `useConfig()` to `getEmergencyActions` | Task 15 |
| `rawInput` extracted from flow state | Task 15 |
| `submitReport` only when `USE_REMOTE=true` | Task 15 |
| Offline fallback chain | Tasks 6, 7 |
| `USE_REMOTE=false` uses local | Tasks 9, 14 |

All spec requirements are covered.

**Type consistency check:** `AppConfig` defined in Task 2, used in Tasks 3, 4, 6, 7, 11, 12, 13. `IAlertRepository` defined in Task 3, implemented in Tasks 4 and 6. `IConfigRepository` defined in Task 3, implemented in Tasks 4 and 7. `alertRepo` exported in Task 9, consumed in Task 14. `configRepo` exported in Task 9, consumed in Task 10.
