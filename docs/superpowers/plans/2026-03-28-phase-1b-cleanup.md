# Phase 1B — Cleanup & Quality Gate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close all Phase 1 gaps so the codebase is store-submittable: zero dead code, zero hardcoded color literals, accessible interactive elements, per-screen error isolation, and deep-link to Settings for permanent permission denial.

**Architecture:** Pure cleanup pass — no new features, no new screens. Every change targets a specific gap from the spec's "Known Gaps" table. Tasks are ordered by dependency: dead code first (smallest diff, no risk), then tokens (enables everything else), then UX polish (TopBar, accessibility, input limits, ErrorBoundary, Linking).

**Tech Stack:** React Native, Expo Router, TypeScript strict, `expo-linking` (already in Expo SDK)

**Out of scope for this plan (manual/design work):** P1B-09 (app icon & splash assets), P1B-10 (device smoke tests), P1B-11 (store listing metadata)

---

## File Map

| File | Action | What changes |
|------|--------|--------------|
| `src/domain/risk.ts` | Modify | Delete `assessLinkRisk`, `assessPhoneRisk`, `nextScreenshotRisk`, `riskDefinitions`, `RISK_CONFIG` |
| `src/components/RiskPanel.tsx` | Delete | Unused component |
| `src/components/FlowEntryCard.tsx` | Delete | Unused component |
| `src/components/SectionHeader.tsx` | Delete | Unused component |
| `src/theme/tokens.ts` | Modify | Add `suspiciousMuted`, `suspiciousTint`, `brandTint`, `brandSoftMuted` tokens |
| `src/components/ActionTile.tsx` | Modify | Replace hardcoded `rgba` with tokens; add `accessibilityLabel` + `accessibilityRole` |
| `src/components/InputField.tsx` | Modify | Replace hardcoded `rgba` with token; add `maxLength` prop |
| `app/(tabs)/index.tsx` | Modify | Replace hardcoded `rgba` with tokens |
| `src/components/TopBar.tsx` | Modify | Make notification dot conditional; add `accessibilityLabel` to back button |
| `src/components/Button.tsx` | Modify | Add `accessibilityLabel` prop |
| `src/state/app-state.tsx` | Modify | Add `Linking.openSettings()` call when `canAskAgain: false` |
| `app/_layout.tsx` | No change | Root ErrorBoundary stays |
| `app/link-check.tsx` | Modify | Wrap in per-screen ErrorBoundary |
| `app/number-check.tsx` | Modify | Wrap in per-screen ErrorBoundary |
| `app/screenshot-check.tsx` | Modify | Wrap in per-screen ErrorBoundary |
| `app/result.tsx` | Modify | Wrap in per-screen ErrorBoundary |

---

## Task 1: Remove deprecated risk functions (P1B-01)

**Files:**
- Modify: `src/domain/risk.ts`

> No tests needed — these functions are not called anywhere. Typecheck confirms removal is safe.

- [ ] **Step 1: Verify nothing imports the dead exports**

Run:
```bash
cd /c/Github/KlikNiet && grep -r "assessLinkRisk\|assessPhoneRisk\|nextScreenshotRisk\|riskDefinitions\|RISK_CONFIG" --include="*.ts" --include="*.tsx" src/ app/
```
Expected: zero results (only `src/domain/risk.ts` itself defines them — no consumers).

- [ ] **Step 2: Delete the dead exports from `src/domain/risk.ts`**

Remove lines 70–143 (the `riskDefinitions` export, `RISK_CONFIG` alias, and the three deprecated functions). The file should end after the closing `}` of `riskConfig` on line 68.

Replace the full content of `src/domain/risk.ts` with:

