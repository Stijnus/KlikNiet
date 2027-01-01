import { useCallback, useRef, useState } from "react";
import { BackHandler, Linking, StyleSheet } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { ValidatingSkeleton } from "../src/components/ValidatingSkeleton";
import { useAppState } from "../src/state/app-state";
import { iconContainers, radii } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { useT } from "../src/i18n/index";

function QrCheckScreen() {
  const { qrFlow, setQrInput, loadExampleQrUrl, analyzeQrFlow } = useAppState();
  const themeColors = useThemeColors();
  const [permission, requestPermission] = useCameraPermissions();
  const [showCamera, setShowCamera] = useState(false);
  const scanLockedRef = useRef(false);
  const t = useT();
  const isValidating = qrFlow.status === "validating";
  const canAnalyze = !!qrFlow.input.raw.trim() && !isValidating;

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        if (showCamera) {
          setShowCamera(false);
          return true;
        }
        router.replace("/");
        return true;
      });
      return () => subscription.remove();
    }, [showCamera])
  );

  const handleScanQr = async () => {
    try {
      if (!permission?.granted) {
        const result = await requestPermission();
        if (!result.granted) return;
      }
      scanLockedRef.current = false;
      setShowCamera(true);
    } catch {
      // Permission request unavailable on this device
    }
  };

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow={t("qrCheck.eyebrow")}
      title={t("qrCheck.title")}
      description={t("qrCheck.description")}
    >
      {showCamera ? (
        <Surface tone="default" variant="panel" gap="md">
          <CameraView
            style={[styles.camera, { backgroundColor: themeColors.surfaceContainerHigh }]}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={(scanned) => {
              if (scanLockedRef.current) return;
              scanLockedRef.current = true;
              setShowCamera(false);
              setQrInput(scanned.data);
            }}
          />
          <Button variant="ghost" onPress={() => setShowCamera(false)}>
            {t("qrCheck.btn.cancel")}
          </Button>
        </Surface>
      ) : (
        <Surface tone="default" variant="editorial" gap="md">
          <Row gap="sm">
            <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.lg} height={iconContainers.lg} align="center" justify="center">
              <Icon name="qr-code-outline" size="xl" color={themeColors.jade} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>{t("qrCheck.card.title")}</Title>
              <Meta color={themeColors.textSoft}>{t("qrCheck.card.hint")}</Meta>
            </Stack>
          </Row>

          <Button variant="secondary" size="sm" icon="camera-outline" onPress={handleScanQr}>
            {t("qrCheck.scanButton")}
          </Button>

          {!permission?.granted && permission?.canAskAgain === false ? (
            <>
              <Meta color={themeColors.danger}>
                {t("qrCheck.cameraDenied")}
              </Meta>
              <Button
                variant="secondary"
                icon="settings-outline"
                onPress={() => void Linking.openSettings().catch(() => {})}
                accessibilityLabel={t("qrCheck.openSettingsA11y")}
              >
                {t("qrCheck.openSettings")}
              </Button>
            </>
          ) : null}

          <InputField
            label={t("qrCheck.pasteLabel")}
            placeholder={t("qrCheck.pastePlaceholder")}
            value={qrFlow.input.raw}
            onChangeText={setQrInput}
            error={qrFlow.error}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={2048}
          />

          <Stack gap="xs">
            <Button variant="ghost" size="sm" onPress={loadExampleQrUrl}>
              {t("qrCheck.useExample")}
            </Button>
            {qrFlow.status === "error" ? (
              <Button
                variant="ghost"
                size="sm"
                icon="refresh-outline"
                onPress={() => setQrInput(qrFlow.input.raw)}
                accessibilityLabel={t("qrCheck.retryA11y")}
              >
                {t("qrCheck.retryA11y")}
              </Button>
            ) : null}
            {isValidating ? <ValidatingSkeleton /> : null}
            <Button
              icon="search"
              disabled={!canAnalyze}
              onPress={async () => {
                if (await analyzeQrFlow()) {
                  router.push("/result");
                }
              }}
            >
              {t("qrCheck.analyzeButton")}
            </Button>
          </Stack>
        </Surface>
      )}

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={themeColors.surfaceRaised} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
            <Icon name="eye-outline" size="md" color={themeColors.jade} />
          </Box>
          <Title>{t("qrCheck.eyePanel.title")}</Title>
        </Row>
        <Stack gap="sm">
          {[
            t("qrCheck.eyePanel.item1"),
            t("qrCheck.eyePanel.item2"),
            t("qrCheck.eyePanel.item3"),
          ].map((expl) => (
            <Row key={expl} gap="sm" align="center">
              <Box background={themeColors.surfaceRaised} radius="pill" width={iconContainers.sm} height={iconContainers.sm} align="center" justify="center">
                <Icon name="checkmark" size="xs" color={themeColors.jade} />
              </Box>
              <Body color={themeColors.textSoft} style={{ flex: 1 }}>{expl}</Body>
            </Row>
          ))}
        </Stack>
      </Surface>
    </Screen>
  );
}

const styles = StyleSheet.create({
  camera: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: radii.lg,
    overflow: "hidden",
  },
});

export default function QrCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <QrCheckScreen />
    </ErrorBoundary>
  );
}
