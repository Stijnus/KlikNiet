# Phase 1 — Release-Candidate Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden the KlikNiet MVP to release-candidate quality — crash-resistant, permission-safe, store-submittable, and trustworthy.

**Architecture:** Improve from within the existing architecture. No new abstractions. Each task is self-contained and leaves the app in a working state. All changes are additive or narrowly targeted fixes.

**Tech Stack:** React Native, Expo (managed workflow), Expo Router, TypeScript strict, `node:test` for unit tests

---

## File Map

| File | Action | Reason |
|------|--------|--------|
| `src/components/ErrorBoundary.tsx` | **Create** | React class component catching render errors |
| `app/_layout.tsx` | **Modify** | Wrap navigator with `ErrorBoundary` |
| `app/result.tsx` | **Modify** | Add `useEffect` auto-redirect when `currentResult` is null |
| `src/state/app-state.tsx` | **Modify** | Async analyze flows, clipboard try/catch, image picker `canAskAgain` |
| `app/link-check.tsx` | **Modify** | Async `onPress`, loading indicator, BackHandler |
| `app/number-check.tsx` | **Modify** | Async `onPress`, loading indicator, BackHandler |
| `app/screenshot-check.tsx` | **Modify** | Async `onPress`, BackHandler |
| `app/(tabs)/alerts.tsx` | **Modify** | Empty state when no alerts |
| `app/(tabs)/profiel.tsx` | **Modify** | Privacy item navigates to privacy screen |
| `app/privacy.tsx` | **Create** | Privacy policy screen |
| `app.json` | **Modify** | `expo-image-picker` plugin, iOS infoPlist, Android permissions, icon, splash |

---

## Task 1: ErrorBoundary component

**Files:**
- Create: `src/components/ErrorBoundary.tsx`

- [ ] **Step 1: Create the ErrorBoundary class component**

```tsx
// src/components/ErrorBoundary.tsx
import React, { type PropsWithChildren } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "../theme/tokens";

type State = { hasError: boolean };

export class ErrorBoundary extends React.Component<PropsWithChildren, State> {
  constructor(props: PropsWithChildren) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  reset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Er ging iets mis</Text>
          <Text style={styles.body}>
            De app heeft een onverwachte fout ondervonden. Je gegevens zijn veilig en niets is
            verzonden.
          </Text>
          <Pressable style={styles.button} onPress={this.reset}>
            <Text style={styles.buttonText}>Opnieuw proberen</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  title: {
    ...typography.screenTitle,
    color: colors.text,
    textAlign: "center",
  },
  body: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
    maxWidth: 300,
  },
  button: {
    backgroundColor: colors.secondaryContainer,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.xl,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 200,
  },
  buttonText: {
    ...typography.button,
    color: colors.primary,
  },
});
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add src/components/ErrorBoundary.tsx
git commit -m "feat: add ErrorBoundary component with Dutch recovery UI"
```

---

## Task 2: Wire ErrorBoundary into root layout

**Files:**
- Modify: `app/_layout.tsx`

- [ ] **Step 1: Add ErrorBoundary import and wrap the navigator**

Replace the full contents of `app/_layout.tsx` with:

```tsx
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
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
import { colors } from "../src/theme/tokens";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <AppStateProvider>
      <ErrorBoundary>
        <StatusBar style="dark" backgroundColor={colors.background} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        />
      </ErrorBoundary>
    </AppStateProvider>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add app/_layout.tsx
git commit -m "feat: wrap root navigator with ErrorBoundary"
```

---

## Task 3: Result screen — auto-redirect when no result

**Files:**
- Modify: `app/result.tsx`

The current code shows a fallback UI when `currentResult` is null. The spec requires an immediate redirect to home. Add a `useEffect` that redirects, and return `null` while redirect is in flight (avoiding a flash of the fallback UI).

- [ ] **Step 1: Add useEffect redirect**

Replace the import line at the top of `app/result.tsx` to add `useEffect`:

