# Phase 3 — Onboarding, Settings & Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make KlikNiet feel like a complete, polished product — users understand it immediately on first launch, can configure it, share results, and trust it.

**Architecture:** Onboarding is an AsyncStorage-gated full-screen flow shown once on cold launch; the gate lives in the root layout (`app/_layout.tsx`) using Expo Router's `<Redirect>`. Settings replaces the profile tab. All new screens follow the existing `Screen` + `Surface` + token-only styling conventions. Haptics, sharing, and skeleton loading are additive changes to existing screens.

**Tech Stack:** React Native, Expo Router, AsyncStorage (already installed), `expo-haptics` (new), `expo-sharing` + `react-native-view-shot` (new), `react-native-reanimated` (already bundled with Expo)

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `src/utils/time.ts` | Create | `formatTimeAgo(isoDate, now?)` — Dutch relative time formatter |
| `src/services/analysis.test.ts` | Modify | Add 5 formatTimeAgo tests |
| `src/domain/scan.ts` | Modify | Replace `timeAgo: string` with `createdAt: string` on `AlertItem` |
| `src/repositories/alerts.ts` | Modify | Replace hardcoded `timeAgo` strings with ISO `createdAt` dates |
| `src/components/AlertCard.tsx` | Modify | Use `formatTimeAgo(alert.createdAt)` instead of `alert.timeAgo` |
| `src/repositories/onboarding.ts` | Create | AsyncStorage flag: `hasSeenOnboarding`, `markOnboardingSeen` |
| `app/onboarding.tsx` | Create | 3-slide full-screen onboarding flow |
| `app/_layout.tsx` | Modify | Check onboarding flag after fonts load; redirect to `/onboarding` if unseen |
| `app/(tabs)/profiel.tsx` | Modify | Full settings screen: history, clear history, privacy, FAQ, version |
| `app/faq.tsx` | Create | Expandable FAQ accordion, 9 questions |
| `app/result.tsx` | Modify | Add plain-text share button + haptic feedback on result reveal |
| `src/components/ValidatingSkeleton.tsx` | Create | Shimmer skeleton placeholder for `validating` state |
| `app/link-check.tsx` | Modify | Show `ValidatingSkeleton` when `status === "validating"` |
| `app/number-check.tsx` | Modify | Show `ValidatingSkeleton` when `status === "validating"` |
| `app/message-check.tsx` | Modify | Show `ValidatingSkeleton` when `status === "validating"` |
| `app/qr-check.tsx` | Modify | Show `ValidatingSkeleton` when `status === "validating"` |
| `src/components/ResultShareCard.tsx` | Create | Capturable view for image card sharing |
| `app/_layout.tsx` | Modify (again) | Add `animation="fade"` to stack screen transitions |

---

## Task 1: formatTimeAgo utility + fix alerts (P3-07)

**Files:**
- Create: `src/utils/time.ts`
- Modify: `src/services/analysis.test.ts`
- Modify: `src/domain/scan.ts`
- Modify: `src/repositories/alerts.ts`
- Modify: `src/components/AlertCard.tsx`

- [ ] **Step 1: Add 5 tests to `src/services/analysis.test.ts`**

Read the current test file, then append at the end:

```typescript
import assert from "node:assert/strict";
import { formatTimeAgo } from "../utils/time";

// --- formatTimeAgo ---

test("formatTimeAgo returns 'zojuist' for dates less than 60 seconds ago", () => {
  const now = Date.now();
  assert.equal(formatTimeAgo(new Date(now - 30_000).toISOString(), now), "zojuist");
});

test("formatTimeAgo returns Dutch minutes for 1-59 minutes ago", () => {
  const now = Date.now();
  assert.equal(formatTimeAgo(new Date(now - 10 * 60_000).toISOString(), now), "10 minuten geleden");
  assert.equal(formatTimeAgo(new Date(now - 1 * 60_000).toISOString(), now), "1 minuut geleden");
});

test("formatTimeAgo returns Dutch hours for 1-23 hours ago", () => {
  const now = Date.now();
  assert.equal(formatTimeAgo(new Date(now - 3 * 3_600_000).toISOString(), now), "3 uur geleden");
  assert.equal(formatTimeAgo(new Date(now - 1 * 3_600_000).toISOString(), now), "1 uur geleden");
});

test("formatTimeAgo returns Dutch days for 1-6 days ago", () => {
  const now = Date.now();
  assert.equal(formatTimeAgo(new Date(now - 2 * 86_400_000).toISOString(), now), "2 dagen geleden");
  assert.equal(formatTimeAgo(new Date(now - 1 * 86_400_000).toISOString(), now), "1 dag geleden");
});

test("formatTimeAgo returns Dutch weeks for 7+ days ago", () => {
  const now = Date.now();
  assert.equal(formatTimeAgo(new Date(now - 7 * 86_400_000).toISOString(), now), "1 week geleden");
  assert.equal(formatTimeAgo(new Date(now - 14 * 86_400_000).toISOString(), now), "2 weken geleden");
});
```