```typescript
import { colors } from "../theme/tokens";

export type RiskLevel = "low" | "caution" | "suspicious" | "high_risk";
export type RiskActionTone = "gentle" | "careful" | "firm" | "urgent";

export interface RiskDefinition {
  title: string;
  description: string;
  actionTone: RiskActionTone;
  actions: string[];
  ui: {
    badgeLabel: string;
    accent: string;
    surface: string;
    text: string;
  };
}

export const riskConfig: Record<RiskLevel, RiskDefinition> = {
  low: {
    title: "We zien weinig directe signalen",
    description: "De inhoud oogt voorlopig rustig, maar blijf altijd alert voor context en timing.",
    actionTone: "gentle",
    actions: ["Bewaar als referentie", "Blijf basiscontrole toepassen"],
    ui: {
      badgeLabel: "Laag risico",
      accent: colors.onSecondaryContainer,
      surface: colors.secondaryContainer,
      text: colors.onSecondaryContainer,
    },
  },
  caution: {
    title: "Er zijn lichte waarschuwingssignalen",
    description: "Controleer afzender, taalgebruik en urgentie voordat je verdergaat.",
    actionTone: "careful",
    actions: ["Controleer extra details", "Open niets zonder bevestiging"],
    ui: {
      badgeLabel: "Gemiddeld",
      accent: colors.secondary,
      surface: colors.surfaceContainerHigh,
      text: colors.secondary,
    },
  },
  suspicious: {
    title: "Meerdere patronen voelen niet betrouwbaar",
    description: "Open niets en deel geen informatie tot je de bron hebt bevestigd.",
    actionTone: "firm",
    actions: ["Stop en verifieer", "Gebruik alleen officiële kanalen"],
    ui: {
      badgeLabel: "Verdacht",
      accent: colors.tertiary,
      surface: colors.tertiaryFixed,
      text: colors.tertiary,
    },
  },
  high_risk: {
    title: "Sterke kans op phishing of misbruik",
    description: "Neem meteen afstand, meld het incident en bescherm accounts of betaalmiddelen.",
    actionTone: "urgent",
    actions: ["Vraag meteen hulp", "Beveilig accounts en bankgegevens"],
    ui: {
      badgeLabel: "Hoog risico",
      accent: colors.danger,
      surface: colors.errorContainer,
      text: colors.danger,
    },
  },
};
```

- [ ] **Step 3: Run typecheck**

```bash
cd /c/Github/KlikNiet && npm run typecheck
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
cd /c/Github/KlikNiet && git add src/domain/risk.ts && git commit -m "refactor: remove deprecated assessLinkRisk, assessPhoneRisk, nextScreenshotRisk, riskDefinitions, RISK_CONFIG"
```

---

## Task 2: Delete unused components (P1B-02)

**Files:**
- Delete: `src/components/RiskPanel.tsx`
- Delete: `src/components/FlowEntryCard.tsx`
- Delete: `src/components/SectionHeader.tsx`

- [ ] **Step 1: Verify no imports exist**

```bash
cd /c/Github/KlikNiet && grep -r "RiskPanel\|FlowEntryCard\|SectionHeader" --include="*.ts" --include="*.tsx" src/ app/
```
Expected: only the component definition files themselves — no consumers.

- [ ] **Step 2: Delete the files**

```bash
cd /c/Github/KlikNiet && rm src/components/RiskPanel.tsx src/components/FlowEntryCard.tsx src/components/SectionHeader.tsx
```

- [ ] **Step 3: Run typecheck**

```bash
cd /c/Github/KlikNiet && npm run typecheck
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
cd /c/Github/KlikNiet && git add -A && git commit -m "refactor: delete unused RiskPanel, FlowEntryCard, SectionHeader components"
```

---

## Task 3: Add missing color tokens (P1B-03 prerequisite)

**Files:**
- Modify: `src/theme/tokens.ts`

The four hardcoded `rgba()` values in the codebase map to:

| Hardcoded value | Semantic meaning | New token name |
|----------------|-----------------|----------------|
| `rgba(146, 0, 40, 0.65)` | Muted warning text (tertiary at 65%) | `suspiciousMuted` |
| `rgba(146, 0, 40, 0.05)` | Warning tile background tint | `suspiciousTint` |
| `rgba(0, 68, 148, 0.4)` | Focus ring border (primary at 40%) | Already exists as `colors.focusRing` — no new token needed |
| `rgba(0, 68, 148, 0.18)` | Decorative icon fill (primary at 18%) | `brandTint` |
| `rgba(213, 227, 252, 0.45)` | Decorative backdrop (secondaryContainer at 45%) | `brandSoftMuted` |

- [ ] **Step 1: Add tokens to `src/theme/tokens.ts`**

In `src/theme/tokens.ts`, find the `// Status` section in the `colors` export object (around line 91) and add the two new tokens after `suspiciousSoft`:

```typescript
  // Status
  success: baseColors.onSecondaryContainer,
  successSoft: baseColors.secondaryContainer,
  caution: "#7B661A",
  cautionSoft: "#F3E9C5",
  suspicious: baseColors.tertiary,
  suspiciousSoft: baseColors.tertiaryFixed,
  suspiciousMuted: withOpacity(baseColors.tertiary, 0.65),
  suspiciousTint: withOpacity(baseColors.tertiary, 0.05),
  danger: baseColors.error,
  dangerSoft: baseColors.errorContainer,
```

Then in the `// Brand` section (around line 82), add `brandTint` and `brandSoftMuted` after `brandMuted`:

```typescript
  // Brand
  brand: baseColors.primary,
  brandStrong: baseColors.primaryContainer,
  brandDeep: baseColors.primary,
  brandSoft: baseColors.secondaryContainer,
  brandMuted: withOpacity(baseColors.primary, 0.16),
  brandTint: withOpacity(baseColors.primary, 0.18),
  brandSoftMuted: withOpacity(baseColors.secondaryContainer, 0.45),
```

- [ ] **Step 2: Run typecheck**

```bash
cd /c/Github/KlikNiet && npm run typecheck
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
cd /c/Github/KlikNiet && git add src/theme/tokens.ts && git commit -m "feat: add suspiciousMuted, suspiciousTint, brandTint, brandSoftMuted tokens"
```

---

## Task 4: Replace hardcoded rgba() in ActionTile (P1B-03a)

**Files:**
- Modify: `src/components/ActionTile.tsx`

- [ ] **Step 1: Replace hardcoded colors in `ActionTile.tsx`**

In `src/components/ActionTile.tsx`, the `Meta` component uses `"rgba(146, 0, 40, 0.65)"` and the `tileWarning` style uses `"rgba(146, 0, 40, 0.05)"`.

Replace the full file content:

```typescript
import React from "react";
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radii, spacing } from "../theme/tokens";
import { Typography, Title, Meta } from "./ui/Typography";
import { Stack, Row } from "./ui/Layout";

interface ActionTileProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  muted?: boolean;
  warning?: boolean;
  accessibilityLabel: string;
}

export const ActionTile: React.FC<ActionTileProps> = ({
  icon,
  title,
  description,
  onPress,
  style,
  compact = false,
  muted = false,
  warning = false,
  accessibilityLabel,
}) => {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.tile,
        muted && styles.tileMuted,
        warning && styles.tileWarning,
        compact && styles.tileCompact,
        style,
        pressed && styles.tilePressed,
      ]}
    >
      <Ionicons
        name={icon}
        size={compact ? 24 : 26}
        color={warning ? colors.tertiary : colors.primary}
        style={styles.tileIcon}
      />
      <Title color={warning ? colors.tertiary : colors.text} align={compact ? "center" : "left"}>
        {title}
      </Title>
      {description ? (
        <Meta color={warning ? colors.suspiciousMuted : colors.textSoft} align={compact ? "center" : "left"} style={styles.description}>
          {description}
        </Meta>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  tile: {
    minHeight: 120,
    borderRadius: 28,
    backgroundColor: colors.surfaceRaised,
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  tileMuted: {
    backgroundColor: colors.surfaceContainerLow,
  },
  tileWarning: {
    backgroundColor: colors.suspiciousTint,
  },
  tileCompact: {
    alignItems: "center",
    justifyContent: "center",
  },
  tilePressed: {
    opacity: 0.88,
  },
  tileIcon: {
    marginBottom: 14,
  },
  description: {
    marginTop: 4,
  },
});
```

- [ ] **Step 2: Run typecheck** (will fail until home screen passes the new required `accessibilityLabel` prop)

```bash
cd /c/Github/KlikNiet && npm run typecheck 2>&1 | head -40
```
Expected: TypeScript errors about missing `accessibilityLabel` on `ActionTile` usages in `app/(tabs)/index.tsx`. That's expected — fix in next step.

---

## Task 5: Replace hardcoded rgba() in home screen and fix ActionTile props (P1B-03b)

**Files:**
- Modify: `app/(tabs)/index.tsx`

- [ ] **Step 1: Update `app/(tabs)/index.tsx`**

Replace the full file content (adds `accessibilityLabel` to each `ActionTile`, replaces two hardcoded `rgba` values):

