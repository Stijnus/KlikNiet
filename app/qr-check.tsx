import { useCallback, useState } from "react";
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
import { t } from "../src/i18n/index";

function QrCheckScreen() {
  const { qrFlow, setQrInput, loadExampleQrUrl, analyzeQrFlow } = useAppState();
  const themeColors = useThemeColors();
  const [permission, requestPermission] = useCameraPermissions();
  const [showCamera, setShowCamera] = useState(false);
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
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) return;
    }
    setShowCamera(true);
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
            <Box background={themeColors.primary} radius="xs" width={iconContainers.lg} height={iconContainers.lg} align="center" justify="center">
              <Icon name="qr-code-outline" size="xl" color={themeColors.textInverse} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>{t("qrCheck.card.title")}</Title>
              <Meta color={themeColors.textSoft}>{t("qrCheck.card.hint")}</Meta>
            </Stack>
          </Row>

          <Button variant="secondary" size="sm" icon="camera-outline" onPress={handleScanQr}>
            Scan QR-code met camera
          </Button>

          {!permission?.granted && permission?.canAskAgain === false ? (
            <>
              <Meta color={themeColors.danger}>
                Cameratoegang is permanent geweigerd. Ga naar Instellingen om dit te wijzigen.
              </Meta>
              <Button
                variant="secondary"
                icon="settings-outline"
                onPress={() => void Linking.openSettings()}
                accessibilityLabel="Open Instellingen om toestemming te geven"
              >
                Open Instellingen
              </Button>
            </>
          ) : null}

          <InputField
            label="Of plak QR-inhoud"
            placeholder="https://voorbeeld.be of andere QR-inhoud"
            value={qrFlow.input.raw}
            onChangeText={setQrInput}
            error={qrFlow.error}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={2048}
          />

          <Stack gap="xs">
            <Button variant="ghost" size="sm" onPress={loadExampleQrUrl}>
              Gebruik voorbeeld QR-inhoud
            </Button>
            {qrFlow.status === "error" ? (
              <Button
                variant="ghost"
                size="sm"
                icon="refresh-outline"
                onPress={() => setQrInput(qrFlow.input.raw)}
                accessibilityLabel="Probeer opnieuw"
              >
                Probeer opnieuw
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
              Analyseer QR-code
            </Button>
          </Stack>
        </Surface>
      )}

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={themeColors.primary} radius="xs" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
            <Icon name="eye-outline" size="md" color={themeColors.textInverse} />
          </Box>
          <Title>Wat we controleren</Title>
        </Row>
        <Stack gap="sm">
          {[
            "Als de QR een link bevat: volledige linkanalyse",
            "WiFi- en vCard-QR's worden herkend maar bevatten geen link",
            "Onleesbare of verdacht gevormde QR-inhoud",
          ].map((expl) => (
            <Row key={expl} gap="sm" align="center">
              <Box background={themeColors.primary} radius="xs" width={iconContainers.sm} height={iconContainers.sm} align="center" justify="center">
                <Icon name="checkmark" size="xs" color={themeColors.textInverse} />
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