- [ ] **Step 2: Run tests — confirm they fail**

```bash
npm test 2>&1 | tail -15
```
Expected: `Cannot find module '../utils/time'`

- [ ] **Step 3: Create `src/utils/time.ts`**

```typescript
export function formatTimeAgo(isoDate: string, now = Date.now()): string {
  const diffMs = now - new Date(isoDate).getTime();
  const diffSec = Math.floor(diffMs / 1_000);
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHour = Math.floor(diffMs / 3_600_000);
  const diffDay = Math.floor(diffMs / 86_400_000);
  const diffWeek = Math.floor(diffMs / (7 * 86_400_000));

  if (diffSec < 60) return "zojuist";
  if (diffMin < 60) return diffMin === 1 ? "1 minuut geleden" : `${diffMin} minuten geleden`;
  if (diffHour < 24) return diffHour === 1 ? "1 uur geleden" : `${diffHour} uur geleden`;
  if (diffDay < 7) return diffDay === 1 ? "1 dag geleden" : `${diffDay} dagen geleden`;
  return diffWeek === 1 ? "1 week geleden" : `${diffWeek} weken geleden`;
}
```

- [ ] **Step 4: Run tests**

```bash
npm test 2>&1
```
Expected: 27/27 pass (22 existing + 5 new).

- [ ] **Step 5: Replace `timeAgo` with `createdAt` on `AlertItem` in `src/domain/scan.ts`**

Find:
```typescript
export interface AlertItem {
  id: string;
  title: string;
  summary: string;
  tag: string;
  risk: RiskLevel;
  timeAgo: string;
  source: string;
}
```
Replace with:
```typescript
export interface AlertItem {
  id: string;
  title: string;
  summary: string;
  tag: string;
  risk: RiskLevel;
  createdAt: string;
  source: string;
}
```

- [ ] **Step 6: Update `src/repositories/alerts.ts` — replace hardcoded timeAgo with ISO dates**

Replace the entire file:

```typescript
import type { AlertItem } from "../domain/scan";

const now = Date.now();

const alerts: AlertItem[] = [
  {
    id: "banking-copycat",
    title: "Bankmail golf",
    summary: 'Valse "account geblokkeerd"-mails richten zich opnieuw op klanten van Belgische banken. Log nooit in via links uit een bericht.',
    tag: "Banken",
    risk: "high_risk",
    createdAt: new Date(now - 2 * 3_600_000).toISOString(),
    source: "KlikNiet redactie",
  },
  {
    id: "phishing-calls",
    title: "Trend: phishingtelefoons",
    summary: "Automatische oproepen spelen in op stress en vragen daarna om bank- of identiteitsgegevens via telefoon of WhatsApp.",
    tag: "Telefoon",
    risk: "caution",
    createdAt: new Date(now - 5 * 3_600_000).toISOString(),
    source: "KlikNiet redactie",
  },
  {
    id: "marketplace-payment",
    title: "Valse betaalpagina's op verkoopplatformen",
    summary: "Kopers en verkopers worden naar nep-betaalflows geleid die kaartgegevens of bankcodes onderscheppen.",
    tag: "Marketplace",
    risk: "suspicious",
    createdAt: new Date(now - 24 * 3_600_000).toISOString(),
    source: "KlikNiet redactie",
  },
];

export function getAlerts() {
  return alerts;
}
```

- [ ] **Step 7: Update `src/components/AlertCard.tsx`**

Add the import for `formatTimeAgo` and replace `alert.timeAgo` with computed value:

```typescript
import { StyleSheet, View } from "react-native";

import type { AlertItem } from "../domain/scan";
import { colors, spacing, typography } from "../theme/tokens";
import { formatTimeAgo } from "../utils/time";
import { RiskBadge } from "./RiskBadge";
import { Surface } from "./ui/Surface";
import { Stack, Row } from "./ui/Layout";
import { Typography, Title, Body, Meta } from "./ui/Typography";

type AlertCardProps = {
  alert: AlertItem;
  variant?: "lead" | "brief";
};

export function AlertCard({ alert, variant = "brief" }: AlertCardProps) {
  const lead = variant === "lead";
  const tone = alert.risk === "high_risk" ? "muted" : "default";

  return (
    <Surface
      tone={lead ? "accent" : tone}
      variant={lead ? "editorial" : "panel"}
      padding="md"
      gap="md"
      style={lead && styles.leadCard}
    >
      <Row justify="space-between">
        <RiskBadge risk={alert.risk} />
        <Meta color={colors.textSoft}>{formatTimeAgo(alert.createdAt)}</Meta>
      </Row>

      <Stack gap="xs">
        <Title style={lead && styles.leadTitle}>{alert.title}</Title>
        <Body color={colors.textSecondary}>{alert.summary}</Body>
      </Stack>
      <Meta color={colors.textSoft}>{alert.source} • {alert.tag}</Meta>
    </Surface>
  );
}

const styles = StyleSheet.create({
  leadCard: {
    // any specific lead card overrides
  },
  leadTitle: {
    fontSize: 20,
    lineHeight: 24,
  },
});
```