```typescript
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ActionTile } from "../../src/components/ActionTile";
import { AlertCard } from "../../src/components/AlertCard";
import { Button } from "../../src/components/Button";
import { TopBar } from "../../src/components/TopBar";
import { getAlerts } from "../../src/repositories/alerts";
import { colors, layout, radii, spacing } from "../../src/theme/tokens";
import { Box, Row, Stack } from "../../src/components/ui/Layout";
import { Body, Display, Headline, Label, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";

const alerts = getAlerts();

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TopBar />

        <Stack gap="xs">
          <Label color={colors.textSoft}>Blijf veilig</Label>
          <Display>
            Eerst checken,{"\n"}
            <Display color={colors.brandMuted}>dan pas klikken.</Display>
          </Display>
        </Stack>

        <View style={styles.helpWrap}>
          <Box style={styles.helpBackdrop} />
          <Surface variant="inset" style={styles.helpVisual} tone="muted" padding={0}>
            <Ionicons name="shield-checkmark" size={52} color={colors.brandTint} />
          </Surface>
          <Surface tone="glass" variant="panel" style={styles.helpCard} padding={20} gap="md">
            <Row gap="sm">
              <Box background={colors.primaryContainer} radius={12} width={34} height={34} align="center" justify="center">
                <Ionicons name="bulb" size={18} color={colors.white} />
              </Box>
              <Title>Twijfel eerst</Title>
            </Row>
            <Body color={colors.textSecondary} style={{ maxWidth: 210 }}>
              De app werkt volledig op het toestel en helpt je stap voor stap bij links, nummers en screenshots.
            </Body>
            <Button variant="primary" onPress={() => router.push("/link-check")}>
              Start een controle
            </Button>
          </Surface>
        </View>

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

        <Stack gap="md">
          <Row justify="space-between" align="flex-end">
            <Headline>Recente meldingen</Headline>
            <Label color={colors.primary}>België • Vandaag</Label>
          </Row>
          <Stack gap="md">
            {alerts.slice(0, 2).map((alert) => (
              <AlertCard key={alert.id} alert={alert} variant="brief" />
            ))}
          </Stack>
        </Stack>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: layout.tabBarHeight + spacing.xxxl,
    gap: spacing.xl,
  },
  helpWrap: {
    minHeight: 172,
    justifyContent: "center",
    position: "relative",
  },
  helpBackdrop: {
    position: "absolute",
    right: 6,
    top: 26,
    width: 124,
    height: 124,
    borderRadius: radii.xl,
    backgroundColor: colors.brandSoftMuted,
    transform: [{ rotate: "-12deg" }],
  },
  helpVisual: {
    position: "absolute",
    right: 0,
    top: 38,
    width: 116,
    height: 104,
    alignItems: "center",
    justifyContent: "center",
  },
  helpCard: {
    width: "84%",
  },
  toolWide: {
    flex: 1.8,
  },
  toolSlim: {
    flex: 1,
  },
  toolHalf: {
    flex: 1,
  },
});
```

- [ ] **Step 2: Run typecheck**

```bash
cd /c/Github/KlikNiet && npm run typecheck
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
cd /c/Github/KlikNiet && git add src/components/ActionTile.tsx app/(tabs)/index.tsx && git commit -m "fix: replace hardcoded rgba colors in ActionTile and home screen with tokens; add accessibilityLabel to ActionTile"
```

---

## Task 6: Replace hardcoded rgba() in InputField (P1B-03c)

**Files:**
- Modify: `src/components/InputField.tsx`

The `inputFocused` style uses `"rgba(0, 68, 148, 0.4)"` which is identical to `colors.focusRing` (already defined as `withOpacity(baseColors.primary, 0.4)`).

- [ ] **Step 1: Update InputField.tsx**

In `src/components/InputField.tsx`, find the `inputFocused` style and replace the hardcoded color:

Old:
```typescript
  inputFocused: {
    borderColor: "rgba(0, 68, 148, 0.4)",
    ...shadows.glow,
  },
```

New:
```typescript
  inputFocused: {
    borderColor: colors.focusRing,
    ...shadows.glow,
  },
```

- [ ] **Step 2: Add `maxLength` prop to InputField**

While in this file, also add the `maxLength` prop support (covers P1B-06 infrastructure):

Replace the `InputFieldProps` type and component:

```typescript
type InputFieldProps = {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  error?: string | null;
  helperText?: string;
  keyboardType?: "default" | "url" | "phone-pad";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  autoCorrect?: boolean;
  maxLength?: number;
};

export function InputField({
  label,
  placeholder,
  value,
  onChangeText,
  multiline = false,
  error,
  helperText,
  keyboardType = "default",
  autoCapitalize = "sentences",
  autoCorrect = true,
  maxLength,
}: InputFieldProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={colors.textSoft}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        maxLength={maxLength}
        selectionColor={colors.primaryContainer}
        style={[
          styles.input,
          focused && styles.inputFocused,
          multiline && styles.multiline,
          error && styles.inputError,
        ]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </View>
  );
}
```

- [ ] **Step 3: Run typecheck**

```bash
cd /c/Github/KlikNiet && npm run typecheck
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
cd /c/Github/KlikNiet && git add src/components/InputField.tsx && git commit -m "fix: replace hardcoded rgba focus ring color with tokens.focusRing; add maxLength prop to InputField"
```

---

## Task 7: Add maxLength to link and phone inputs (P1B-06)

**Files:**
- Modify: `app/link-check.tsx`
- Modify: `app/number-check.tsx`

- [ ] **Step 1: Add maxLength to link input in `app/link-check.tsx`**

Find the `InputField` in `app/link-check.tsx` and add `maxLength={2048}`:

```typescript
        <InputField
          label="URL"
          placeholder="https://voorbeeld.be"
          value={linkFlow.input.raw}
          onChangeText={setLinkInput}
          error={linkFlow.error}
          helperText="Voorbeelden: banklogin, pakketmelding, itsme-verificatie."
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={2048}
        />
```

- [ ] **Step 2: Add maxLength to phone input in `app/number-check.tsx`**

Read `app/number-check.tsx` first, then find the `InputField` and add `maxLength={20}`:

```typescript
          maxLength={20}
```

- [ ] **Step 3: Run typecheck**

```bash
cd /c/Github/KlikNiet && npm run typecheck
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
cd /c/Github/KlikNiet && git add app/link-check.tsx app/number-check.tsx && git commit -m "fix: add input length limits (link: 2048, phone: 20)"
```

---

## Task 8: Fix TopBar notification dot (P1B-04)

**Files:**
- Modify: `src/components/TopBar.tsx`

The dot is always shown with no notification system behind it. It must be hidden until there's a real unread count. For now, remove it entirely.

- [ ] **Step 1: Update TopBar to remove the always-visible dot, add accessibility to back button**

Replace the full content of `src/components/TopBar.tsx`:

```typescript
import { StyleSheet, Text, View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, radii, spacing, typography } from "../theme/tokens";

type TopBarProps = {
  onBack?: () => void;
  unreadCount?: number;
};

export function TopBar({ onBack, unreadCount = 0 }: TopBarProps) {
  return (
    <View style={styles.container}>
      <View style={styles.side}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Terug"
          >
            <Ionicons name="chevron-back" size={20} color={colors.primary} />
          </Pressable>
        ) : (
          <View style={styles.avatar}>
            <Ionicons name="person" size={14} color={colors.primary} />
          </View>
        )}
      </View>
      <View style={styles.center}>
        <Text style={styles.brand}>KlikNiet</Text>
      </View>
      <View style={styles.sideRight}>
        <Ionicons
          name="notifications"
          size={16}
          color={colors.primary}
          accessibilityLabel={unreadCount > 0 ? `${unreadCount} ongelezen meldingen` : "Meldingen"}
        />
        {unreadCount > 0 ? <View style={styles.dot} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 32,
  },
  side: {
    width: 32,
    alignItems: "flex-start",
  },
  center: {
    flex: 1,
    alignItems: "center",
  },
  sideRight: {
    width: 32,
    alignItems: "flex-end",
    justifyContent: "center",
    position: "relative",
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHighest,
    alignItems: "center",
    justifyContent: "center",
  },
  backButton: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    ...typography.label,
    color: colors.primary,
    fontFamily: "PublicSans_700Bold",
  },
  dot: {
    position: "absolute",
    top: 5,
    right: 0,
    width: 5,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.tertiary,
  },
});
```

- [ ] **Step 2: Run typecheck**

```bash
cd /c/Github/KlikNiet && npm run typecheck
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
cd /c/Github/KlikNiet && git add src/components/TopBar.tsx && git commit -m "fix: hide TopBar notification dot (no notification system); add accessibilityLabel to back button"
```

---

## Task 9: Add accessibility labels to Button (P1B-05a)

**Files:**
- Modify: `src/components/Button.tsx`

