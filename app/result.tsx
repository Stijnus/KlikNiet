import { useEffect, useRef, useState } from "react";
import { Platform, Share, Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import ViewShot from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { ResultShareCard } from "../src/components/ResultShareCard";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { LatestAlertsSection } from "../src/components/LatestAlertsSection";
import { RiskBadge } from "../src/components/RiskBadge";
import { Screen } from "../src/components/Screen";
import { ServiceBanner } from "../src/components/ServiceBanner";
import { getEmergencyActions } from "../src/repositories/emergency";
import { submitReport } from "../src/repositories/remote/reports";
import { getLocalizedScanHeadline, getLocalizedScanSummary } from "../src/services/scan-localization";
import { useAppState } from "../src/state/app-state";
import { useConfig } from "../src/state/ConfigContext";
import { useThemeColors } from "../src/theme/ThemeContext";
import { getRiskLabel, riskVisuals } from "../src/theme/risk-visuals";
import { useT } from "../src/i18n/index";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Headline, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { iconContainers, radii, withOpacity } from "../src/theme/tokens";

function ResultScreen() {
  const { activeKind, currentResult, linkFlow, phoneFlow, screenshotFlow, messageFlow, qrFlow, emailHeaderFlow } = useAppState();
  const config = useConfig();
  const cardRef = useRef<any>(null);
  const [reported, setReported] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportError, setReportError] = useState(false);

  useEffect(() => {
    setReported(false);
    setReportError(false);
  }, [currentResult]);
  const themeColors = useThemeColors();
  const t = useT();

  const handleShareCard = async () => {
    if (!cardRef.current) return;
    try {
      const uri = await (cardRef.current as any).capture();
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "image/png" });
      }
    } catch {
    }
  };

  useEffect(() => {
    if (!currentResult) {
      router.replace(activeKind === "phone" ? "/number-check" : `/${activeKind}-check`);
    }
  }, [activeKind, currentResult]);

  useEffect(() => {
    if (!currentResult || !config.haptics || Platform.OS === "web") return;
    if (currentResult.risk === "high_risk") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } else if (currentResult.risk === "suspicious") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    } else {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [currentResult, config.haptics]);

  if (!currentResult) {
    return null;
  }

  let rawInput: string;
  switch (currentResult.kind) {
    case "link":         rawInput = linkFlow.input.raw; break;
    case "phone":        rawInput = phoneFlow.input.raw; break;
    case "screenshot": {
      const selected = Object.entries(screenshotFlow.input.signalSelections)
        .filter(([, on]) => on)
        .map(([id]) => id);
      rawInput = selected.length > 0 ? `screenshot-signals:${selected.join(",")}` : "screenshot-checklist";
      break;
    }
    case "message":      rawInput = messageFlow.input.raw; break;
    case "email-header": rawInput = emailHeaderFlow.input.raw; break;
    case "qr":           rawInput = qrFlow.input.raw; break;
    default: {
      currentResult.kind satisfies never;
      rawInput = "";
    }
  }

  const visual = riskVisuals[currentResult.risk];
  const accent = themeColors[visual.accent];
  const surface = themeColors[visual.surface];

  const handleMeldDit = async () => {
    if (reporting) return;
    setReporting(true);
    setReportError(false);
    const submitted = await submitReport(currentResult, rawInput);
    setReported(submitted);
    setReportError(!submitted);
    setReporting(false);
  };

  const localizedHeadline = getLocalizedScanHeadline(currentResult, t);
  const localizedSummary = getLocalizedScanSummary(currentResult, t);

  const handleShare = async () => {
    const message = `${getRiskLabel(currentResult.risk)}: ${localizedHeadline}\n\n${localizedSummary}\n\n${t("result.shareMessage")}`;
    try {
      if (Platform.OS === "web") {
        await Clipboard.setStringAsync(message);
        return;
      }
      await Share.share({ message });
    } catch {
      await Clipboard.setStringAsync(message).catch(() => {});
    }
  };

  const emergencyActions = getEmergencyActions(currentResult.risk, currentResult.kind, config);
  const requiresEmergency = currentResult.risk === "high_risk" || currentResult.risk === "suspicious";

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow={t("result.eyebrow")}
      title={t("result.title")}
      description={t("result.subtitle")}
      headerRight={
        <Pressable
          onPress={() => void handleShare()}
          accessibilityRole="button"
          accessibilityLabel={t("result.shareA11y")}
          hitSlop={6}
          style={({ pressed }) => ({
            opacity: pressed ? 0.7 : 1,
            width: 38,
            height: 38,
            borderRadius: radii.pill,
            backgroundColor: themeColors.surfaceRaised,
            borderWidth: 1,
            borderColor: themeColors.borderSoft,
            alignItems: "center",
            justifyContent: "center",
          })}
        >
          <Icon name="share-outline" size="md" color={themeColors.text} />
        </Pressable>
      }
    >
      {currentResult.reasons.some((r) => r.id.endsWith("-unavailable")) ? (
        <ServiceBanner />
      ) : null}

      <Surface
        tone={visual.tone}
        variant="hero"
        gap="md"
        style={{
          backgroundColor: surface,
          borderWidth: 1,
          borderColor: withOpacity(accent, 0.2),
        }}
      >
        <Row justify="space-between" align="center" wrap="wrap" gap="sm">
          <Box
            background={themeColors.surfaceRaised}
            radius="pill"
            width={iconContainers.xl}
            height={iconContainers.xl}
            align="center"
            justify="center"
            style={{ borderWidth: 1, borderColor: withOpacity(accent, 0.22) }}
          >
            <Icon name={visual.iconLead} size="xxl" color={accent} />
          </Box>
          <View style={styles.heroBadge}>
            <RiskBadge risk={currentResult.risk} elevated />
          </View>
        </Row>
        <Stack gap="xs">
          <Meta color={accent}>
            {t(`result.flowLabel.${currentResult.kind}` as Parameters<typeof t>[0])}
          </Meta>
          <Headline>{localizedHeadline}</Headline>
          <Body color={themeColors.textSoft}>{localizedSummary}</Body>
        </Stack>
      </Surface>

      {currentResult.reasons.length > 0 ? (
        <Surface tone="default" variant="panel" gap="md">
          <Row gap="sm" align="center">
            <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
              <Icon name="search-outline" size="md" color={themeColors.jade} />
            </Box>
            <Title>{t("result.whyWeThinkSo")}</Title>
          </Row>
          <Stack gap="sm">
            {currentResult.reasons.map((reason) => {
              const isUnavailable = reason.id.endsWith("-unavailable");
              const reasonVisual = riskVisuals[reason.severity];
              const iconBg = isUnavailable ? themeColors.surfaceContainerHigh : themeColors[reasonVisual.surface];
              const iconColor = isUnavailable ? themeColors.textSoft : themeColors[reasonVisual.accent];
              const iconName = isUnavailable ? "information-circle-outline" : reasonVisual.icon;
              return (
                <Row key={reason.id} gap="sm" align="flex-start">
                  <Box background={iconBg} radius={10} width={iconContainers.sm} height={iconContainers.sm} align="center" justify="center">
                    <Icon name={iconName} size="sm" color={iconColor} />
                  </Box>
                  <Stack flex={1} gap={2}>
                    <Body weight="600">{reason.label}</Body>
                    {reason.detail ? <Meta color={themeColors.textSoft}>{reason.detail}</Meta> : null}
                  </Stack>
                </Row>
              );
            })}
          </Stack>
        </Surface>
      ) : null}

      <Surface tone="default" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
            <Icon name="list-outline" size="md" color={themeColors.jade} />
          </Box>
          <Title>{t("result.observedDetails")}</Title>
        </Row>
        <Stack gap="xs">
          {currentResult.evidence.map((item) => (
            <Stack key={`${item.label}-${item.value}`} gap={2} style={styles.evidenceItem}>
              <Meta color={themeColors.textSoft}>{item.label}</Meta>
              <Body
                color={item.highlighted ? themeColors.error : themeColors.text}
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
          <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
            <Icon name="shield-checkmark-outline" size="md" color={themeColors.jade} />
          </Box>
          <Title>{t("result.bestActions")}</Title>
        </Row>
        <Stack gap="sm">
          {currentResult.recommendedActions.map((action) => {
            const isDanger = action.tone === "danger";
            const iconBg = isDanger ? themeColors.tertiaryFixed : themeColors.primaryContainer;
            const iconColor = isDanger ? themeColors.tertiary : themeColors.jade;
            const iconName = isDanger ? "warning-outline" : "arrow-forward-outline";
            return (
              <Row key={action.id} gap="sm" align="flex-start">
                <Box background={iconBg} radius="pill" width={iconContainers.sm} height={iconContainers.sm} align="center" justify="center">
                  <Icon name={iconName} size="sm" color={iconColor} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Body weight="600">{action.label}</Body>
                  {action.detail ? <Meta color={themeColors.textSoft}>{action.detail}</Meta> : null}
                </Stack>
              </Row>
            );
          })}
        </Stack>
      </Surface>

      <Stack gap="xs">
        {requiresEmergency ? (
          <Button icon="help-buoy-outline" variant={currentResult.risk === "high_risk" ? "danger" : "primary"} onPress={() => router.push("/nood")}>
            {t("result.viewEmergency")}
          </Button>
        ) : (
          <Button icon="home-outline" onPress={() => router.replace("/")}>{t("result.btn.home")}</Button>
        )}
        <Button icon="search-outline" variant="secondary" size="sm" onPress={() => router.replace("/")}>
          {t("result.btn.checkAnother")}
        </Button>
        {emergencyActions.length > 0 ? (
          <Button icon="help-buoy-outline" variant="ghost" size="sm" onPress={() => router.push("/nood")}>
            {t("result.btn.official")}
          </Button>
        ) : null}
        <Meta color={themeColors.textSoft} align="center">{t("result.reportDisclosure")}</Meta>
        {reportError ? <Body accessibilityRole="alert" color={themeColors.error} align="center">{t("result.reportFailed")}</Body> : null}
        {reported ? (
          <Body color={themeColors.textSoft} align="center">{t("result.reported")}</Body>
        ) : (
          <Button icon="flag-outline" variant="ghost" size="sm" disabled={reporting} onPress={() => void handleMeldDit()}>
            {t("result.reportThis")}
          </Button>
        )}
        <Row gap="xs">
          <Box flex={1}>
            <Button
              variant="secondary"
              size="sm"
              icon="share-outline"
              onPress={() => void handleShare()}
            >
              {t("result.shareAsText")}
            </Button>
          </Box>
          {Platform.OS !== "web" ? (
            <Box flex={1}>
              <Button
                variant="secondary"
                size="sm"
                icon="image-outline"
                onPress={() => void handleShareCard()}
              >
                {t("result.shareAsImage")}
              </Button>
            </Box>
          ) : null}
        </Row>
      </Stack>

      {currentResult ? <LatestAlertsSection /> : null}

      <Meta color={themeColors.textMuted} align="center" style={{ marginTop: 8 }}>
        {t("result.disclaimer")}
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
    maxWidth: "100%",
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
