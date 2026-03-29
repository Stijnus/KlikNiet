# KlikNiet — Phase 4A: Supabase Backend (Data Layer) Design

**Date:** 2026-03-29
**Status:** Approved
**Scope:** Remote alerts, remote config, repository abstraction, anonymous report submission
**Depends on:** Phase 3 (complete)

---

## 1. Goals

1. Replace hardcoded mock alerts with live data published from Supabase Studio by the developer.
2. Replace hardcoded trusted domains and emergency contacts with remotely configurable values.
3. Allow users to anonymously submit a scanned result as a phishing report.
4. Keep the app fully functional offline — local mock data is always the fallback.

---

## 2. Supabase Project Setup

A new Supabase project is created for KlikNiet. The connection details are stored in `.env.local` (gitignored):

```
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
EXPO_PUBLIC_USE_REMOTE=true
```

During development, `EXPO_PUBLIC_USE_REMOTE=false` bypasses all remote calls and uses local mock data. In production builds it is `true`.

---

## 3. Database Schema

### 3.1 `alerts` table

Published by the developer via Supabase Studio. Read-only from the app (anon key, RLS: select only).

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` primary key | `gen_random_uuid()` default |
| `title` | `text` not null | Short alert title |
| `summary` | `text` not null | 1–3 sentence description |
| `tag` | `text` not null | Category label (e.g. "Banken") |
| `risk` | `text` not null | `low \| caution \| suspicious \| high_risk` |
| `source` | `text` not null | e.g. "KlikNiet redactie" |
| `created_at` | `timestamptz` not null | Publication timestamp |
| `published` | `boolean` not null default `false` | `true` = visible in app |

RLS policy: `SELECT` allowed for `anon` role where `published = true`.

### 3.2 `config` table

Key-value store for remotely updatable app config. Read-only from the app.

| Column | Type | Notes |
|--------|------|-------|
| `key` | `text` primary key | Config key identifier |
| `value` | `jsonb` not null | Arbitrary JSON value |
| `updated_at` | `timestamptz` | Last update timestamp |

Initial rows:

```json
{ "key": "schema_version", "value": 1 }
{ "key": "trusted_domains", "value": ["belfius.be", "kbc.be", "ing.be", "bnpparibasfortis.be", "argenta.be", "beobank.be", "keytradebank.be"] }
{ "key": "emergency_contacts", "value": [
  { "id": "safeonweb", "label": "Open Safeonweb", "description": "Officiële Belgische cybersecuritydienst", "kind": "web", "href": "https://safeonweb.be/nl", "variant": "primary" },
  { "id": "police", "label": "Bel lokale politie", "description": "Meld phishing bij de politie", "kind": "phone", "href": "tel:101", "variant": "secondary" }
]}
```

RLS policy: `SELECT` allowed for `anon` role (all rows).

### 3.3 `reports` table

Anonymous user submissions from the result screen. Insert-only from the app — the developer reviews via Supabase Studio.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` primary key | `gen_random_uuid()` default |
| `scan_kind` | `text` not null | `link \| phone \| screenshot \| message \| qr` |
| `risk_level` | `text` not null | `low \| caution \| suspicious \| high_risk` |
| `headline` | `text` not null | Result headline |
| `summary` | `text` not null | Result summary |
| `reasons` | `jsonb` not null | Array of `ScanReason[]` |
| `input_raw` | `text` not null | The URL / phone number / message text that was scanned |
| `created_at` | `timestamptz` not null | `now()` default |
| `reviewed` | `boolean` not null default `false` | Developer review flag |

RLS policy: `INSERT` allowed for `anon` role. No `SELECT`, `UPDATE`, or `DELETE` from the app.

---

## 4. App Architecture

### 4.1 Repository Interfaces

Two new interfaces define the contract that both local and remote implementations must satisfy:

**`src/repositories/interfaces/IAlertRepository.ts`**
```typescript
import type { AlertItem } from "../../domain/scan";
export interface IAlertRepository {
  getAlerts(): Promise<AlertItem[]>;
}
```

**`src/repositories/interfaces/IConfigRepository.ts`**
```typescript
import type { AppConfig } from "../../domain/config";
export interface IConfigRepository {
  getConfig(): Promise<AppConfig>;
}
```

### 4.2 AppConfig Domain Type

**`src/domain/config.ts`** — new file:
```typescript
import type { EmergencyAction } from "./scan";

export interface AppConfig {
  schemaVersion: number;
  trustedDomains: string[];
  emergencyContacts: EmergencyAction[];
}

export const defaultConfig: AppConfig = {
  schemaVersion: 1,
  trustedDomains: ["belfius.be", "kbc.be", "ing.be", "bnpparibasfortis.be", "argenta.be", "beobank.be", "keytradebank.be"],
  emergencyContacts: [
    { id: "safeonweb", label: "Open Safeonweb", description: "Officiële Belgische cybersecuritydienst", kind: "web", href: "https://safeonweb.be/nl", variant: "primary" },
    { id: "police", label: "Bel lokale politie", description: "Meld phishing bij de politie", kind: "phone", href: "tel:101", variant: "secondary" },
  ],
};
```

### 4.3 Local Implementations (fallback)

**`src/repositories/local/alerts.ts`** — current `alerts.ts` mock data, moved here verbatim. Implements `IAlertRepository`.

**`src/repositories/local/config.ts`** — returns `defaultConfig` from `src/domain/config.ts`. Implements `IConfigRepository`.

### 4.4 Supabase Client