- [ ] **Step 1: Add `accessibilityLabel` prop to Button**

Replace the `ButtonProps` type and `Button` component in `src/components/Button.tsx`:

```typescript
type ButtonProps = PropsWithChildren<{
  variant?: ButtonVariant;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}>;
```

And in the `Pressable`:

```typescript
export function Button({ children, icon, onPress, variant = "primary", disabled = false, accessibilityLabel }: ButtonProps) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (typeof children === "string" ? children : undefined)}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.pressable, pressed && styles.pressed, disabled && styles.disabled]}
    >
```

- [ ] **Step 2: Run typecheck**

```bash
cd /c/Github/KlikNiet && npm run typecheck
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
cd /c/Github/KlikNiet && git add src/components/Button.tsx && git commit -m "feat: add accessibilityRole and accessibilityLabel to Button"
```

---

## Task 10: Add "Open Instellingen" deep link for permanent permission denial (P1B-08)

**Files:**
- Modify: `src/state/app-state.tsx`

When `canAskAgain: false`, the current code shows a message telling the user to go to Settings manually but provides no button. This task makes the permission denial message a signal to show a Settings button — the state stores a flag the UI can use.

Since the UI (screenshot-check screen) needs to render the button, we add a `permissionDeniedPermanently` flag to `ScreenshotFlowState` and update `app-state.tsx`. The screenshot-check screen then uses `Linking.openSettings()`.

- [ ] **Step 1: Update `src/state/app-state.tsx` to expose `permissionDeniedPermanently`**

Add `permissionDeniedPermanently` to `ScreenshotFlowState`:

```typescript
type ScreenshotFlowState = {
  status: ScanStatus;
  input: ScreenshotScanInput;
  error: string | null;
  result: ScanResult | null;
  permissionDeniedPermanently: boolean;
};
```

Update `initialState`:
```typescript
  screenshot: {
    status: "idle",
    input: createEmptyScreenshotInput(),
    error: null,
    result: null,
    permissionDeniedPermanently: false,
  },
```

Update `createEmptyScreenshotInput` call sites in the reducer (the `CLEAR_SCREENSHOT` case):
```typescript
    case "CLEAR_SCREENSHOT":
      return {
        ...state,
        screenshot: {
          status: "idle",
          input: createEmptyScreenshotInput(),
          error: null,
          result: null,
          permissionDeniedPermanently: false,
        },
      };
```

Update `SET_SCREENSHOT_ERROR` case to preserve the flag:
```typescript
    case "SET_SCREENSHOT_ERROR": {
      const input = {
        ...state.screenshot.input,
        validationError: action.error,
      };
      return {
        ...state,
        screenshot: {
          ...state.screenshot,
          status: action.error ? "error" : getScreenshotStatus(input, null),
          error: action.error,
          input,
          result: action.error ? null : state.screenshot.result,
        },
      };
    }
```
(No change needed here — it spreads `...state.screenshot` which now includes `permissionDeniedPermanently`.)

Update `SET_SCREENSHOT_ASSET` to clear the flag:
```typescript
    case "SET_SCREENSHOT_ASSET": {
      const input = {
        asset: action.asset,
        signalSelections: createInitialScreenshotSignalSelection(),
        validationError: null,
      };
      return {
        ...state,
        activeKind: "screenshot",
        screenshot: {
          status: "ready",
          input,
          error: null,
          result: null,
          permissionDeniedPermanently: false,
        },
      };
    }
```

Update `pickScreenshotFromLibrary` and `captureScreenshotWithCamera` in the value memo to set `permissionDeniedPermanently` via a new action. Add a new action type:

Add to `AppAction` union:
```typescript
  | { type: "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY" }
```

Add reducer case:
```typescript
    case "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY":
      return {
        ...state,
        screenshot: {
          ...state.screenshot,
          permissionDeniedPermanently: true,
        },
      };
```

Update `pickScreenshotFromLibrary`:
```typescript
      pickScreenshotFromLibrary: async () => {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          const message = permission.canAskAgain
            ? "KlikNiet heeft toegang nodig tot je fotobibliotheek om een screenshot te kiezen. Geef toestemming wanneer gevraagd."
            : "Toegang tot je fotobibliotheek is permanent geweigerd. Tik op 'Open Instellingen' om dit te wijzigen.";
          dispatch({ type: "SET_SCREENSHOT_ERROR", error: message });
          if (!permission.canAskAgain) {
            dispatch({ type: "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY" });
          }
          return;
        }
        // rest unchanged
```

