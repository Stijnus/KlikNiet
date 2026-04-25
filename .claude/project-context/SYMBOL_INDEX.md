# Symbol Index

Best-effort top-level symbols and route hints extracted from source files.

## `android/app/src/main/java/be/klikniet/app/MainActivity.kt`
- `MainActivity`

## `android/app/src/main/java/be/klikniet/app/MainApplication.kt`
- `MainApplication`

## `app/(tabs)/_layout.tsx`
- `TabIcon`

## `app/(tabs)/profiel.tsx`
- `SettingsRow`
- `handleClearHistory`

## `app/email-header-check.tsx`
- `EmailHeaderCheckScreen`

## `app/faq.tsx`
- `FaqRow`
- `FaqScreenInner`

## `app/history.tsx`
- `formatDate`
- `HistoryScreen`

## `app/link-check.tsx`
- `LinkCheckScreen`

## `app/message-check.tsx`
- `MessageCheckScreen`

## `app/number-check.tsx`
- `NumberCheckScreen`

## `app/onboarding.tsx`
- `goNext`

## `app/qr-check.tsx`
- `QrCheckScreen`
- `handleScanQr`

## `app/result.tsx`
- `ResultScreen`
- `handleShareCard`
- `handleMeldDit`
- `handleShare`

## `app/screenshot-check.tsx`
- `ScreenshotCheckScreen`

## `src/components/AlertCard.tsx`
- `AlertCard`

## `src/components/Button.tsx`
- `Button`
- `content`

## `src/components/Cell.tsx`
- `content`

## `src/components/ErrorBoundary.tsx`
- `ErrorBoundary`

## `src/components/FlowHeader.tsx`
- `FlowHeader`

## `src/components/InputField.tsx`
- `InputField`

## `src/components/ResultShareCard.tsx`
- `ResultShareCard`

## `src/components/RiskBadge.tsx`
- `RiskBadge`

## `src/components/Screen.tsx`
- `Screen`
- `content`

## `src/components/ServiceBanner.tsx`
- `ServiceBanner`

## `src/components/TopBar.tsx`
- `TopBar`

## `src/components/ValidatingSkeleton.tsx`
- `SkeletonBar`
- `ValidatingSkeleton`

## `src/components/ui/Layout.tsx`
- `getSpacing`

## `src/components/ui/Surface.tsx`
- `gradientTone`

## `src/components/ui/Typography.tsx`
- `Display`
- `Headline`
- `Title`
- `Body`
- `Meta`
- `Label`

## `src/i18n/index.ts`
- `t`
- `getLocale`
- `detectLocale`
- `useLocale`
- `update`

## `src/providers/AppProviders.tsx`
- `AppProviders`

## `src/repositories/emergency.ts`
- `getEmergencyChecklist`
- `getEmergencyActions`

## `src/repositories/local/alerts.ts`
- `LocalAlertRepository`

## `src/repositories/local/config.ts`
- `LocalConfigRepository`

## `src/repositories/onboarding.ts`
- `publish`
- `subscribeToOnboarding`

## `src/repositories/remote/alerts.ts`
- `mapRow`
- `RemoteAlertRepository`

## `src/repositories/remote/config.ts`
- `assembleConfig`
- `RemoteConfigRepository`

## `src/services/analysis-helpers.ts`
- `getHighestRisk`
- `deriveRiskFromReasons`
- `buildRecommendedActions`

## `src/services/domain-age.ts`
- `buildDomainAgeReasons`
- `buildDomainAgeEvidence`

## `src/services/email-header-analysis.ts`
- `buildEmailHeaderReasons`
- `buildEmailHeaderEvidence`
- `prepareEmailHeaderInput`

## `src/services/link-analysis.ts`
- `normalizeHostname`
- `isTrustedDomain`
- `hasBrandKeyword`
- `hasSuspiciousTerm`
- `hasSuspiciousTld`
- `isIpHost`
- `prepareLinkInput`
- `analyzeLink`

## `src/services/message-analysis.ts`
- `extractUrls`
- `containsAny`
- `prepareMessageInput`
- `analyzeMessage`

## `src/services/phone-analysis.ts`
- `preparePhoneInput`
- `plusCount`
- `analyzePhone`

## `src/services/phone-reputation.ts`
- `callTypeLabel`
- `buildTellowsReasons`
- `buildTellowsEvidence`

## `src/services/qr-analysis.ts`
- `prepareQrInput`
- `analyzeQr`

## `src/services/screenshot-analysis.ts`
- `getScreenshotSignalDefinitions`
- `createInitialScreenshotSignalSelection`
- `getSelectedScreenshotSignals`
- `validateScreenshotInput`
- `getSignalReason`
- `analyzeScreenshotChecklist`

## `src/services/url-reputation.ts`
- `buildSafeBrowsingReasons`
- `buildSafeBrowsingEvidence`
- `buildVirusTotalReasons`
- `buildVirusTotalEvidence`

## `src/state/ConfigContext.tsx`
- `resolveLocale`
- `ConfigProvider`
- `useConfig`
- `useUpdateConfig`

## `src/state/app-state.tsx`
- `createEmptyLinkInput`
- `createEmptyPhoneInput`
- `createEmptyScreenshotInput`
- `createEmptyMessageInput`
- `createEmptyQrInput`
- `createEmptyEmailHeaderInput`
- `getDraftStatus`
- `getScreenshotStatus`
- `createScreenshotAsset`
- `reducer`
- `AppStateProvider`
- `useAppState`

## `src/theme/tokens.ts`
- `withOpacity`

## `src/utils/time.ts`
- `formatTimeAgo`

## `supabase/functions/domain-age/index.ts`
- `extractRegistrableDomain`

## `supabase/functions/email-header/index.ts`
- `extractAuth`
- `extractDomain`
- `email`

## `supabase/functions/virus-total/index.ts`
- `urlToBase64Id`
