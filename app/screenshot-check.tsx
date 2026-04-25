import { useCallback } from "react";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { BackHandler, Image, Linking, Pressable, StyleSheet } from "react-native";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Label, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { useAppState } from "../src/state/app-state";
import { screenshotSignalDefinitions } from "../src/services/screenshot-analysis";
import { colors, radii, spacing } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { t } from "../src/i18n/index";

function ScreenshotCheckScreen() {
  const themeColors = useThemeColors();
  const {
    screenshotFlow,
    pickScreenshotFromLibrary,
    captureScreenshotWithCamera,
    clearScreenshotSelection,
    toggleScreenshotSignal,
    analyzeScreenshotFlow,
  } = useAppState();

  const selectedCount = screenshotSignalDefinitions.filter(
    (signal) => screenshotFlow.input.signalSelections[signal.id],
  ).length;
  const canAnalyze = !!screenshotFlow.input.asset && screenshotFlow.status !== "validating";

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
      eyebrow="Analyseer nu"
      title="Controleer een screenshot"
      description="Kies een screenshot of maak een foto. Daarna loop je handmatig door de belangrijkste phishingsignalen."
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <Box background={colors.secondaryContainer} radius={22} width={44} height={44} align="center" justify="center">
            <Ionicons name="camera" size={22} color={colors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>Kies een screenshot of maak een foto</Title>
            <Body color={colors.textSoft}>
              Deze v1 gebruikt geen OCR of AI. Jij bevestigt zelf wat je in het bericht of scherm ziet.
            </Body>
          </Stack>
        </Row>

        <Stack gap="xs">
          <Button variant="secondary" icon="image" onPress={() => void pickScreenshotFromLibrary()}>
            Kies uit galerij
          </Button>
          <Button variant="ghost" icon="camera-outline" onPress={() => void captureScreenshotWithCamera()}>
            Maak foto
          </Button>
        </Stack>

        {screenshotFlow.error ? <Meta color={colors.danger}>{screenshotFlow.error}</Meta> : null}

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

        {screenshotFlow.input.asset ? (
          <Stack gap="sm" style={[styles.previewBlock, { backgroundColor: themeColors.surfaceContainerLow }]}>
            <Image
              source={{ uri: screenshotFlow.input.asset.uri }}
              style={[styles.preview, { backgroundColor: themeColors.surfaceContainerHigh }]}
            />
            <Stack gap={2}>
              <Label color={colors.textSoft}>Geselecteerd bestand</Label>
              <Body weight="600">{screenshotFlow.input.asset.fileName}</Body>
              <Meta color={colors.textSoft}>
                {screenshotFlow.input.asset.width} × {screenshotFlow.input.asset.height}
              </Meta>
            </Stack>
            <Button variant="ghost" onPress={clearScreenshotSelection}>
              Verwijder selectie
            </Button>
          </Stack>
        ) : null}
      </Surface>

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={colors.secondaryContainer} radius={12} width={36} height={36} align="center" justify="center">
            <Ionicons name="checkmark-done-circle-outline" size={18} color={colors.primary} />
          </Box>
          <Title>Begeleide checklist</Title>
        </Row>
        <Meta color={colors.textSoft}>{selectedCount} van {screenshotSignalDefinitions.length} signalen aangevinkt</Meta>
        <Stack gap="sm">
          {screenshotSignalDefinitions.map((signal) => {
            const active = screenshotFlow.input.signalSelections[signal.id];
            return (
              <Pressable
                key={signal.id}
                onPress={() => toggleScreenshotSignal(signal.id)}
                style={({ pressed }) => [
                  styles.signalCard,
                  { backgroundColor: themeColors.surfaceRaised },
                  active && { backgroundColor: themeColors.secondaryContainer },
                  pressed && styles.signalCardPressed,
                ]}
              >
                <Row gap="sm" align="flex-start">
                  <Ionicons
                    name={active ? "checkmark-circle" : "ellipse-outline"}
                    size={20}
                    color={active ? colors.primary : colors.outline}
                  />
                  <Stack flex={1} gap={2}>
                    <Body weight="600">{signal.label}</Body>
                    <Meta color={colors.textSoft}>{signal.description}</Meta>
                  </Stack>
                </Row>
              </Pressable>
            );
          })}
        </Stack>
      </Surface>

      <Button
        icon="sparkles"
        disabled={!canAnalyze}
        onPress={async () => {
          if (await analyzeScreenshotFlow()) {
            router.push("/result");
          }
        }}
      >
        {t("screenshotCheck.btn.analyze")}
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  previewBlock: {
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  preview: {
    width: "100%",
    height: 220,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerHigh,
  },
  signalCard: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  signalCardActive: {
    backgroundColor: colors.secondaryContainer,
  },
  signalCardPressed: {
    opacity: 0.85,
  },
});

export default function ScreenshotCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <ScreenshotCheckScreen />
    </ErrorBoundary>
  );
}