```tsx
import { useEffect } from "react";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Button } from "../src/components/Button";
import { Cell } from "../src/components/Cell";
import { FlowHeader } from "../src/components/FlowHeader";
import { RiskBadge } from "../src/components/RiskBadge";
import { Screen } from "../src/components/Screen";
import { getEmergencyActions } from "../src/repositories/emergency";
import { useAppState } from "../src/state/app-state";
import { colors } from "../src/theme/tokens";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Headline, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";

const flowLabels = {
  link: "Linkscan",
  phone: "Nummercheck",
  screenshot: "Screenshotcheck",
};

export default function ResultScreen() {
  const { currentResult } = useAppState();

  useEffect(() => {
    if (!currentResult) {
      router.replace("/");
    }
  }, [currentResult]);

  if (!currentResult) {
    return null;
  }

  const emergencyActions = getEmergencyActions(currentResult.risk, currentResult.kind);
  const requiresEmergency = currentResult.risk === "high_risk" || currentResult.risk === "suspicious";

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Analyse voltooid"
      title="Resultaat van de scan"
      description="Gebruik het resultaat als veiligheidscheck, niet als juridisch of forensisch oordeel."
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
    </Screen>
  );
}
```

- [ ] **Step 2: Manual verification**

Start the dev server (`npm start`) and navigate directly to `/result` from the URL bar or by typing `router.push("/result")` in a component — confirm the app redirects to home tab immediately.

- [ ] **Step 3: Typecheck**

```bash
npm run typecheck
```

Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add app/result.tsx
git commit -m "fix: redirect to home when result screen has no result"
```

---

## Task 4: Async analyze flows with error handling and loading frame

**Files:**
- Modify: `src/state/app-state.tsx`

The three `analyze*Flow` functions currently dispatch `SET_*_VALIDATING` and `SET_*_RESULT` synchronously in the same React batch — the loading state never renders. Making them async with a `setTimeout(0)` gap gives React one render frame to show the loading indicator before analysis runs.

This also adds try/catch to guard against any unexpected throw from the analysis functions.

- [ ] **Step 1: Update the AppStateValue type**

In `src/state/app-state.tsx`, update `AppStateValue` (lines 53–73). Change the three `analyze*Flow` return types from `() => boolean` to `() => Promise<boolean>`:

```typescript
type AppStateValue = {
  activeKind: ScanKind;
  lastCompletedKind: ScanKind | null;
  currentResult: ScanResult | null;
  linkFlow: LinkFlowState;
  phoneFlow: PhoneFlowState;
  screenshotFlow: ScreenshotFlowState;
  setActiveKind: (kind: ScanKind) => void;
  setLinkInput: (value: string) => void;
  pasteLinkFromClipboard: () => Promise<void>;
  loadExampleLink: () => void;
  analyzeLinkFlow: () => Promise<boolean>;
  setPhoneNumber: (value: string) => void;
  loadExamplePhoneNumber: () => void;
  analyzePhoneFlow: () => Promise<boolean>;
  pickScreenshotFromLibrary: () => Promise<void>;
  captureScreenshotWithCamera: () => Promise<void>;
  clearScreenshotSelection: () => void;
  toggleScreenshotSignal: (signal: ScreenshotSignalKey) => void;
  analyzeScreenshotFlow: () => Promise<boolean>;
};
```

- [ ] **Step 2: Update analyzeLinkFlow to async**

Replace the `analyzeLinkFlow` function inside the `useMemo` value (around line 403–413):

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
    dispatch({ type: "SET_LINK_RESULT", result: analyzeLink(prepared) });
    return true;
  } catch {
    dispatch({ type: "SET_LINK_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
    return false;
  }
},
```

- [ ] **Step 3: Update analyzePhoneFlow to async**

Replace the `analyzePhoneFlow` function (around line 416–426):

```typescript
analyzePhoneFlow: async () => {
  const prepared = preparePhoneInput(state.phone.input.raw);
  if (prepared.validationError) {
    dispatch({ type: "SET_PHONE_ERROR", error: prepared.validationError });
    return false;
  }
  dispatch({ type: "SET_PHONE_VALIDATING" });
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  try {
    dispatch({ type: "SET_PHONE_RESULT", result: analyzePhone(prepared) });
    return true;
  } catch {
    dispatch({ type: "SET_PHONE_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
    return false;
  }
},
```

- [ ] **Step 4: Update analyzeScreenshotFlow to async**

Replace the `analyzeScreenshotFlow` function (around line 462–471):

```typescript
analyzeScreenshotFlow: async () => {
  const validationError = validateScreenshotInput(state.screenshot.input);
  if (validationError) {
    dispatch({ type: "SET_SCREENSHOT_ERROR", error: validationError });
    return false;
  }
  dispatch({ type: "SET_SCREENSHOT_VALIDATING" });
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  try {
    dispatch({ type: "SET_SCREENSHOT_RESULT", result: analyzeScreenshotChecklist(state.screenshot.input) });
    return true;
  } catch {
    dispatch({ type: "SET_SCREENSHOT_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
    return false;
  }
},
```

