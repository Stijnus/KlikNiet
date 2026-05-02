import { useCallback } from "react";
import { router, useFocusEffect } from "expo-router";
import { BackHandler, Image, Linking, Pressable, StyleSheet } from "react-native";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Label, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { useAppState } from "../src/state/app-state";
import { screenshotSignalDefinitions } from "../src/services/screenshot-analysis";
import { iconContainers, radii, spacing, opacity } from "../src/theme/tokens";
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
          <Box background={themeColors.primary} radius="xs" width={iconContainers.lg} height={iconContainers.lg} align="center" justify="center">
            <Icon name="camera" size="xl" color={themeColors.textInverse} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>Kies een screenshot of maak een foto</Title>
            <Body color={themeColors.textSoft}>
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

        {screenshotFlow.error ? <Meta color={themeColors.danger}>{screenshotFlow.error}</Meta> : null}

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
              resizeMode="contain"
            />
            <Stack gap={2}>
              <Label color={themeColors.textSoft}>Geselecteerd bestand</Label>
              <Body weight="600">{screenshotFlow.input.asset.fileName}</Body>
              <Meta color={themeColors.textSoft}>
                {screenshotFlow.input.asset.width} x {screenshotFlow.input.asset.height}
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
          <Box background={themeColors.primary} radius="xs" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
            <Icon name="checkmark-done-circle-outline" size="md" color={themeColors.textInverse} />
          </Box>
          <Title>Begeleide checklist</Title>
        </Row>
        <Meta color={themeColors.textSoft}>{selectedCount} van {screenshotSignalDefinitions.length} signalen aangevinkt</Meta>
        <Stack gap="sm">
          {screenshotSignalDefinitions.map((signal) => {
            const active = screenshotFlow.input.signalSelections[signal.id];
            return (
              <Pressable
                key={signal.id}
                onPress={() => toggleScreenshotSignal(signal.id)}
                accessibilityRole="checkbox"
                accessibilityLabel={signal.label}
                accessibilityState={{ checked: active }}
                style={({ pressed }) => [
                  styles.signalCard,
                  { backgroundColor: themeColors.surfaceRaised },
                  active && { backgroundColor: themeColors.brandTint },
                  pressed && { opacity: opacity.pressed },
                ]}
              >
                <Row gap="sm" align="flex-start">
                  <Icon
                    name={active ? "checkmark-circle" : "ellipse-outline"}
                    size="lg"
                    color={active ? themeColors.primary : themeColors.outline}
                  />
                  <Stack flex={1} gap={2}>
                    <Body weight="600">{signal.label}</Body>
                    <Meta color={themeColors.textSoft}>{signal.description}</Meta>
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
    borderRadius: radii.lg,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  preview: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: radii.lg,
  },
  signalCard: {
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
});

export default function ScreenshotCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <ScreenshotCheckScreen />
    </ErrorBoundary>
  );
}
