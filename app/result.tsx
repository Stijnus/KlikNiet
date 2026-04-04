import { useEffect, useRef, useState } from "react";
import { Share, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import ViewShot from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { ResultShareCard } from "../src/components/ResultShareCard";

import { Button } from "../src/components/Button";
import { Cell } from "../src/components/Cell";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { RiskBadge } from "../src/components/RiskBadge";
import { Screen } from "../src/components/Screen";
import { ServiceBanner } from "../src/components/ServiceBanner";
import { getEmergencyActions } from "../src/repositories/emergency";
import { submitReport } from "../src/repositories/remote/reports";
import { useAppState } from "../src/state/app-state";
import { useConfig } from "../src/state/ConfigContext";
import { colors } from "../src/theme/tokens";
import { t } from "../src/i18n/index";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Headline, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";

const flowLabels: Record<import("../src/domain/scan").ScanKind, string> = {
  link: "Linkcontrole",
  phone: "Nummercontrole",
  screenshot: "Schermafbeelding",
  message: "Berichtcontrole",
  qr: "QR-controle",
  "email-header": "E-mailheadercontrole",
};

function ResultScreen() {
  const { currentResult, linkFlow, phoneFlow, screenshotFlow, messageFlow, qrFlow } = useAppState();
  const config = useConfig();
  const cardRef = useRef<any>(null);
  const [reported, setReported] = useState(false);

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

  useEffect(() => {
    if (!currentResult) {
      router.replace("/");
    }
  }, [currentResult]);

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

  if (!currentResult) {
    return null;
  }

  const rawInput =
    currentResult.kind === "link"
      ? linkFlow.input.raw
      : currentResult.kind === "phone"
        ? phoneFlow.input.raw
        : currentResult.kind === "screenshot"
          ? (screenshotFlow.input.asset?.uri ?? "")
          : currentResult.kind === "message"
            ? messageFlow.input.raw
            : qrFlow.input.raw;

  const RISK_LABELS: Record<string, string> = {
    low: "Laag risico",
    caution: "Let op",
    suspicious: "Verdacht",
    high_risk: "Hoog risico",
  };

  const handleMeldDit = () => {
    if (process.env.EXPO_PUBLIC_USE_REMOTE === "true") {
      void submitReport(currentResult, rawInput);
    }
    setReported(true);
    setTimeout(() => setReported(false), 2000);
  };

  const handleShare = async () => {
    await Share.share({
      message: `${RISK_LABELS[currentResult.risk] ?? currentResult.risk}: ${currentResult.headline}\n\n${currentResult.summary}\n\nGecontroleerd met KlikNiet — bescherm jezelf tegen phishing.`,
    });
  };

  const emergencyActions = getEmergencyActions(currentResult.risk, currentResult.kind, config);
  const requiresEmergency = currentResult.risk === "high_risk" || currentResult.risk === "suspicious";

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Analyse voltooid"
      title="Resultaat van de controle"
      description="Gebruik het resultaat als veiligheidscheck, niet als juridisch of forensisch oordeel."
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
    >
      {currentResult.reasons.some((r) => r.id.endsWith("-unavailable")) ? (
        <ServiceBanner />
      ) : null}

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
              icon={reason.id.endsWith("-unavailable") ? "information-circle-outline" : "alert-circle"}
              iconColor={
                reason.id.endsWith("-unavailable")
                  ? colors.textSoft
                  : reason.severity === "high_risk"
                    ? colors.danger
                    : colors.primary
              }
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
            Bekijk noodstappen
          </Button>
        ) : (
          <Button onPress={() => router.replace("/")}>{t("result.btn.home")}</Button>
        )}
        <Button variant="secondary" onPress={() => router.replace("/")}>
          {t("result.btn.checkAnother")}
        </Button>
        {emergencyActions.length > 0 ? (
          <Button variant="ghost" onPress={() => router.push("/nood")}>
            {t("result.btn.official")}
          </Button>
        ) : null}
        {reported ? (
          <Body color={colors.textSoft} align="center">{t("result.reported")}</Body>
        ) : (
          <Button variant="ghost" onPress={handleMeldDit}>
            Meld dit
          </Button>
        )}
        <Button
          variant="ghost"
          icon="image-outline"
          onPress={() => void handleShareCard()}
        >
          Deel als afbeelding
        </Button>
      </Stack>

      {/* Off-screen capture target */}
      <ViewShot
        ref={cardRef}
        options={{ format: "png", quality: 1 }}
        style={styles.offscreen}
      >
        <ResultShareCard result={currentResult} />
      </ViewShot>
    </Screen>
  );
}

export default function ResultScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <ResultScreen />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  offscreen: {
    position: "absolute",
    top: -9999,
    left: 0,
  },
});