- [ ] **Step 8: Run typecheck + tests**

```bash
npm run typecheck && npm test 2>&1
```
Expected: clean + 27/27 pass.

- [ ] **Step 9: Commit**

```bash
git add src/utils/time.ts src/services/analysis.test.ts src/domain/scan.ts src/repositories/alerts.ts src/components/AlertCard.tsx
git commit -m "feat: add formatTimeAgo utility; replace hardcoded alert timeAgo with computed createdAt"
```

---

## Task 2: Onboarding persistence (P3-01 foundation)

**Files:**
- Create: `src/repositories/onboarding.ts`

- [ ] **Step 1: Create `src/repositories/onboarding.ts`**

```typescript
import AsyncStorage from "@react-native-async-storage/async-storage";

const ONBOARDING_KEY = "@klikniet/onboarding-complete";

export async function hasSeenOnboarding(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(ONBOARDING_KEY);
    return value === "true";
  } catch {
    return false;
  }
}

export async function markOnboardingSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDING_KEY, "true");
  } catch {
    // Non-fatal — user will see onboarding again next launch
  }
}
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck 2>&1
```
Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add src/repositories/onboarding.ts
git commit -m "feat: add onboarding persistence repository (AsyncStorage flag)"
```

---

## Task 3: Onboarding screen (P3-01)

**Files:**
- Create: `app/onboarding.tsx`

- [ ] **Step 1: Create `app/onboarding.tsx`**

```typescript
import { useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  StyleSheet,
  View,
  type ViewToken,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../src/components/Button";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Headline, Meta } from "../src/components/ui/Typography";
import { markOnboardingSeen } from "../src/repositories/onboarding";
import { colors, spacing } from "../src/theme/tokens";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

type Slide = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  eyebrow: string;
  headline: string;
  body: string;
};

const SLIDES: Slide[] = [
  {
    id: "welcome",
    icon: "shield-checkmark-outline",
    eyebrow: "Welkom bij KlikNiet",
    headline: "Blijf veilig online",
    body: "KlikNiet helpt je phishing te herkennen voordat je schade ondervindt — voor iedereen in België.",
  },
  {
    id: "tools",
    icon: "grid-outline",
    eyebrow: "5 checktools",
    headline: "Controleer links, berichten en QR-codes",
    body: "Plak een URL, telefoonnummer of berichttekst — of scan een QR-code. KlikNiet analyseert de inhoud op veertien phishingpatronen.",
  },
  {
    id: "privacy",
    icon: "phone-portrait-outline",
    eyebrow: "Jouw privacy",
    headline: "Alles blijft op je toestel",
    body: "KlikNiet analyseert 100% lokaal. Geen accounts, geen cloudopslag, geen tracking. Jouw controles zijn alleen van jou.",
  },
];

async function complete() {
  await markOnboardingSeen();
  router.replace("/");
}

export default function OnboardingScreen() {
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList<Slide>>(null);

  const handleViewableChange = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems[0]) {
        setActiveIndex(viewableItems[0].index ?? 0);
      }
    }
  ).current;

  const goNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      listRef.current?.scrollToIndex({ index: activeIndex + 1, animated: true });
    } else {
      void complete();
    }
  };

  const isLast = activeIndex === SLIDES.length - 1;

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom", "left", "right"]}>
      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={handleViewableChange}
        viewabilityConfig={{ viewAreaCoveragePercentThreshold: 50 }}
        renderItem={({ item }) => (
          <View style={styles.slide}>
            <Stack gap="xl" align="center" style={styles.slideInner}>
              <Box
                background={colors.secondaryContainer}
                radius={40}
                width={80}
                height={80}
                align="center"
                justify="center"
              >
                <Ionicons name={item.icon} size={36} color={colors.primary} />
              </Box>
              <Stack gap="md" align="center">
                <Meta color={colors.textSoft} align="center">{item.eyebrow.toUpperCase()}</Meta>
                <Headline align="center">{item.headline}</Headline>
                <Body color={colors.textSecondary} align="center">{item.body}</Body>
              </Stack>
            </Stack>
          </View>
        )}
      />

      <View style={styles.footer}>
        <Row gap="xs" style={styles.dots}>
          {SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, i === activeIndex && styles.dotActive]} />
          ))}
        </Row>

        <Stack gap="xs" style={styles.actions}>
          <Button onPress={goNext}>
            {isLast ? "Aan de slag" : "Volgende"}
          </Button>
          {!isLast ? (
            <Button variant="ghost" onPress={() => void complete()}>
              Overslaan
            </Button>
          ) : null}
        </Stack>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  slide: {
    width: SCREEN_WIDTH,
    flex: 1,
    justifyContent: "center",
  },
  slideInner: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxxl,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  dots: {
    justifyContent: "center",
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.outlineVariant,
  },
  dotActive: {
    width: 20,
    backgroundColor: colors.primary,
  },
  actions: {
    // nothing extra
  },
});
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck 2>&1
```
Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add app/onboarding.tsx
git commit -m "feat: add 3-slide onboarding screen with pagination dots and skip"
```