**`src/lib/supabase.ts`** — singleton:
```typescript
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

### 4.5 Remote Implementations (stale-while-revalidate)

**`src/repositories/remote/alerts.ts`** — implements `IAlertRepository`:

1. Read from `@klikniet/cache/alerts` AsyncStorage key → return immediately if present
2. Fetch `alerts` table from Supabase where `published = true`, ordered by `created_at desc`
3. Map Supabase rows to `AlertItem[]`
4. Write result to AsyncStorage cache
5. Return fresh data (or cached data on failure; or local mock if no cache)

**`src/repositories/remote/config.ts`** — implements `IConfigRepository`:

1. Read from `@klikniet/cache/config` AsyncStorage key → return immediately if present
2. Fetch all rows from `config` table
3. Assemble into `AppConfig` — unknown keys ignored, missing keys filled from `defaultConfig`
4. Write result to AsyncStorage cache
5. Return assembled config (or cached; or `defaultConfig` on failure)

### 4.6 Report Submission

**`src/repositories/remote/reports.ts`** — not behind an interface (insert-only, no local fallback needed):
```typescript
export async function submitReport(result: ScanResult, inputRaw: string): Promise<void>
```
- Inserts one row into `reports` table
- Fire-and-forget: errors are silently swallowed
- Never called when `EXPO_PUBLIC_USE_REMOTE=false`

### 4.7 Factory

**`src/repositories/factory.ts`**:
```typescript
const useRemote = process.env.EXPO_PUBLIC_USE_REMOTE === "true";

export const alertRepository: IAlertRepository = useRemote
  ? new RemoteAlertRepository()
  : new LocalAlertRepository();

export const configRepository: IConfigRepository = useRemote
  ? new RemoteConfigRepository()
  : new LocalConfigRepository();
```

### 4.8 Re-export Shims (consumer-facing)

**`src/repositories/alerts.ts`** — replaces current file:
```typescript
export { alertRepository as alertRepo } from "./factory";
// getAlerts() becomes async: alertRepo.getAlerts()
```

**`src/repositories/config.ts`** — new file:
```typescript
export { configRepository as configRepo } from "./factory";
```

---

## 5. Config Context

`AppConfig` is loaded once at app startup in `app/_layout.tsx` and made available via a new React context:

**`src/state/ConfigContext.tsx`**:
```typescript
export const ConfigContext = createContext<AppConfig>(defaultConfig);
export function ConfigProvider({ children }: PropsWithChildren) { ... }
export function useConfig(): AppConfig { return useContext(ConfigContext); }
```

`ConfigProvider` wraps `AppStateProvider` in the root layout. It calls `configRepo.getConfig()` once on mount and stores the result in state. While loading, `defaultConfig` is used — no blank state.

Consumers that need trusted domains or emergency contacts call `useConfig()` instead of reading hardcoded values.

---

## 6. Changes to Existing Files

### `src/services/link-analysis.ts`
- `TRUSTED_BELGIAN_DOMAINS` constant removed
- `analyzeLink(input, config: AppConfig)` — trusted domains passed in from `useConfig()`
- All call sites updated to pass config

### `src/repositories/emergency.ts`
- `commonActions` hardcoded array replaced by `config.emergencyContacts` from `AppConfig`
- `getEmergencyActions(risk, kind, config: AppConfig)` — config passed in
- Call site in `app/result.tsx` updated to use `useConfig()`

### `app/(tabs)/alerts.tsx`
- `getAlerts()` was synchronous. Now async — component uses `useEffect` + `useState` to load alerts on mount, shows existing empty state while loading, re-renders when data arrives.
- Hardcoded `"Deze feed blijft lokaal gecureerd in v1..."` info box removed (no longer true).

### `app/result.tsx`
- Adds `useConfig()` for emergency actions
- Adds "Meld dit" ghost button in the actions stack
- On press: calls `submitReport(currentResult, rawInput)` — fire-and-forget
- Shows brief inline confirmation text ("Melding verzonden — bedankt") for 2 seconds after press
- `rawInput` extracted from the relevant flow state via `useAppState()`

---

## 7. Data Flow Summary

```
App launch
  → ConfigProvider mounts
  → configRepo.getConfig() → AsyncStorage cache (instant) + Supabase fetch (background)
  → AppConfig available to all consumers via useConfig()

Alerts tab focus
  → alertRepo.getAlerts() → AsyncStorage cache (instant) + Supabase fetch (background)
  → AlertItem[] rendered

Result screen — "Meld dit" tapped
  → submitReport(result, rawInput) → Supabase INSERT into reports
  → Confirmation shown for 2s
  → Silent on failure
```

---

## 8. Fallback Chain

| Situation | Alerts | Config |
|-----------|--------|--------|
| Remote on, Supabase reachable | Live Supabase data | Live Supabase data |
| Remote on, Supabase unreachable, cache exists | Cached data | Cached data |
| Remote on, Supabase unreachable, no cache | Local mock data | `defaultConfig` |
| Remote off (`USE_REMOTE=false`) | Local mock data | `defaultConfig` |

---

## 9. Security

- **Anon key only** — the Supabase anon key is safe to ship in the app bundle. It cannot write to `alerts` or `config` (RLS blocks it). It can only INSERT into `reports`.
- **No user data** — reports contain only scan results and raw input. No device ID, no IP stored by the app. Supabase may log IPs at the infrastructure level.
- **No auth** — no user accounts. All operations are anonymous.
- **`.env.local` gitignored** — keys never committed to the repository.

---

## 10. Out of Scope

- Push notifications (P4-07) — separate spec
- Crash reporting / Sentry (P4-04) — separate spec
- Anonymous telemetry (P4-05) — separate spec
- Admin CMS beyond Supabase Studio (P4-08) — separate spec
- User accounts or authentication (Phase 5)
