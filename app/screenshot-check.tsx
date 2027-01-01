import { useCallback, useEffect, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { BackHandler, Image, Linking, Pressable, StyleSheet } from "react-native";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Label, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { useAppState } from "../src/state/app-state";
import { useConfig } from "../src/state/ConfigContext";
import { getScreenshotSignalDefinitions } from "../src/services/screenshot-analysis";
import { inferMessageSource } from "../src/services/input-classifier";
import { detectQrFromImageUri } from "../src/utils/screenshot-qr";
import { extractTextFromImageUri, inferScreenshotSignalsFromText } from "../src/utils/screenshot-ocr";
import type { ScreenshotSignalKey } from "../src/domain/scan";
import { iconContainers, radii, spacing, opacity } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { useT } from "../src/i18n/index";

function ScreenshotCheckScreen() {
  const themeColors = useThemeColors();
  const config = useConfig();
  const {
    screenshotFlow,
    pickScreenshotFromLibrary,
    captureScreenshotWithCamera,
    clearScreenshotSelection,
    toggleScreenshotSignal,
    setScreenshotExtractedText,
    analyzeScreenshotFlow,
    setQrInput,
  } = useAppState();
  const t = useT();
  const screenshotSignalDefinitions = getScreenshotSignalDefinitions();
  const [detectedQr, setDetectedQr] = useState<string | null>(null);
  const [ocrStatus, setOcrStatus] = useState<"idle" | "running" | "found" | "unavailable">("idle");

  const assetUri = screenshotFlow.input.asset?.uri ?? null;
  const qrSignalChecked = screenshotFlow.input.signalSelections.short_link_or_qr;
  const ocrEnabled = config.featureFlags.enableScreenshotOcr;

  useEffect(() => {
    let active = true;
    setDetectedQr(null);
    setOcrStatus(assetUri && ocrEnabled ? "running" : "idle");
    if (!assetUri) return;

    const qrPromise = detectQrFromImageUri(assetUri);
    const ocrPromise = ocrEnabled ? extractTextFromImageUri(assetUri) : Promise.resolve(null);

    void Promise.all([qrPromise, ocrPromise]).then(([decoded, extracted]) => {
      if (!active) return;
      if (decoded) {
        setDetectedQr(decoded);
        if (!qrSignalChecked) {
          toggleScreenshotSignal("short_link_or_qr");
        }
      }
      if (ocrEnabled) {
        if (extracted) {
          const channel = inferMessageSource(extracted);
          setScreenshotExtractedText(extracted, channel);
          const inferred = inferScreenshotSignalsFromText(extracted);
          for (const key of Object.keys(inferred) as ScreenshotSignalKey[]) {
            if (inferred[key] && !screenshotFlow.input.signalSelections[key] && !(key === "short_link_or_qr" && decoded)) {
              toggleScreenshotSignal(key);
            }
          }
          setOcrStatus("found");
        } else {
          setOcrStatus("unavailable");
        }
      }
    });

    return () => {
      active = false;
    };
    // Only re-run detection when the selected image changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assetUri, ocrEnabled]);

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
      eyebrow={t("screenshotCheck.eyebrow")}
      title={t("screenshotCheck.title")}
      description={t(ocrEnabled ? "screenshotCheck.subtitleOcr" : "screenshotCheck.subtitle")}
    >
      <Surface tone="default" variant="editorial" gap="md">
        <Row gap="sm">
          <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.lg} height={iconContainers.lg} align="center" justify="center">
            <Icon name="camera" size="xl" color={themeColors.jade} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>{t("screenshotCheck.pickTitle")}</Title>
            <Body color={themeColors.textSoft}>
              {t(ocrEnabled ? "screenshotCheck.pickBodyOcr" : "screenshotCheck.pickBody")}
            </Body>
          </Stack>
        </Row>

        <Stack gap="xs">
          <Button variant="secondary" icon="image" onPress={() => void pickScreenshotFromLibrary()}>
            {t("screenshotCheck.pickGallery")}
          </Button>
          <Button variant="ghost" icon="camera-outline" onPress={() => void captureScreenshotWithCamera()}>
            {t("screenshotCheck.takePhoto")}
          </Button>
        </Stack>

        {screenshotFlow.error ? <Meta color={themeColors.danger}>{screenshotFlow.error}</Meta> : null}

        {screenshotFlow.permissionDeniedPermanently ? (
          <Button
            variant="secondary"
            icon="settings-outline"
            onPress={() => void Linking.openSettings()}
            accessibilityLabel={t("screenshotCheck.openSettingsA11y")}
          >
            {t("screenshotCheck.openSettings")}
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
              <Label color={themeColors.textSoft}>{t("screenshotCheck.selectedFile")}</Label>
              <Body weight="600">{screenshotFlow.input.asset.fileName}</Body>
              <Meta color={themeColors.textSoft}>
                {screenshotFlow.input.asset.width} x {screenshotFlow.input.asset.height}
              </Meta>
            </Stack>
            <Button variant="ghost" onPress={clearScreenshotSelection}>
              {t("screenshotCheck.removeSelection")}
            </Button>
          </Stack>
        ) : null}

        {detectedQr ? (
          <Surface tone="caution" variant="panel" padding="md" gap="sm">
            <Row gap="sm" align="center">
              <Icon name="qr-code-outline" size="lg" color={themeColors.caution} />
              <Title style={{ flex: 1 }}>{t("screenshotCheck.qrDetected.title")}</Title>
            </Row>
            <Meta color={themeColors.textSoft}>{t("screenshotCheck.qrDetected.body")}</Meta>
            <Body weight="600" numberOfLines={3}>{detectedQr}</Body>
            <Button
              variant="secondary"
              size="sm"
              icon="qr-code-outline"
              onPress={() => {
                setQrInput(detectedQr);
                router.push("/qr-check");
              }}
            >
              {t("screenshotCheck.qrDetected.action")}
            </Button>
          </Surface>
        ) : null}
      </Surface>

      {ocrEnabled && screenshotFlow.input.asset ? (
        <Surface tone="default" variant="panel" gap="sm">
          <Row gap="sm" align="center">
            <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
              <Icon name="document-text-outline" size="md" color={themeColors.jade} />
            </Box>
            <Stack flex={1} gap={1}>
              <Title>{t("screenshotCheck.ocr.title")}</Title>
              <Meta color={themeColors.textSoft}>
                {ocrStatus === "running"
                  ? t("screenshotCheck.ocr.scanning")
                  : ocrStatus === "found"
                    ? t("screenshotCheck.ocr.found")
                    : t("screenshotCheck.ocr.fallback")}
              </Meta>
            </Stack>
          </Row>
          <InputField
            label={t("screenshotCheck.ocr.inputLabel")}
            placeholder={t("screenshotCheck.ocr.inputPlaceholder")}
            value={screenshotFlow.input.extractedText ?? ""}
            onChangeText={(text) => setScreenshotExtractedText(text, text.trim() ? inferMessageSource(text) : null)}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={4000}
          />
        </Surface>
      ) : null}

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={themeColors.surfaceRaised} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
            <Icon name="checkmark-done-circle-outline" size="md" color={themeColors.jade} />
          </Box>
          <Title>{t("screenshotCheck.checklistTitle")}</Title>
        </Row>
        <Meta color={themeColors.textSoft}>{t("screenshotCheck.signalsCount", { selected: selectedCount, total: screenshotSignalDefinitions.length })}</Meta>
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
                  {
                    backgroundColor: active ? themeColors.primaryContainer : themeColors.surfaceRaised,
                    borderColor: active ? themeColors.primary : themeColors.borderSoft,
                  },
                  pressed && { opacity: opacity.pressed },
                ]}
              >
                <Row gap="sm" align="flex-start">
                  <Icon
                    name={active ? "checkmark-circle" : "ellipse-outline"}
                    size="lg"
                    color={active ? themeColors.jade : themeColors.outline}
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
    borderWidth: 1,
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