---

## Task 4: Onboarding gate in root layout (P3-01)

**Files:**
- Modify: `app/_layout.tsx`

- [ ] **Step 1: Read the current `app/_layout.tsx`**

Read the file to understand the current structure.

- [ ] **Step 2: Replace `app/_layout.tsx` with the gated version**

```typescript
import { Redirect, Stack } from "expo-router";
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
import { hasSeenOnboarding } from "../src/repositories/onboarding";
import { colors } from "../src/theme/tokens";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
  });

  const [onboardingReady, setOnboardingReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    hasSeenOnboarding().then((seen) => {
      setNeedsOnboarding(!seen);
      setOnboardingReady(true);
    });
  }, []);

  if (!fontsLoaded || !onboardingReady) {
    return null;
  }

  if (needsOnboarding) {
    return <Redirect href="/onboarding" />;
  }

  return (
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
  );
}
```

Note: `animation: "fade"` is included here — this handles P3-09 (screen transitions) at the same time.

- [ ] **Step 3: Run typecheck + tests**

```bash
npm run typecheck && npm test 2>&1
```
Expected: clean + 27/27 pass.

- [ ] **Step 4: Commit**

```bash
git add app/_layout.tsx
git commit -m "feat: add onboarding gate to root layout; add fade screen transitions"
```

---

## Task 5: Settings screen (P3-02)

**Files:**
- Modify: `app/(tabs)/profiel.tsx`

This fully replaces the current profile screen with a proper settings screen.

- [ ] **Step 1: Replace `app/(tabs)/profiel.tsx`**