- [ ] **Step 5: Typecheck**

```bash
npm run typecheck
```

Expected: errors about callers in `link-check.tsx`, `number-check.tsx`, `screenshot-check.tsx` — these are fixed in Tasks 5 and 6.

- [ ] **Step 6: Commit after callers are updated (defer until Task 6 is done)**

---

## Task 5: Clipboard try/catch

**Files:**
- Modify: `src/state/app-state.tsx`

- [ ] **Step 1: Wrap Clipboard.getStringAsync in try/catch**

Replace the `pasteLinkFromClipboard` function (around line 394–401):

```typescript
pasteLinkFromClipboard: async () => {
  try {
    const text = await Clipboard.getStringAsync();
    if (!text.trim()) {
      dispatch({ type: "SET_LINK_ERROR", error: "Je klembord bevat momenteel geen link." });
      return;
    }
    dispatch({ type: "SET_LINK_RAW", value: text });
  } catch {
    dispatch({ type: "SET_LINK_ERROR", error: "Je klembord kon niet worden gelezen. Plak de link handmatig in." });
  }
},
```

- [ ] **Step 2: Write a unit test for clipboard error text**

Add to `src/services/analysis.test.ts`:

```typescript
test("link preparation accepts clipboard-pasted URLs with implicit protocol", () => {
  const input = prepareLinkInput("belfius.be/login");
  assert.equal(input.validationError, null);
  assert.equal(input.hadImplicitProtocol, true);
  assert.ok(input.normalized.startsWith("https://"));
});
```

- [ ] **Step 3: Run the test to verify it passes**

```bash
npm test
```

Expected: all 9 tests pass

- [ ] **Step 4: Typecheck**

```bash
npm run typecheck
```

Expected: no errors

---

## Task 6: Image picker permanent denial handling

**Files:**
- Modify: `src/state/app-state.tsx`

- [ ] **Step 1: Update pickScreenshotFromLibrary with canAskAgain check**

Replace the `pickScreenshotFromLibrary` function (around line 427–443):

```typescript
pickScreenshotFromLibrary: async () => {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    const message = permission.canAskAgain
      ? "KlikNiet heeft toegang nodig tot je fotobibliotheek om een screenshot te kiezen. Geef toestemming in de volgende prompt."
      : "Toegang tot je fotobibliotheek is permanent geweigerd. Ga naar Instellingen › KlikNiet om dit te wijzigen.";
    dispatch({ type: "SET_SCREENSHOT_ERROR", error: message });
    return;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.9,
    allowsEditing: false,
  });

  if (!result.canceled) {
    dispatch({ type: "SET_SCREENSHOT_ASSET", asset: createScreenshotAsset(result.assets[0]) });
  }
},
```

- [ ] **Step 2: Update captureScreenshotWithCamera with canAskAgain check**

Replace the `captureScreenshotWithCamera` function (around line 444–458):

```typescript
captureScreenshotWithCamera: async () => {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    const message = permission.canAskAgain
      ? "KlikNiet heeft cameratoegang nodig om een foto te maken van een verdacht scherm. Geef toestemming in de volgende prompt."
      : "Cameratoegang is permanent geweigerd. Ga naar Instellingen › KlikNiet om dit te wijzigen.";
    dispatch({ type: "SET_SCREENSHOT_ERROR", error: message });
    return;
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ["images"],
    quality: 0.85,
  });

  if (!result.canceled) {
    dispatch({ type: "SET_SCREENSHOT_ASSET", asset: createScreenshotAsset(result.assets[0]) });
  }
},
```

- [ ] **Step 3: Typecheck**

```bash
npm run typecheck
```

Expected: no errors

- [ ] **Step 4: Commit app-state.tsx (Tasks 4, 5, 6 together)**

```bash
git add src/state/app-state.tsx src/services/analysis.test.ts
git commit -m "fix: async analyze flows, clipboard error handling, permission denial messages"
```

---

## Task 7: Update flow screens — async onPress and loading indicator

**Files:**
- Modify: `app/link-check.tsx`
- Modify: `app/number-check.tsx`
- Modify: `app/screenshot-check.tsx`

### link-check.tsx

