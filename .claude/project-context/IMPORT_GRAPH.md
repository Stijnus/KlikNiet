# Import Graph

Local import/reference edges extracted from source files where possible.

## Most connected files

- `src/components/ui/Layout.tsx` → 6 inbound, 0 outbound
- `src/repositories/factory.ts` → 0 inbound, 6 outbound
- `src/components/ui/Typography.tsx` → 5 inbound, 0 outbound
- `src/services/analysis-helpers.ts` → 5 inbound, 0 outbound
- `src/services/analysis.test.ts` → 0 inbound, 5 outbound
- `src/services/link-analysis.ts` → 3 inbound, 1 outbound
- `src/components/AlertCard.tsx` → 0 inbound, 3 outbound
- `src/components/ResultShareCard.tsx` → 0 inbound, 3 outbound
- `src/components/ServiceBanner.tsx` → 0 inbound, 3 outbound
- `src/components/ui/Surface.tsx` → 2 inbound, 1 outbound
- `src/i18n/index.ts` → 1 inbound, 2 outbound
- `src/services/message-analysis.ts` → 1 inbound, 2 outbound
- `src/services/qr-analysis.ts` → 1 inbound, 2 outbound
- `src/components/ActionTile.tsx` → 0 inbound, 2 outbound
- `src/components/Cell.tsx` → 0 inbound, 2 outbound
- `src/domain/scan.ts` → 1 inbound, 1 outbound
- `src/i18n/locales/nl.json` → 2 inbound, 0 outbound
- `src/i18n/types.ts` → 1 inbound, 1 outbound
- `src/services/phone-analysis.ts` → 1 inbound, 1 outbound
- `src/components/FlowHeader.tsx` → 0 inbound, 1 outbound
- `src/components/RiskBadge.tsx` → 1 inbound, 0 outbound
- `src/components/TopBar.tsx` → 1 inbound, 0 outbound
- `src/domain/config.ts` → 0 inbound, 1 outbound
- `src/domain/risk.ts` → 1 inbound, 0 outbound
- `src/i18n/i18n.test.ts` → 0 inbound, 1 outbound
- `src/repositories/interfaces/IAlertRepository.ts` → 1 inbound, 0 outbound
- `src/repositories/interfaces/IConfigRepository.ts` → 1 inbound, 0 outbound
- `src/repositories/local/alerts.ts` → 1 inbound, 0 outbound
- `src/repositories/local/config.ts` → 1 inbound, 0 outbound
- `src/repositories/remote/alerts.ts` → 1 inbound, 0 outbound
- `src/repositories/remote/config.ts` → 1 inbound, 0 outbound
- `src/services/email-header-analysis.ts` → 1 inbound, 0 outbound
- `src/services/screenshot-analysis.ts` → 0 inbound, 1 outbound
- `src/state/ConfigContext.tsx` → 1 inbound, 0 outbound
- `src/state/app-state.tsx` → 0 inbound, 1 outbound
- `android/app/src/main/java/be/klikniet/app/MainActivity.kt` → 0 inbound, 0 outbound
- `android/app/src/main/java/be/klikniet/app/MainApplication.kt` → 0 inbound, 0 outbound
- `app/(tabs)/_layout.tsx` → 0 inbound, 0 outbound
- `app/(tabs)/alerts.tsx` → 0 inbound, 0 outbound
- `app/(tabs)/index.tsx` → 0 inbound, 0 outbound

## Sample edges

- `src/components/ActionTile.tsx` → `src/components/ui/Layout.tsx`
- `src/components/ActionTile.tsx` → `src/components/ui/Typography.tsx`
- `src/components/AlertCard.tsx` → `src/components/ui/Layout.tsx`
- `src/components/AlertCard.tsx` → `src/components/ui/Surface.tsx`
- `src/components/AlertCard.tsx` → `src/components/ui/Typography.tsx`
- `src/components/Cell.tsx` → `src/components/ui/Layout.tsx`
- `src/components/Cell.tsx` → `src/components/ui/Typography.tsx`
- `src/components/FlowHeader.tsx` → `src/components/TopBar.tsx`
- `src/components/ResultShareCard.tsx` → `src/components/RiskBadge.tsx`
- `src/components/ResultShareCard.tsx` → `src/components/ui/Layout.tsx`
- `src/components/ResultShareCard.tsx` → `src/components/ui/Typography.tsx`
- `src/components/ServiceBanner.tsx` → `src/components/ui/Layout.tsx`
- `src/components/ServiceBanner.tsx` → `src/components/ui/Surface.tsx`
- `src/components/ServiceBanner.tsx` → `src/components/ui/Typography.tsx`
- `src/components/ui/Surface.tsx` → `src/components/ui/Layout.tsx`
- `src/domain/config.ts` → `src/domain/scan.ts`
- `src/domain/scan.ts` → `src/domain/risk.ts`
- `src/i18n/i18n.test.ts` → `src/i18n/index.ts`
- `src/i18n/index.ts` → `src/i18n/locales/nl.json`
- `src/i18n/index.ts` → `src/i18n/types.ts`
- `src/i18n/types.ts` → `src/i18n/locales/nl.json`
- `src/repositories/factory.ts` → `src/repositories/interfaces/IAlertRepository.ts`
- `src/repositories/factory.ts` → `src/repositories/interfaces/IConfigRepository.ts`
- `src/repositories/factory.ts` → `src/repositories/local/alerts.ts`
- `src/repositories/factory.ts` → `src/repositories/local/config.ts`
- `src/repositories/factory.ts` → `src/repositories/remote/alerts.ts`
- `src/services/analysis.test.ts` → `src/services/email-header-analysis.ts`
- `src/services/analysis.test.ts` → `src/services/link-analysis.ts`
- `src/services/analysis.test.ts` → `src/services/message-analysis.ts`
- `src/services/analysis.test.ts` → `src/services/phone-analysis.ts`
- `src/services/analysis.test.ts` → `src/services/qr-analysis.ts`
- `src/services/link-analysis.ts` → `src/services/analysis-helpers.ts`
- `src/services/message-analysis.ts` → `src/services/analysis-helpers.ts`
- `src/services/message-analysis.ts` → `src/services/link-analysis.ts`
- `src/services/phone-analysis.ts` → `src/services/analysis-helpers.ts`
- `src/services/qr-analysis.ts` → `src/services/analysis-helpers.ts`
- `src/services/qr-analysis.ts` → `src/services/link-analysis.ts`
- `src/services/screenshot-analysis.ts` → `src/services/analysis-helpers.ts`
- `src/state/app-state.tsx` → `src/state/ConfigContext.tsx`