```typescript
import { Alert, StyleSheet, Pressable } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "../../src/components/Screen";
import { Surface } from "../../src/components/ui/Surface";
import { TopBar } from "../../src/components/TopBar";
import { Stack, Row, Box } from "../../src/components/ui/Layout";
import { Title, Body, Meta } from "../../src/components/ui/Typography";
import { colors } from "../../src/theme/tokens";
import { clearScanHistory } from "../../src/repositories/scan-history";

type SettingsRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
  chevron?: boolean;
};

function SettingsRow({ icon, title, subtitle, onPress, chevron = true }: SettingsRowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Surface tone="default" variant="panel" padding="md">
        <Row gap="sm" justify="space-between" align="center">
          <Row gap="sm" flex={1} align="center">
            <Box
              background={colors.secondaryContainer}
              radius={18}
              width={36}
              height={36}
              align="center"
              justify="center"
            >
              <Ionicons name={icon} size={18} color={colors.primary} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>{title}</Title>
              <Body color={colors.textSoft}>{subtitle}</Body>
            </Stack>
          </Row>
          {chevron ? <Ionicons name="chevron-forward" size={18} color={colors.textSoft} /> : null}
        </Row>
      </Surface>
    </Pressable>
  );
}

function handleClearHistory() {
  Alert.alert(
    "Geschiedenis wissen",
    "Alle opgeslagen scanresultaten worden permanent verwijderd. Dit kan niet ongedaan worden gemaakt.",
    [
      { text: "Annuleren", style: "cancel" },
      {
        text: "Wissen",
        style: "destructive",
        onPress: () => {
          void clearScanHistory();
        },
      },
    ]
  );
}

export default function SettingsScreen() {
  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow="Instellingen"
      title="Instellingen"
      description="Beheer je gegevens en leer meer over KlikNiet."
    >
      <Stack gap="sm">
        <SettingsRow
          icon="time-outline"
          title="Mijn controles"
          subtitle="Bekijk je scan-geschiedenis"
          onPress={() => router.push("/history")}
        />
        <SettingsRow
          icon="help-circle-outline"
          title="Veelgestelde vragen"
          subtitle="Antwoorden op veelgestelde vragen"
          onPress={() => router.push("/faq")}
        />
        <SettingsRow
          icon="shield-outline"
          title="Privacy"
          subtitle="Geen data, geen accounts, alles blijft lokaal"
          onPress={() => router.push("/privacy")}
        />
        <SettingsRow
          icon="trash-outline"
          title="Wis geschiedenis"
          subtitle="Verwijder alle opgeslagen scanresultaten"
          onPress={handleClearHistory}
          chevron={false}
        />
      </Stack>

      <Surface tone="muted" variant="panel" padding="md">
        <Stack gap={2} align="center">
          <Meta color={colors.textMuted}>KlikNiet versie 1.0.0</Meta>
          <Meta color={colors.textMuted}>Bescherm jezelf. Bescherm anderen.</Meta>
        </Stack>
      </Surface>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
});
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck 2>&1
```
Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add "app/(tabs)/profiel.tsx"
git commit -m "feat: replace profile tab with full settings screen (history, FAQ, privacy, clear history)"
```

---

## Task 6: FAQ screen (P3-03)

**Files:**
- Create: `app/faq.tsx`

- [ ] **Step 1: Create `app/faq.tsx`**

```typescript
import { useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { colors } from "../src/theme/tokens";

type FaqItem = {
  id: string;
  question: string;
  answer: string;
};

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "data",
    question: "Is mijn data veilig?",
    answer: "Ja. KlikNiet verwerkt alles lokaal op je toestel. Geen enkele tekst, link of afbeelding die je invoert wordt naar een server gestuurd of ergens opgeslagen buiten je toestel.",
  },
  {
    id: "offline",
    question: "Werkt de app zonder internet?",
    answer: "Ja, volledig. Alle analyselogica draait lokaal. Je hebt geen internetverbinding nodig om links, nummers, berichten of QR-codes te controleren.",
  },
  {
    id: "clicked",
    question: "Wat als ik al op een verdachte link geklikt heb?",
    answer: "Ga onmiddellijk naar de tab 'Nood en hulp' in de app. Daar vind je stapsgewijze begeleiding: wachtwoorden wijzigen, bank verwittigen, melding doen. Snel handelen beperkt schade.",
  },
  {
    id: "score",
    question: "Hoe werkt de risicoscore?",
    answer: "De app detecteert patronen die typisch zijn voor phishing — verdachte domeinen, urgentietaal, vragen om codes of betalingen, imitatie van bekende merken. Elk patroon heeft een gewicht. De zwaarste signalen bepalen het eindoordeel.",
  },
  {
    id: "accurate",
    question: "Hoe nauwkeurig is de analyse?",
    answer: "KlikNiet is een hulpmiddel, geen garantie. De analyse is gebaseerd op bekende phishingpatronen en heuristische regels. Nieuwe of geavanceerde aanvallen kunnen door de mazen vallen. Gebruik het als extra laag, niet als enige bescherming.",
  },
  {
    id: "channels",
    question: "Welke kanalen kan ik controleren?",
    answer: "Links (URLs), telefoonnummers, schermafbeeldingen (via begeleide checklist), berichten (SMS, WhatsApp, e-mail, Messenger) en QR-codes. Elk kanaal heeft zijn eigen analyselogica.",
  },
  {
    id: "share",
    question: "Kan ik een resultaat delen?",
    answer: "Ja. Op het resultatenscherm vind je een deelknop. Je kunt het resultaat als tekst delen via apps als WhatsApp, e-mail of Berichten — handig om iemand te waarschuwen.",
  },
  {
    id: "history",
    question: "Hoe lang wordt mijn geschiedenis bewaard?",
    answer: "Je geschiedenis wordt lokaal opgeslagen, maximaal 50 scans. Oudere scans worden automatisch verwijderd. Je kunt de volledige geschiedenis ook handmatig wissen via Instellingen.",
  },
  {
    id: "report",
    question: "Hoe meld ik verdachte berichten officieel?",
    answer: "In België kun je verdachte berichten doorsturen naar verdacht@safeonweb.be. Vind je dit te omslachtig? Maak dan een schermafbeelding en bewaar die als bewijs — je kunt altijd later aangifte doen.",
  },
];

function FaqRow({ item }: { item: FaqItem }) {
  const [open, setOpen] = useState(false);

  return (
    <Pressable
      onPress={() => setOpen((v) => !v)}
      accessibilityRole="button"
      accessibilityLabel={item.question}
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Surface tone="default" variant="panel" gap="sm">
        <Row gap="sm" justify="space-between" align="flex-start">
          <Title style={styles.question}>{item.question}</Title>
          <Ionicons
            name={open ? "chevron-up" : "chevron-down"}
            size={18}
            color={colors.textSoft}
          />
        </Row>
        {open ? (
          <Body color={colors.textSecondary}>{item.answer}</Body>
        ) : null}
      </Surface>
    </Pressable>
  );
}

function FaqScreenInner() {
  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Hulp"
      title="Veelgestelde vragen"
      description="Alles wat je wilt weten over hoe KlikNiet werkt en wat je kunt doen."
    >
      <Stack gap="sm">
        {FAQ_ITEMS.map((item) => (
          <FaqRow key={item.id} item={item} />
        ))}
      </Stack>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
  question: {
    flex: 1,
  },
});