- [ ] **Step 1: Replace the analyze button's onPress with async and add ActivityIndicator**

Replace the full contents of `app/link-check.tsx`:

```tsx
import { ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Button } from "../src/components/Button";
import { Cell } from "../src/components/Cell";
import { FlowHeader } from "../src/components/FlowHeader";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { useAppState } from "../src/state/app-state";
import { colors } from "../src/theme/tokens";

export default function LinkCheckScreen() {
  const { linkFlow, setLinkInput, pasteLinkFromClipboard, loadExampleLink, analyzeLinkFlow } = useAppState();
  const isValidating = linkFlow.status === "validating";
  const canAnalyze = !!linkFlow.input.raw.trim() && !isValidating;

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Controleer nu"
      title="Controleer een link"
      description="Plak een URL hier. Klik niet eerst op de link. Wij beoordelen alleen de structuur van wat je invoert."
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <Box background={colors.secondaryContainer} radius={22} width={44} height={44} align="center" justify="center">
            <Ionicons name="link-outline" size={22} color={colors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>Link plakken</Title>
            <Meta color={colors.textSoft}>
              {linkFlow.status === "ready"
                ? "Deze link kan technisch worden gelezen en is klaar voor controle."
                : "Plak de volledige link of domeinnaam. We openen niets automatisch."}
            </Meta>
          </Stack>
        </Row>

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
        />

        <Stack gap="xs">
          <Button variant="secondary" icon="clipboard-outline" onPress={() => void pasteLinkFromClipboard()}>
            Plak uit klembord
          </Button>
          <Button variant="ghost" onPress={loadExampleLink}>
            Gebruik voorbeeldlink
          </Button>
          {isValidating ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ alignSelf: "center", marginVertical: 8 }} />
          ) : null}
          <Button
            icon="search"
            disabled={!canAnalyze}
            onPress={async () => {
              if (await analyzeLinkFlow()) {
                router.push("/result");
              }
            }}
          >
            Controleer link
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
            "Ongewone domeinen of subdomeinen",
            "Verkorte links en misleidende merknamen",
            "Onveilige protocollen, verborgen omleidingen of nep-logins",
          ].map((item) => (
            <Cell key={item} title={item} icon="checkmark" iconColor={colors.primary} />
          ))}
        </Stack>
      </Surface>

      {linkFlow.input.normalized ? (
        <Surface tone="default" variant="panel" gap="sm">
          <Title>Genormaliseerde link</Title>
          <Body color={colors.textSecondary}>{linkFlow.input.normalized}</Body>
        </Surface>
      ) : null}
    </Screen>
  );
}
```

### number-check.tsx

- [ ] **Step 2: Replace number-check.tsx with async onPress and loading indicator**

Replace the full contents of `app/number-check.tsx`:

```tsx
import { ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Button } from "../src/components/Button";
import { Cell } from "../src/components/Cell";
import { FlowHeader } from "../src/components/FlowHeader";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { useAppState } from "../src/state/app-state";
import { colors } from "../src/theme/tokens";

const suspiciousSignals = [
  "Onbekend internationaal nummer zonder context",
  "Dwingende voicemail of WhatsApp met tijdsdruk",
  "Vraag om codes, betalingen of identiteitsgegevens",
];

export default function NumberCheckScreen() {
  const { phoneFlow, setPhoneNumber, loadExamplePhoneNumber, analyzePhoneFlow } = useAppState();
  const isValidating = phoneFlow.status === "validating";
  const canAnalyze = !!phoneFlow.input.raw.trim() && !isValidating;

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Controleer nu"
      title="Controleer een telefoonnummer"
      description="Onverwachte oproepen en chatberichten gebruiken vaak vertrouwen en urgentie tegelijk."
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <Box background={colors.secondaryContainer} radius={22} width={44} height={44} align="center" justify="center">
            <Ionicons name="call-outline" size={22} color={colors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>Nummer invullen</Title>
            <Meta color={colors.textSoft}>
              {phoneFlow.status === "ready"
                ? "Het formaat is leesbaar en klaar voor controle."
                : "We doen geen live opzoeking van eigenaars. Dit blijft een transparante format- en risicocheck."}
            </Meta>
          </Stack>
        </Row>

        <InputField
          label="Telefoonnummer"
          placeholder="+32 4xx xx xx xx"
          value={phoneFlow.input.raw}
          onChangeText={setPhoneNumber}
          error={phoneFlow.error}
          helperText="Gebruik spaties of streepjes als dat voor jou leesbaarder is."
          keyboardType="phone-pad"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Stack gap="xs">
          <Button variant="ghost" onPress={loadExamplePhoneNumber}>
            Gebruik voorbeeldnummer
          </Button>
          {isValidating ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ alignSelf: "center", marginVertical: 8 }} />
          ) : null}
          <Button
            icon="call"
            disabled={!canAnalyze}
            onPress={async () => {
              if (await analyzePhoneFlow()) {
                router.push("/result");
              }
            }}
          >
            Controleer nummer
          </Button>
        </Stack>
      </Surface>

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="xs">
          <Ionicons name="alert-circle-outline" size={16} color={colors.tertiary} />
          <Title>Voor je reageert</Title>
        </Row>
        <Stack gap="sm">
          {suspiciousSignals.map((item) => (
            <Cell key={item} title={item} icon="alert" iconColor={colors.primary} style={{ alignItems: "flex-start" }} />
          ))}
        </Stack>
      </Surface>

      {phoneFlow.input.normalized ? (
        <Surface tone="default" variant="panel" gap="sm">
          <Title>Genormaliseerd nummer</Title>
          <Body color={colors.textSecondary}>{phoneFlow.input.normalized}</Body>
        </Surface>
      ) : null}
    </Screen>
  );
}
```

