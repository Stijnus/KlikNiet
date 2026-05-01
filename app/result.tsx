import { useEffect, useRef, useState } from "react";
import { Share, Pressable, StyleSheet, View } from "react-native";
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
import { useThemeColors } from "../src/theme/ThemeContext";
import { t } from "../src/i18n/index";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Headline, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import type { RiskLevel } from "../src/domain/risk";

const riskIcon: Record<RiskLevel, keyof typeof Ionicons.glyphMap> = {
  low: "checkmark-circle-outline",
  caution: "alert-circle-outline",
  suspicious: "warning-outline",
  high_risk: "flame-outline",
};

function ResultScreen() {
  const { currentResult, linkFlow, phoneFlow, screenshotFlow, messageFlow, qrFlow, emailHeaderFlow } = useAppState();
  const config = useConfig();
  const cardRef = useRef<any>(null);
  const [reported, setReported] = useState(false);
  const themeColors = useThemeColors();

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

  let rawInput: string;
  switch (currentResult.kind) {
    case "link":         rawInput = linkFlow.input.raw; break;
    case "phone":        rawInput = phoneFlow.input.raw; break;
    case "screenshot":   rawInput = screenshotFlow.input.asset?.uri ?? ""; break;
    case "message":      rawInput = messageFlow.input.raw; break;
    case "email-header": rawInput = emailHeaderFlow.input.raw; break;
    case "qr":           rawInput = qrFlow.input.raw; break;
    default: {
      const _exhaustive: never = currentResult.kind;
      rawInput = "";
    }
  }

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
  const riskSurface: Record<RiskLevel, string> = {
    low: themeColors.secondaryContainer,
    caution: themeColors.cautionSoft,
    suspicious: themeColors.tertiaryFixed,
    high_risk: themeColors.errorContainer,
  };
  const riskAccent: Record<RiskLevel, string> = {
    low: themeColors.onSecondaryContainer,
    caution: themeColors.caution,
    suspicious: themeColors.tertiary,
    high_risk: themeColors.error,
  };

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
          <Box
            background={riskSurface[currentResult.risk]}
            radius={12}
            width={52}
            height={52}
            align="center"
            justify="center"
          >
            <Ionicons name={riskIcon[currentResult.risk]} size={28} color={riskAccent[currentResult.risk]} />
          </Box>
          <View style={styles.heroBadge}>
            <RiskBadge risk={currentResult.risk} />
          </View>
        </Row>
        <Stack gap="xs">
          <Meta color={riskAccent[currentResult.risk]}>
            {t(`result.flowLabel.${currentResult.kind}` as Parameters<typeof t>[0])}
          </Meta>
          <Headline>{currentResult.headline}</Headline>
          <Body color={colors.textSecondary}>{currentResult.summary}</Body>
        </Stack>
      </Surface>

      <Surface tone="default" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={colors.secondaryContainer} radius={12} width={36} height={36} align="center" justify="center">
            <Ionicons name="search-outline" size={18} color={colors.primary} />
          </Box>
          <Title>Waarom we dit denken</Title>
        </Row>
        <Stack gap="sm">
          {currentResult.reasons.map((reason) => {
            const isUnavailable = reason.id.endsWith("-unavailable");
            const isHighRisk = reason.severity === "high_risk";
            const iconBg = isUnavailable ? colors.surfaceContainerHigh : isHighRisk ? colors.errorContainer : colors.secondaryContainer;
            const iconColor = isUnavailable ? colors.textSoft : isHighRisk ? colors.error : colors.primary;
            const iconName: keyof typeof Ionicons.glyphMap = isUnavailable ? "information-circle-outline" : "alert-circle";
            return (
              <Row key={reason.id} gap="sm" align="flex-start">
                <Box background={iconBg} radius={10} width={32} height={32} align="center" justify="center">
                  <Ionicons name={iconName} size={16} color={iconColor} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Body weight="600">{reason.label}</Body>
                  {reason.detail ? <Meta color={colors.textSoft}>{reason.detail}</Meta> : null}
                </Stack>
              </Row>
            );
          })}
        </Stack>
      </Surface>

      <Surface tone="default" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={colors.secondaryContainer} radius={12} width={36} height={36} align="center" justify="center">
            <Ionicons name="list-outline" size={18} color={colors.primary} />
          </Box>
          <Title>Waargenomen details</Title>
        </Row>
        <Stack gap="xs">
          {currentResult.evidence.map((item) => (
            <Stack key={`${item.label}-${item.value}`} gap={2} style={styles.evidenceItem}>
              <Meta color={colors.textSoft}>{item.label}</Meta>
              <Body
                color={item.highlighted ? colors.error : colors.text}
                weight={item.highlighted ? "600" : undefined}
                style={styles.evidenceValue}
              >
                {item.value}
              </Body>
            </Stack>
          ))}
        </Stack>
      </Surface>

      <Surface tone="default" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={colors.secondaryContainer} radius={12} width={36} height={36} align="center" justify="center">
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
          </Box>
          <Title>Wat je nu best doet</Title>
        </Row>
        <Stack gap="sm">
          {currentResult.recommendedActions.map((action) => {
            const isDanger = action.tone === "danger";
            const iconBg = isDanger ? colors.tertiaryFixed : colors.secondaryContainer;
            const iconColor = isDanger ? colors.tertiary : colors.primary;
            const iconName: keyof typeof Ionicons.glyphMap = isDanger ? "warning-outline" : "checkmark-circle-outline";
            return (
              <Row key={action.id} gap="sm" align="flex-start">
                <Box background={iconBg} radius={10} width={32} height={32} align="center" justify="center">
                  <Ionicons name={iconName} size={16} color={iconColor} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Body weight="600">{action.label}</Body>
                  {action.detail ? <Meta color={colors.textSoft}>{action.detail}</Meta> : null}
                </Stack>
              </Row>
            );
          })}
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
        <Button variant="secondary" size="sm" onPress={() => router.replace("/")}>
          {t("result.btn.checkAnother")}
        </Button>
        {emergencyActions.length > 0 ? (
          <Button variant="ghost" size="sm" onPress={() => router.push("/nood")}>
            {t("result.btn.official")}
          </Button>
        ) : null}
        {reported ? (
          <Body color={colors.textSoft} align="center">{t("result.reported")}</Body>
        ) : (
          <Button variant="ghost" size="sm" onPress={handleMeldDit}>
            Meld dit
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          icon="image-outline"
          onPress={() => void handleShareCard()}
        >
          Deel als afbeelding
        </Button>
      </Stack>

      <Meta color={colors.textMuted} align="center" style={{ marginTop: 8 }}>
        KlikNiet biedt geen garantie. Neem bij twijfel rechtstreeks contact op met de officiele organisatie via haar officiele website of telefoonnummer.
      </Meta>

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
  heroBadge: {
    flexShrink: 0,
  },
  evidenceItem: {
    minWidth: 0,
  },
  evidenceValue: {
    minWidth: 0,
  },
  offscreen: {
    position: "absolute",
    top: -9999,
    left: 0,
  },
});