export default function FaqScreen() {
  return (
    <ErrorBoundary>
      <FaqScreenInner />
    </ErrorBoundary>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck 2>&1
```
Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add app/faq.tsx
git commit -m "feat: add FAQ screen with 9 expandable accordion items"
```

---

## Task 7: Install expo-haptics + haptic feedback on result (P3-08)

**Files:**
- `package.json` (via expo install)
- Modify: `app/result.tsx`

- [ ] **Step 1: Install expo-haptics**

```bash
cd c:/Github/KlikNiet && npx expo install expo-haptics 2>&1
```
Expected: `expo-haptics` added to `package.json`.

- [ ] **Step 2: Read `app/result.tsx` to understand current structure**

Read the file before editing.

- [ ] **Step 3: Add haptic feedback to `app/result.tsx`**

At the top of the file, add this import after existing imports:
```typescript
import * as Haptics from "expo-haptics";
```

Inside `ResultScreen`, add a `useEffect` that fires haptics when `currentResult` appears. Place it after the existing `useEffect`:

```typescript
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
```

- [ ] **Step 4: Run typecheck**

```bash
npm run typecheck 2>&1
```
Expected: clean.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json app/result.tsx
git commit -m "feat: add haptic feedback on risk result reveal (error/warning/success)"
```

---

## Task 8: Result sharing — plain text (P3-04)

**Files:**
- Modify: `app/result.tsx`

The Share API is built into React Native — no install needed.

- [ ] **Step 1: Add share functionality to `app/result.tsx`**

Add this import at the top:
```typescript
import { Share } from "react-native";
```

Add this helper function inside `ResultScreen` (before the return):
```typescript
  const RISK_LABELS: Record<string, string> = {
    low: "Laag risico",
    caution: "Let op",
    suspicious: "Verdacht",
    high_risk: "Hoog risico",
  };

  const handleShare = async () => {
    await Share.share({
      message: `${RISK_LABELS[currentResult.risk] ?? currentResult.risk}: ${currentResult.headline}\n\n${currentResult.summary}\n\nGecontroleerd met KlikNiet — bescherm jezelf tegen phishing.`,
    });
  };
```

Add a share button to the result screen. Find the `<Screen>` component's `topSlot` prop. Currently it's `topSlot={<FlowHeader />}`. Change it to use `headerRight` on the Screen instead:

Find:
```typescript
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Analyse voltooid"
```

Replace with:
```typescript
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Analyse voltooid"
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
```

Also add `Pressable` to the React Native import at the top of the file:
```typescript
import { Pressable } from "react-native";
```

- [ ] **Step 2: Run typecheck + tests**

```bash
npm run typecheck && npm test 2>&1
```
Expected: clean + 27/27 pass.

- [ ] **Step 3: Commit**

```bash
git add app/result.tsx
git commit -m "feat: add plain-text result sharing via native Share API"
```

---

## Task 9: Loading skeleton for validating state (P3-06)

**Files:**
- Create: `src/components/ValidatingSkeleton.tsx`
- Modify: `app/link-check.tsx`
- Modify: `app/number-check.tsx`
- Modify: `app/message-check.tsx`
- Modify: `app/qr-check.tsx`

- [ ] **Step 1: Create `src/components/ValidatingSkeleton.tsx`**

```typescript
import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { colors, radii, spacing } from "../theme/tokens";

function SkeletonBar({ width, height = 16 }: { width: string | number; height?: number }) {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    ).start();
  }, [opacity]);

  return (
    <Animated.View
      style={[styles.bar, { width, height, opacity }]}
    />
  );
}

export function ValidatingSkeleton() {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <SkeletonBar width="40%" height={12} />
        <SkeletonBar width="80%" height={22} />
        <SkeletonBar width="90%" height={16} />
        <SkeletonBar width="65%" height={16} />
      </View>
      <View style={styles.card}>
        <SkeletonBar width="50%" height={16} />
        <SkeletonBar width="95%" height={14} />
        <SkeletonBar width="85%" height={14} />
        <SkeletonBar width="70%" height={14} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  bar: {
    backgroundColor: colors.surfaceContainerHigh,
    borderRadius: radii.sm,
  },
});
```

- [ ] **Step 2: Update `app/link-check.tsx` to show skeleton when validating**

Read `app/link-check.tsx`. Find the loading indicator (ActivityIndicator) and replace it with `ValidatingSkeleton`. The pattern is: when `status === "validating"`, show the skeleton in place of the main surface content.

In `app/link-check.tsx`, add the import:
```typescript
import { ValidatingSkeleton } from "../src/components/ValidatingSkeleton";
```

Find the `isValidating` check (where ActivityIndicator is rendered) and add a skeleton before the main surface. Currently there's likely a spinner inside the Surface. Replace the spinner approach by wrapping the Surface content conditionally:

After the `const canAnalyze = ...` line, find where the Surface renders and add a validating check. The simplest approach: before the main `<Surface>`, add:

```typescript
      {linkFlow.status === "validating" ? <ValidatingSkeleton /> : null}