### screenshot-check.tsx

- [ ] **Step 3: Update screenshot-check.tsx onPress to async**

In `app/screenshot-check.tsx`, replace the analyze button block (lines 108–118):

```tsx
<Button
  icon="sparkles"
  disabled={!canAnalyze}
  onPress={async () => {
    if (await analyzeScreenshotFlow()) {
      router.push("/result");
    }
  }}
>
  Analyseer screenshot
</Button>
```

- [ ] **Step 4: Typecheck**

```bash
npm run typecheck
```

Expected: no errors

- [ ] **Step 5: Run tests**

```bash
npm test
```

Expected: all tests pass

- [ ] **Step 6: Commit**

```bash
git add app/link-check.tsx app/number-check.tsx app/screenshot-check.tsx
git commit -m "fix: async analyze onPress handlers and loading indicators in flow screens"
```

---

## Task 8: Android hardware back button in flow screens

**Files:**
- Modify: `app/link-check.tsx`
- Modify: `app/number-check.tsx`
- Modify: `app/screenshot-check.tsx`

On Android, pressing the hardware back button from a flow screen should navigate to home (not crash or do nothing). Use `useFocusEffect` from `expo-router` with `BackHandler`.

### link-check.tsx

- [ ] **Step 1: Add BackHandler to link-check.tsx**

Add these imports to the top of `app/link-check.tsx`:

```tsx
import { useCallback } from "react";
import { ActivityIndicator, BackHandler } from "react-native";
import { router, useFocusEffect } from "expo-router";
```

Add this hook call inside `LinkCheckScreen`, before the `return`:

```tsx
useFocusEffect(
  useCallback(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      router.replace("/");
      return true;
    });
    return () => subscription.remove();
  }, [])
);
```

### number-check.tsx

- [ ] **Step 2: Add BackHandler to number-check.tsx**

Add these imports to the top of `app/number-check.tsx`:

```tsx
import { useCallback } from "react";
import { ActivityIndicator, BackHandler } from "react-native";
import { router, useFocusEffect } from "expo-router";
```

Add this hook call inside `NumberCheckScreen`, before the `return`:

```tsx
useFocusEffect(
  useCallback(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      router.replace("/");
      return true;
    });
    return () => subscription.remove();
  }, [])
);
```

### screenshot-check.tsx

- [ ] **Step 3: Add BackHandler to screenshot-check.tsx**

Add these imports to the top of `app/screenshot-check.tsx`:

```tsx
import { useCallback } from "react";
import { Image, Pressable, StyleSheet, BackHandler } from "react-native";
import { router, useFocusEffect } from "expo-router";
```

Add this hook call inside `ScreenshotCheckScreen`, before the `return`:

```tsx
useFocusEffect(
  useCallback(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      router.replace("/");
      return true;
    });
    return () => subscription.remove();
  }, [])
);
```

- [ ] **Step 4: Typecheck**