Update `captureScreenshotWithCamera`:
```typescript
      captureScreenshotWithCamera: async () => {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          const message = permission.canAskAgain
            ? "KlikNiet heeft cameratoegang nodig om een foto te maken van een verdacht scherm. Geef toestemming wanneer gevraagd."
            : "Cameratoegang is permanent geweigerd. Tik op 'Open Instellingen' om dit te wijzigen.";
          dispatch({ type: "SET_SCREENSHOT_ERROR", error: message });
          if (!permission.canAskAgain) {
            dispatch({ type: "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY" });
          }
          return;
        }
        // rest unchanged
```

- [ ] **Step 2: Run typecheck**

```bash
cd /c/Github/KlikNiet && npm run typecheck
```
Expected: no errors (or errors about `permissionDeniedPermanently` not being in `AppStateValue` — fix by exposing it in the value if the screenshot screen needs it).

If TypeScript complains that `screenshotFlow` type now requires `permissionDeniedPermanently`, add it to `AppStateValue`:
```typescript
type AppStateValue = {
  // ... existing fields ...
  screenshotFlow: ScreenshotFlowState;  // already typed — the new field is on ScreenshotFlowState
```
No change needed here — `screenshotFlow: ScreenshotFlowState` already re-exports the full type.

- [ ] **Step 3: Add "Open Instellingen" button to screenshot-check screen**

Read `app/screenshot-check.tsx` fully, then find the error display. Add a conditional button below the error message when `screenshotFlow.permissionDeniedPermanently` is true:

```typescript
import { Linking } from "react-native";
// add to imports

// In the component, after the error message display:
{screenshotFlow.permissionDeniedPermanently ? (
  <Button
    variant="secondary"
    icon="settings-outline"
    onPress={() => void Linking.openSettings()}
    accessibilityLabel="Open Instellingen om toestemming te geven"
  >
    Open Instellingen
  </Button>
) : null}
```

- [ ] **Step 4: Run typecheck**

```bash
cd /c/Github/KlikNiet && npm run typecheck
```
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
cd /c/Github/KlikNiet && git add src/state/app-state.tsx app/screenshot-check.tsx && git commit -m "feat: add Linking.openSettings() button when camera/library permission permanently denied (P1B-08)"
```

---

## Task 11: Add accessibility to InputField and tab bar (P1B-05b)

**Files:**
- Modify: `src/components/InputField.tsx`
- Modify: `app/(tabs)/_layout.tsx`

- [ ] **Step 1: Add `accessibilityLabel` to `InputField`'s `TextInput`**

In `src/components/InputField.tsx`, the `TextInput` should use the `label` prop as its accessibility label. Update the `TextInput`:

```typescript
      <TextInput
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={colors.textSoft}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        maxLength={maxLength}
        accessibilityLabel={label}
        selectionColor={colors.primaryContainer}
        style={[
          styles.input,
          focused && styles.inputFocused,
          multiline && styles.multiline,
          error && styles.inputError,
        ]}
      />
```

- [ ] **Step 2: Add explicit `tabBarAccessibilityLabel` to each tab in `app/(tabs)/_layout.tsx`**

Expo Router uses the `title` option for tab accessibility, but we add explicit Dutch labels. Update each `Tabs.Screen`:

```typescript
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarAccessibilityLabel: "Home tabblad",
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activePill : styles.iconWrap}>
              <Ionicons name={focused ? "home" : "home-outline"} size={20} color={color} />
              {focused && <Text style={styles.activeLabel}>Home</Text>}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: "Alerts",
          tabBarAccessibilityLabel: "Meldingen tabblad",
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activePill : styles.iconWrap}>
              <Ionicons name={focused ? "shield-checkmark" : "shield-checkmark-outline"} size={20} color={color} />
              {focused && <Text style={styles.activeLabel}>Alerts</Text>}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="nood"
        options={{
          title: "Nood",
          tabBarAccessibilityLabel: "Nood en hulp tabblad",
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activePill : styles.iconWrap}>
              <Ionicons name={focused ? "medical" : "medical-outline"} size={20} color={color} />
              {focused && <Text style={styles.activeLabel}>Hulp</Text>}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profiel"
        options={{
          title: "Profiel",
          tabBarAccessibilityLabel: "Profiel tabblad",
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activePill : styles.iconWrap}>
              <Ionicons name={focused ? "person" : "person-outline"} size={20} color={color} />
              {focused && <Text style={styles.activeLabel}>Profiel</Text>}
            </View>
          ),
        }}
      />