```

Remove (or keep hidden) the existing `ActivityIndicator` if it's inside the Surface when validating.

Note: Read the current file first to identify the exact location of the ActivityIndicator and adjust accordingly.

- [ ] **Step 3: Update `app/number-check.tsx`, `app/message-check.tsx`, `app/qr-check.tsx` the same way**

For each file:
1. Add import: `import { ValidatingSkeleton } from "../src/components/ValidatingSkeleton";`
2. Add `{flow.status === "validating" ? <ValidatingSkeleton /> : null}` before the main Surface (using the correct flow variable name: `phoneFlow`, `messageFlow`, `qrFlow`)

- [ ] **Step 4: Run typecheck**

```bash
npm run typecheck 2>&1
```
Expected: clean.

- [ ] **Step 5: Commit**

```bash
git add src/components/ValidatingSkeleton.tsx app/link-check.tsx app/number-check.tsx app/message-check.tsx app/qr-check.tsx
git commit -m "feat: add ValidatingSkeleton shimmer component; show during validating state in all scan flows"
```

---

## Task 10: Error state improvements (P3-11)

**Files:**
- Modify: `app/link-check.tsx`
- Modify: `app/number-check.tsx`
- Modify: `app/message-check.tsx`
- Modify: `app/qr-check.tsx`

Currently errors are shown inline in `InputField`. This task adds a "Probeer opnieuw" affordance when analysis fails (status === "error") and ensures each screen has a clear recovery path.

- [ ] **Step 1: Read `src/state/app-state.tsx` to find the clearLink/clearPhone actions**

Run: `grep -n "clearLink\|clearPhone\|CLEAR_LINK\|CLEAR_PHONE\|clearMessage\|clearQr\|CLEAR_SCREENSHOT" src/state/app-state.tsx`

Identify which clear/reset actions are available for each flow.

- [ ] **Step 2: Update `app/link-check.tsx` — add error state with retry button**

Read `app/link-check.tsx`. Find where `linkFlow.error` is displayed. After the error display, add a retry button that clears the error by re-setting the current input value. The pattern:

```typescript
{linkFlow.status === "error" ? (
  <Button
    variant="ghost"
    icon="refresh-outline"
    onPress={() => setLinkInput(linkFlow.input.raw)}
    accessibilityLabel="Probeer opnieuw"
  >
    Probeer opnieuw
  </Button>
) : null}
```

Place this after the `InputField` (or after where the error is shown).

- [ ] **Step 3: Apply the same pattern to `app/number-check.tsx`, `app/message-check.tsx`, `app/qr-check.tsx`**

For each, add a "Probeer opnieuw" `Button variant="ghost"` that re-triggers the input by re-setting the current input value when `status === "error"`. Use the relevant flow state and setter:
- `number-check.tsx`: `phoneFlow.status === "error"`, `setPhoneInput(phoneFlow.input.raw)`
- `message-check.tsx`: `messageFlow.status === "error"`, `setMessageInput(messageFlow.input.raw)`
- `qr-check.tsx`: `qrFlow.status === "error"`, `setQrInput(qrFlow.input.raw)`

- [ ] **Step 4: Run typecheck**

```bash
npm run typecheck 2>&1
```
Expected: clean.

- [ ] **Step 5: Commit**

```bash
git add app/link-check.tsx app/number-check.tsx app/message-check.tsx app/qr-check.tsx
git commit -m "feat: add retry button to error state in all scan flow screens"
```

---

## Task 11: Image card sharing — install + implement (P3-05)

**Files:**
- `package.json` (via expo install)
- Create: `src/components/ResultShareCard.tsx`
- Modify: `app/result.tsx`

- [ ] **Step 1: Install react-native-view-shot and expo-sharing**

```bash
cd c:/Github/KlikNiet && npx expo install react-native-view-shot expo-sharing 2>&1
```
Expected: both packages added to `package.json`.

- [ ] **Step 2: Create `src/components/ResultShareCard.tsx`**

This is a non-rendered component that captures a styled card as an image:

```typescript
import { forwardRef } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import type { ScanResult } from "../domain/scan";
import { colors, radii, spacing } from "../theme/tokens";
import { RiskBadge } from "./RiskBadge";
import { Body, Headline, Meta } from "./ui/Typography";
import { Stack, Row } from "./ui/Layout";

type Props = {
  result: ScanResult;
};

const KIND_LABELS: Record<ScanResult["kind"], string> = {
  link: "Linkscan",
  phone: "Nummercheck",
  screenshot: "Screenshotcheck",
  message: "Berichtcheck",
  qr: "QR-check",
};