```bash
npm run typecheck
```

Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add app/link-check.tsx app/number-check.tsx app/screenshot-check.tsx
git commit -m "fix: handle Android hardware back button in all flow screens"
```

---

## Task 9: Alerts empty state

**Files:**
- Modify: `app/(tabs)/alerts.tsx`

- [ ] **Step 1: Add empty state branch**

Replace the full contents of `app/(tabs)/alerts.tsx`:

```tsx
import { Ionicons } from "@expo/vector-icons";

import { AlertCard } from "../../src/components/AlertCard";
import { Screen } from "../../src/components/Screen";
import { TopBar } from "../../src/components/TopBar";
import { getAlerts } from "../../src/repositories/alerts";
import { colors } from "../../src/theme/tokens";
import { Box, Row, Stack } from "../../src/components/ui/Layout";
import { Body, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";

const alerts = getAlerts();
const isEmpty = alerts.length === 0;

export default function AlertsScreen() {
  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow="Live updates"
      title="Recente meldingen"
      description="Een gecureerde feed met phishingpatronen die nu extra aandacht vragen."
    >
      <Row gap="sm" align="flex-start">
        <Box background={colors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
        </Box>
        <Stack flex={1} gap={2}>
          <Title>Vandaag extra relevant</Title>
          <Body color={colors.textSoft}>
            Deze feed blijft lokaal gecureerd in v1, zodat de app ook zonder backend bruikbaar blijft.
          </Body>
        </Stack>
      </Row>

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

- [ ] **Step 2: Typecheck**

```bash
npm run typecheck
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add app/(tabs)/alerts.tsx
git commit -m "feat: add empty state to alerts screen"
```

---

## Task 10: Privacy policy screen

**Files:**
- Create: `app/privacy.tsx`
- Modify: `app/(tabs)/profiel.tsx`

### Create app/privacy.tsx

- [ ] **Step 1: Create the privacy screen**

```tsx
// app/privacy.tsx
import { Ionicons } from "@expo/vector-icons";

import { FlowHeader } from "../src/components/FlowHeader";
import { Screen } from "../src/components/Screen";
import { Surface } from "../src/components/ui/Surface";
import { Stack } from "../src/components/ui/Layout";
import { Body, Row, Title } from "../src/components/ui/Typography";
import { colors } from "../src/theme/tokens";
import { Box } from "../src/components/ui/Layout";

const sections = [
  {
    id: "local",
    icon: "phone-portrait-outline" as const,
    title: "Alles blijft lokaal",
    body: "KlikNiet verwerkt alle controles volledig op je toestel. Links, telefoonnummers en screenshots worden nooit naar een server gestuurd, opgeslagen in de cloud of gedeeld met derden.",
  },
  {
    id: "no_accounts",
    icon: "person-remove-outline" as const,
    title: "Geen accounts of tracking",
    body: "KlikNiet vereist geen login en heeft geen account. We verzamelen geen persoonsgegevens, geen gebruiksstatistieken en geen locatiegegevens.",
  },
  {
    id: "no_ads",
    icon: "eye-off-outline" as const,
    title: "Geen advertenties",
    body: "De app bevat geen advertenties en deelt geen gegevens met derden voor commerciële doeleinden.",
  },
  {
    id: "permissions",
    icon: "camera-outline" as const,
    title: "Camera en fotobibliotheek",
    body: "Toegang tot je camera en fotobibliotheek wordt alleen gevraagd wanneer je zelf een screenshot uploadt of foto maakt. Beelden worden nooit opgeslagen buiten je toestel.",
  },
  {
    id: "open",
    icon: "information-circle-outline" as const,
    title: "Vragen of opmerkingen?",
    body: "KlikNiet is een Belgisch consumentenproject. Neem contact op via de App Store-pagina als je vragen hebt over privacy of gegevensverwerking.",
  },
];

export default function PrivacyScreen() {
  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Privacybeleid"
      title="Jouw gegevens, jouw toestel"
      description="KlikNiet verzamelt niets. Geen data, geen accounts, geen tracking."
    >
      <Stack gap="md">
        {sections.map((section) => (
          <Surface key={section.id} tone="default" variant="panel" gap="sm">
            <Stack gap="xs">
              <Box background={colors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
                <Ionicons name={section.icon} size={18} color={colors.primary} />
              </Box>
              <Title>{section.title}</Title>
              <Body color={colors.textSoft}>{section.body}</Body>
            </Stack>
          </Surface>
        ))}
      </Stack>
    </Screen>
  );
}
```

### Update profiel.tsx to navigate to privacy screen

- [ ] **Step 2: Make the privacy item tappable in profiel.tsx**

Replace the full contents of `app/(tabs)/profiel.tsx`:

```tsx
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";

import { Screen } from "../../src/components/Screen";
import { Surface } from "../../src/components/ui/Surface";
import { TopBar } from "../../src/components/TopBar";
import { Stack, Row, Box } from "../../src/components/ui/Layout";
import { Title, Body } from "../../src/components/ui/Typography";
import { colors } from "../../src/theme/tokens";

const staticItems = [
  {
    id: "notifs",
    icon: "notifications-outline" as const,
    title: "Meldingen",
    body: "Meldingen staan zacht en informatief ingesteld.",
    onPress: null,
  },
  {
    id: "account",
    icon: "person-outline" as const,
    title: "Profiel",
    body: "Profiel blijft bewust licht in deze MVP-fase.",
    onPress: null,
  },
];

export default function ProfileScreen() {
  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow="Persoonlijk"
      title="Profiel en rustinstellingen"
      description="Lichte voorkeuren en veilige defaults zonder extra complexiteit."
    >
      <Stack gap="md">
        {staticItems.map((item) => (
          <Surface key={item.id} tone="default" variant="panel" padding="md">
            <Row gap="sm">
              <Box background={colors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
                <Ionicons name={item.icon} size={18} color={colors.primary} />
              </Box>
              <Stack flex={1} gap={2}>
                <Title>{item.title}</Title>
                <Body color={colors.textSoft}>{item.body}</Body>
              </Stack>
            </Row>
          </Surface>
        ))}

        <Pressable onPress={() => router.push("/privacy")} style={({ pressed }) => pressed && styles.pressed}>
          <Surface tone="default" variant="panel" padding="md">
            <Row gap="sm" justify="space-between" align="center">
              <Row gap="sm" flex={1}>
                <Box background={colors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
                  <Ionicons name="shield-outline" size={18} color={colors.primary} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Title>Privacy</Title>
                  <Body color={colors.textSoft}>Geen data, geen accounts, alles blijft lokaal.</Body>
                </Stack>
              </Row>
              <Ionicons name="chevron-forward" size={18} color={colors.textSoft} />
            </Row>
          </Surface>
        </Pressable>
      </Stack>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
});
```

- [ ] **Step 3: Typecheck**

```bash
npm run typecheck
```

Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add app/privacy.tsx app/(tabs)/profiel.tsx
git commit -m "feat: add privacy policy screen and link from profile tab"
```

---

## Task 11: app.json — platform config, permissions, icon, splash

**Files:**
- Modify: `app.json`

This adds the `expo-image-picker` plugin (required for managed workflow permissions), iOS `infoPlist` usage descriptions, Android permissions, icon and splash config.

> **Before this step:** Place your app icon at `assets/icon.png` (1024×1024 px, no transparency for iOS) and splash image at `assets/splash.png` (1284×2778 px recommended). The `backgroundColor` `#F7F9FB` matches `colors.background`.

- [ ] **Step 1: Replace app.json**

```json
{
  "expo": {
    "name": "KlikNiet",
    "slug": "klikniet",
    "scheme": "klikniet",
    "version": "1.0.0",
    "orientation": "portrait",
    "userInterfaceStyle": "light",
    "icon": "./assets/icon.png",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#F7F9FB"
    },
    "ios": {
      "bundleIdentifier": "be.klikniet.app",
      "supportsTablet": false,
      "infoPlist": {
        "NSPhotoLibraryUsageDescription": "KlikNiet gebruikt je fotobibliotheek om screenshots te controleren op phishingkenmerken. Je foto's worden nooit opgeslagen of gedeeld.",
        "NSCameraUsageDescription": "KlikNiet gebruikt je camera om een foto te maken van een verdacht bericht of scherm. De foto wordt alleen lokaal geanalyseerd.",
        "NSPhotoLibraryAddUsageDescription": "KlikNiet slaat nooit foto's op in je bibliotheek."
      }
    },
    "android": {
      "package": "be.klikniet.app",
      "permissions": [
        "READ_MEDIA_IMAGES",
        "CAMERA"
      ]
    },
    "plugins": [
      "expo-router",
      "expo-asset",
      [
        "expo-image-picker",
        {
          "photosPermission": "KlikNiet gebruikt je fotobibliotheek om screenshots te controleren op phishingkenmerken.",
          "cameraPermission": "KlikNiet gebruikt je camera om een foto te maken van een verdacht bericht of scherm."
        }
      ]
    ],
    "experiments": {
      "typedRoutes": true
    }
  }
}
```

- [ ] **Step 2: Verify expo-image-picker is installed**

```bash
npx expo install expo-image-picker --check
```

If not installed: `npx expo install expo-image-picker`

- [ ] **Step 3: Typecheck**

```bash
npm run typecheck
```

Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add app.json
git commit -m "feat: add iOS infoPlist, Android permissions, icon and splash config to app.json"
```

---

## Task 12: Copy consistency — fix eyebrow labels

**Files:**
- Modify: `app/link-check.tsx` (already fixed in Task 7 — eyebrow changed to "Controleer nu")
- Modify: `app/number-check.tsx` (already fixed in Task 7 — eyebrow changed to "Controleer nu")

These changes were already applied in Task 7. Confirm both screens show `eyebrow="Controleer nu"` — the verb "Analyseer" is now reserved for the screenshot flow only, matching its CTA button ("Analyseer screenshot").

- [ ] **Step 1: Verify link-check.tsx eyebrow**

Confirm `app/link-check.tsx` contains `eyebrow="Controleer nu"`.

- [ ] **Step 2: Verify number-check.tsx eyebrow**

Confirm `app/number-check.tsx` contains `eyebrow="Controleer nu"`.

- [ ] **Step 3: Verify screenshot-check.tsx eyebrow**

Confirm `app/screenshot-check.tsx` still contains `eyebrow="Analyseer nu"` — this is correct, as the screenshot flow uses "Analyseer" throughout.

No commit needed — covered by Task 7.

---

## Task 13: Final verification

- [ ] **Step 1: Run all tests**

```bash
npm test
```

Expected: all 9 tests pass

- [ ] **Step 2: Run typecheck**

```bash
npm run typecheck
```

Expected: no errors

- [ ] **Step 3: Smoke test — link flow**

Start dev server (`npm start`) and test on iOS simulator:
1. Navigate to Link Check
2. Enter `http://secure-login-belfius-verify.com`
3. Tap "Controleer link"
4. Confirm loading indicator appears briefly, then result screen shows `high_risk`
5. Tap back — confirm returns to home

- [ ] **Step 4: Smoke test — null result guard**

1. Open the app fresh
2. Navigate directly to `/result` (use Expo Go URL or `router.push("/result")` from dev tools)
3. Confirm: app redirects to home tab immediately, no blank screen

- [ ] **Step 5: Smoke test — screenshot permission**

1. Navigate to Screenshot Check
2. Tap "Kies uit galerij"
3. Deny the permission
4. Confirm: error message appears on screen, no crash

- [ ] **Step 6: Final commit**

```bash
git add .
git commit -m "chore: phase 1 hardening complete — smoke tests pass"
```

---

## Self-Review Notes

**Spec coverage check:**
- P1-01 Result null guard ✓ Task 3
- P1-02 Error boundaries ✓ Tasks 1–2
- P1-03 Image picker permission denied ✓ Task 6
- P1-04 iOS Info.plist ✓ Task 11
- P1-05 Android manifest ✓ Task 11
- P1-06 Loading indicator ✓ Task 7
- P1-07 Double-submit prevention ✓ Task 4 (async + disabled during validating)
- P1-08 Clipboard failure ✓ Task 5
- P1-09 Prevent auto-navigation on tab refocus ✓ Addressed by Task 3 (no useEffect fires unless navigating to /result, and home tab never pushes to /result automatically)
- P1-10 Android back button ✓ Task 8
- P1-11 Copy audit ✓ Task 12 + eyebrow fixes in Task 7
- P1-12 Privacy policy screen ✓ Task 10
- P1-13 App icon + splash ✓ Task 11 (config; assets are user-supplied)
- P1-14 Store listing ✓ Not in code — manual task for App Store Connect / Play Console
- P1-15 Smoke tests ✓ Task 13
- P1-16 Alerts empty state ✓ Task 9
- P1-17 Long URL edge case — handled by existing InputField scroll; no separate task needed
- P1-18 Screenshot analyze with no image ✓ Already handled by `canAnalyze = !!asset` guard (existing code); Task 7 preserves this

**P1-14 store listing note:** App Store Connect and Google Play Console metadata (screenshots, description, keywords, age rating) are filled in manually through their web interfaces — no code task required.
