# Query Context

Query: `email verification alerts`
Tokens: `email, verification, alerts`

## Ranked files to read first

## `app/(tabs)/alerts.tsx`
- score: **24.872**
- estimated tokens: **~511**
- reasons:
  - path token 'alerts'
  - filename contains 'alerts'
  - routing hint 'alerts'
  - recent hotspot
  - co-change with app/(tabs)/index.tsx

## `src/repositories/alerts.ts`
- score: **22.316**
- estimated tokens: **~14**
- reasons:
  - path token 'alerts'
  - filename contains 'alerts'
  - routing hint 'alerts'
  - recent hotspot

## `src/repositories/local/alerts.ts`
- score: **18.85**
- estimated tokens: **~359**
- reasons:
  - path token 'alerts'
  - filename contains 'alerts'
  - routing hint 'alerts'

## `app/number-check.tsx`
- score: **18.633**
- estimated tokens: **~1,294**
- reasons:
  - important file
  - recent hotspot
  - co-change with app/email-header-check.tsx
  - co-change with app/result.tsx
  - co-change with src/state/app-state.tsx
  - co-change with app/link-check.tsx

## `app/link-check.tsx`
- score: **17.92**
- estimated tokens: **~1,324**
- reasons:
  - important file
  - recent hotspot
  - co-change with app/email-header-check.tsx
  - co-change with app/result.tsx
  - co-change with src/state/app-state.tsx
  - co-change with app/number-check.tsx

## `src/repositories/remote/alerts.ts`
- score: **17.818**
- estimated tokens: **~437**
- reasons:
  - path token 'alerts'
  - filename contains 'alerts'
  - routing hint 'alerts'

## `app/email-header-check.tsx`
- score: **16.481**
- estimated tokens: **~1,179**
- reasons:
  - filename contains 'email'
  - important file
  - recent hotspot
  - co-change with app/link-check.tsx
  - co-change with app/number-check.tsx
  - co-change with app/message-check.tsx

## `app/result.tsx`
- score: **14.522**
- estimated tokens: **~2,948**
- reasons:
  - important file
  - recent hotspot
  - co-change with src/repositories/alerts.ts
  - co-change with app/email-header-check.tsx
  - co-change with app/link-check.tsx
  - co-change with app/number-check.tsx

## `app/screenshot-check.tsx`
- score: **13.749**
- estimated tokens: **~1,701**
- reasons:
  - important file
  - recent hotspot
  - co-change with app/email-header-check.tsx
  - co-change with app/result.tsx
  - co-change with src/state/app-state.tsx
  - co-change with app/link-check.tsx

## `app/message-check.tsx`
- score: **13.6**
- estimated tokens: **~1,578**
- reasons:
  - important file
  - recent hotspot
  - co-change with app/email-header-check.tsx
  - co-change with app/link-check.tsx
  - co-change with app/number-check.tsx
  - co-change with app/qr-check.tsx

## `app/qr-check.tsx`
- score: **12.443**
- estimated tokens: **~1,594**
- reasons:
  - important file
  - recent hotspot
  - co-change with app/email-header-check.tsx
  - co-change with app/link-check.tsx
  - co-change with app/number-check.tsx
  - co-change with app/message-check.tsx

## `package.json`
- score: **10.258**
- estimated tokens: **~341**
- reasons:
  - important file
  - entrypoint hint
  - recent hotspot
  - co-change with app/result.tsx
  - co-change with package-lock.json

## `src/repositories/factory.ts`
- score: **9.217**
- estimated tokens: **~176**
- reasons:
  - co-change with src/repositories/alerts.ts
  - referenced by src/repositories/local/alerts.ts
  - referenced by src/repositories/remote/alerts.ts

## `app/(tabs)/_layout.tsx`
- score: **8.509**
- estimated tokens: **~956**
- reasons:
  - recent hotspot
  - co-change with app/(tabs)/alerts.tsx
  - co-change with app/number-check.tsx
  - co-change with app/(tabs)/index.tsx
  - co-change with app/message-check.tsx
  - co-change with app/qr-check.tsx

## `src/services/analysis.test.ts`
- score: **6.868**
- estimated tokens: **~8,165**
- reasons:
  - recent hotspot
  - co-change with src/repositories/alerts.ts
  - co-change with src/repositories/local/alerts.ts
  - referenced by src/services/email-header-analysis.ts
  - co-change with src/services/email-header-analysis.ts
  - co-change with src/state/app-state.tsx

## `src/services/email-header-analysis.ts`
- score: **6.539**
- estimated tokens: **~1,466**
- reasons:
  - filename contains 'email'
  - co-change with src/state/app-state.tsx

## `app/(tabs)/index.tsx`
- score: **6.381**
- estimated tokens: **~1,846**
- reasons:
  - entrypoint hint
  - recent hotspot
  - co-change with app/(tabs)/alerts.tsx
  - co-change with app/screenshot-check.tsx

## `app/onboarding.tsx`
- score: **5.94**
- estimated tokens: **~1,224**
- reasons:
  - important file
  - co-change with src/repositories/alerts.ts
  - co-change with app/result.tsx
  - co-change with app/(tabs)/index.tsx
  - co-change with app/screenshot-check.tsx

## `supabase/functions/email-header/index.ts`
- score: **5.481**
- estimated tokens: **~1,246**
- reasons:
  - symbol match 'email'
  - entrypoint hint

## `docs/superpowers/specs/2026-04-02-p5-04-email-header-analysis-design.md`
- score: **5.152**
- estimated tokens: **~2,036**
- reasons:
  - filename contains 'email'

## How to use this

1. Read the top 3–8 files first.
2. Add import-graph neighbors for any file that appears central.
3. Only then run scoped search if the hypothesis is still weak.