```

- [ ] **Step 3: Run typecheck**

```bash
cd /c/Github/KlikNiet && npm run typecheck
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
cd /c/Github/KlikNiet && git add src/components/InputField.tsx app/(tabs)/_layout.tsx && git commit -m "feat: add accessibilityLabel to InputField TextInput and Dutch tabBarAccessibilityLabel to all tabs"
```

---

## Task 12: Add per-screen ErrorBoundary wrappers (P1B-07)

**Files:**
- Modify: `app/link-check.tsx`
- Modify: `app/number-check.tsx`
- Modify: `app/screenshot-check.tsx`
- Modify: `app/result.tsx`

Each flow screen gets its own `ErrorBoundary` so a crash in one flow doesn't take down the root. The root `ErrorBoundary` in `app/_layout.tsx` remains as a last-resort fallback.

- [ ] **Step 1: Wrap `app/link-check.tsx` in ErrorBoundary**

Add import and wrap the default export:

```typescript
import { ErrorBoundary } from "../src/components/ErrorBoundary";

function LinkCheckScreen() {
  // ... existing component body unchanged
}

export default function LinkCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <LinkCheckScreen />
    </ErrorBoundary>
  );
}
```

Remove `export default` from the inner function declaration (change `export default function LinkCheckScreen()` to `function LinkCheckScreen()`).

- [ ] **Step 2: Wrap `app/number-check.tsx` in ErrorBoundary**

Read `app/number-check.tsx`, then apply the same pattern:

```typescript
import { ErrorBoundary } from "../src/components/ErrorBoundary";

function NumberCheckScreen() {
  // ... existing body
}

export default function NumberCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <NumberCheckScreen />
    </ErrorBoundary>
  );
}
```

- [ ] **Step 3: Wrap `app/screenshot-check.tsx` in ErrorBoundary**

Read `app/screenshot-check.tsx`, then apply the same pattern:

```typescript
import { ErrorBoundary } from "../src/components/ErrorBoundary";

function ScreenshotCheckScreen() {
  // ... existing body
}

export default function ScreenshotCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <ScreenshotCheckScreen />
    </ErrorBoundary>
  );
}
```

- [ ] **Step 4: Wrap `app/result.tsx` in ErrorBoundary**

Read `app/result.tsx`, then apply the same pattern:

```typescript
import { ErrorBoundary } from "../src/components/ErrorBoundary";

function ResultScreen() {
  // ... existing body
}

export default function ResultScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <ResultScreen />
    </ErrorBoundary>
  );
}
```

- [ ] **Step 5: Run typecheck**

```bash
cd /c/Github/KlikNiet && npm run typecheck
```
Expected: no errors.

- [ ] **Step 6: Run tests**

```bash
cd /c/Github/KlikNiet && npm test
```
Expected: all existing tests pass.

- [ ] **Step 7: Commit**

```bash
cd /c/Github/KlikNiet && git add app/link-check.tsx app/number-check.tsx app/screenshot-check.tsx app/result.tsx && git commit -m "feat: wrap each flow screen in its own ErrorBoundary (P1B-07)"
```

---

## Summary

After this plan completes, the codebase satisfies all Phase 1B automated criteria:

| Criterion | Task(s) |
|-----------|---------|
| Zero dead code | Tasks 1, 2 |
| Zero hardcoded color literals | Tasks 3, 4, 5, 6 |
| Notification dot gated on real data | Task 8 |
| Accessibility labels on interactive elements | Tasks 4 (ActionTile), 8 (TopBar back), 9 (Button) |
| Input length limits | Tasks 6 (prop added), 7 (prop used) |
| Accessibility on InputField and tab bar | Task 11 |
| Per-screen ErrorBoundary isolation | Task 12 |
| Deep link to Settings for permanent denial | Task 10 |

**Remaining manual tasks (out of scope for automated plan):**
- P1B-09: Design and export app icon (1024×1024) and splash screen assets
- P1B-10: iOS + Android smoke tests on real devices
- P1B-11: App Store / Play Store listing metadata (Dutch copy, screenshots, age rating)