export const ResultShareCard = forwardRef<View, Props>(({ result }, ref) => {
  return (
    <View ref={ref} style={styles.card} collapsable={false}>
      <Row justify="space-between" align="center" style={styles.header}>
        <Row gap="xs" align="center">
          <Ionicons name="shield-checkmark" size={16} color={colors.primary} />
          <Meta color={colors.primary}>KlikNiet</Meta>
        </Row>
        <Meta color={colors.textSoft}>{KIND_LABELS[result.kind]}</Meta>
      </Row>
      <Stack gap="sm" style={styles.body}>
        <RiskBadge risk={result.risk} />
        <Headline>{result.headline}</Headline>
        <Body color={colors.textSecondary}>{result.summary}</Body>
      </Stack>
      <Meta color={colors.textMuted} style={styles.footer}>
        klikniet.be — Bescherm jezelf tegen phishing
      </Meta>
    </View>
  );
});

ResultShareCard.displayName = "ResultShareCard";

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.md,
    width: 340,
  },
  header: {
    // row layout
  },
  body: {
    // stack layout
  },
  footer: {
    marginTop: spacing.xs,
  },
});
```

- [ ] **Step 3: Update `app/result.tsx` to add image card sharing**

Add these imports:
```typescript
import { useRef } from "react";
import { View } from "react-native";
import ViewShot from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { ResultShareCard } from "../src/components/ResultShareCard";
```

Inside `ResultScreen`, add a ref and a handler:
```typescript
  const cardRef = useRef<ViewShot>(null);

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
```

Render the share card off-screen (positioned absolutely outside the visible area) so it can be captured without being visible:
```typescript
      {/* Off-screen capture target */}
      <ViewShot
        ref={cardRef}
        options={{ format: "png", quality: 1 }}
        style={styles.offscreen}
      >
        <ResultShareCard result={currentResult} />
      </ViewShot>
```

Add to StyleSheet at the bottom of result.tsx:
```typescript
const styles = StyleSheet.create({
  offscreen: {
    position: "absolute",
    top: -9999,
    left: 0,
  },
});
```

Update `handleShare` to include the image share option by adding a second button next to the text share button. Replace the existing share button in `headerRight` with a menu, or add a second share button in the action area:

In the `<Stack gap="xs">` buttons at the bottom, add:
```typescript
        <Button
          variant="ghost"
          icon="image-outline"
          onPress={() => void handleShareCard()}
        >
          Deel als afbeelding
        </Button>
```

- [ ] **Step 4: Run typecheck**

```bash
npm run typecheck 2>&1
```
Expected: no new errors (ViewShot types may require `any` cast as shown above — acceptable).

- [ ] **Step 5: Run tests**

```bash
npm test 2>&1
```
Expected: 27/27 pass.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/components/ResultShareCard.tsx app/result.tsx
git commit -m "feat: add image card sharing via react-native-view-shot and expo-sharing"
```

---

## Task 12: Dutch copy audit (P3-10)

**Files:**
- Various — manual review pass

This task requires human judgment. Below is the checklist to work through.

- [ ] **Step 1: Review all user-facing strings in new Phase 3 screens**

Check each of these files and verify:
- All Dutch text is natural, not translated/awkward
- Consistent verb: "controleer" (not "check", "scan", "verifieer" — unless contextually better)
- Risk levels described calmly: "Hoog risico" not "GEVAAR"
- Error messages are actionable: tell the user what to do, not just what went wrong
- Button labels are verbs: "Analyseer", "Deel", "Wis", not "OK", "Submit"

Files to check:
1. `app/onboarding.tsx` — all slide copy
2. `app/(tabs)/profiel.tsx` — settings labels and descriptions
3. `app/faq.tsx` — all 9 Q&A pairs
4. `app/result.tsx` — share text format, button labels
5. `src/components/ValidatingSkeleton.tsx` — no copy (skip)
6. `src/repositories/alerts.ts` — alert titles and summaries

- [ ] **Step 2: Fix any issues found**

Make targeted edits using the Edit tool for any copy that needs improvement.

- [ ] **Step 3: Run typecheck + tests**

```bash
npm run typecheck && npm test 2>&1
```
Expected: clean + 27/27 pass.

- [ ] **Step 4: Commit**

```bash
git add -u
git commit -m "fix: Dutch copy audit — improve clarity and consistency across Phase 3 screens"
```

---

## Summary

After this plan completes, Phase 3 exit criteria are satisfied:

| Criterion | Task(s) |
|-----------|---------|
| `formatTimeAgo` replaces hardcoded alert times | Task 1 |
| Onboarding shown once on cold launch | Tasks 2, 3, 4 |
| Settings screen with history, FAQ, clear history, privacy | Task 5 |
| FAQ screen with 9 expandable questions | Task 6 |
| Haptic feedback on risk result | Task 7 |
| Plain-text result sharing | Task 8 |
| Loading skeleton during validating state | Task 9 |
| Error states have retry button | Task 10 |
| Image card sharing | Task 11 |
| Fade screen transitions | Task 4 (included in root layout) |
| Dutch copy audit | Task 12 |
| Typecheck clean, 27 tests passing | All tasks |
