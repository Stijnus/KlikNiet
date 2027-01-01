import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, BackHandler, Linking, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Clipboard from "expo-clipboard";

import { Button } from "../src/components/Button";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { InputField } from "../src/components/InputField";
import { Screen } from "../src/components/Screen";
import { SegmentedControl } from "../src/components/SegmentedControl";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { ValidatingSkeleton } from "../src/components/ValidatingSkeleton";
import { useAppState } from "../src/state/app-state";
import { useConfig } from "../src/state/ConfigContext";
import { addScanResults } from "../src/repositories/scan-history";
import {
  buildPersonalForwardAddress,
  fetchForwardedEmailScans,
  getOrCreateInboxToken,
} from "../src/services/forwarded-scans";
import { iconContainers, radii, spacing } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { useT } from "../src/i18n/index";

type EmailCheckMode = "forward" | "paste";

function EmailHeaderCheckScreen() {
  const {
    emailHeaderFlow,
    setEmailHeaderInput,
    pasteEmailHeaderFromClipboard,
    analyzeEmailHeaderFlow,
    loadHistoryResult,
  } = useAppState();
  const config = useConfig();
  const themeColors = useThemeColors();
  const t = useT();
  const forwardingEnabled = config.featureFlags.enableEmailForwarding;
  const [mode, setMode] = useState<EmailCheckMode>(
    forwardingEnabled && !emailHeaderFlow.input.raw.trim() ? "forward" : "paste",
  );
  const [inboxToken, setInboxToken] = useState<string | null>(null);
  const [checkingInbox, setCheckingInbox] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const isValidating = emailHeaderFlow.status === "validating";
  const canAnalyze = !!emailHeaderFlow.input.raw.trim() && !isValidating;
  const forwardAddress = inboxToken ? buildPersonalForwardAddress(inboxToken) : null;

  useEffect(() => {
    if (!forwardingEnabled) return;
    let active = true;
    void getOrCreateInboxToken().then((token) => {
      if (active) setInboxToken(token);
    });
    return () => { active = false; };
  }, [forwardingEnabled]);

  useEffect(() => {
    if (emailHeaderFlow.input.raw.trim() && mode === "forward") {
      setMode("paste");
    }
    // Only auto-switch when incoming shared raw content arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emailHeaderFlow.input.raw]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        router.replace("/");
        return true;
      });
      return () => subscription.remove();
    }, [])
  );

  async function handleCopyForwardAddress() {
    if (!forwardAddress) return;
    await Clipboard.setStringAsync(forwardAddress);
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 2500);
  }

  async function handleOpenMailApp() {
    if (!forwardAddress) return;
    const mailto = `mailto:${encodeURIComponent(forwardAddress)}?subject=${encodeURIComponent("KlikNiet scan")}`;
    await Linking.openURL(mailto).catch(() => {});
  }

  async function handleCheckForwardedScans() {
    if (!inboxToken || checkingInbox) return;
    setCheckingInbox(true);
    try {
      const { scans, error } = await fetchForwardedEmailScans(inboxToken, "consume");
      if (error === "forwarded_scans_offline") {
        Alert.alert(t("emailForward.offlineTitle"), t("emailForward.offlineBody"));
        return;
      }
      if (error) {
        Alert.alert(t("emailForward.errorTitle"), t("emailForward.errorBody"));
        return;
      }
      if (scans.length === 0) {
        Alert.alert(t("emailForward.emptyTitle"), t("emailForward.emptyBody"));
        return;
      }
      await addScanResults(scans);
      loadHistoryResult(scans[0]);
      router.push("/result");
    } finally {
      setCheckingInbox(false);
    }
  }

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow={t("emailHeaderCheck.eyebrow")}
      title={t("emailHeaderCheck.title")}
      description={t("emailHeaderCheck.subtitle")}
    >
      {forwardingEnabled ? (
        <SegmentedControl
          options={[
            { value: "forward" as EmailCheckMode, label: t("emailForward.mode.forward") },
            { value: "paste" as EmailCheckMode, label: t("emailForward.mode.paste") },
          ]}
          value={mode}
          onChange={setMode}
          accessibilityLabel={t("emailHeaderCheck.title")}
        />
      ) : null}

      {forwardingEnabled && mode === "forward" ? (
        <Surface tone="default" variant="editorial" gap="md">
          <Row gap="sm">
            <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.lg} height={iconContainers.lg} align="center" justify="center">
              <Icon name="mail-open-outline" size="xl" color={themeColors.jade} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>{t("emailForward.title")}</Title>
              <Meta color={themeColors.textSoft}>{t("emailForward.subtitle")}</Meta>
            </Stack>
          </Row>

          <View style={[styles.addressBox, { backgroundColor: themeColors.surfaceQuiet, borderColor: themeColors.borderSoft }]}>
            <Text
              selectable
              numberOfLines={2}
              style={[styles.addressText, { color: themeColors.text }]}
            >
              {forwardAddress ?? "…"}
            </Text>
          </View>

          <Stack gap="xs">
            <Button
              variant="secondary"
              size="sm"
              icon={copied ? "checkmark-outline" : "copy-outline"}
              disabled={!forwardAddress}
              onPress={() => { void handleCopyForwardAddress(); }}
            >
              {copied ? t("emailForward.copiedTitle") : t("emailForward.btn.copy")}
            </Button>
            {copied ? (
              <View style={[styles.copiedBanner, { backgroundColor: themeColors.successSoft }]}>
                <Icon name="checkmark-circle-outline" size="sm" color={themeColors.success} />
                <Text style={[styles.copiedText, { color: themeColors.success }]}>
                  {t("emailForward.copiedTitle")}
                </Text>
              </View>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              icon="mail-outline"
              disabled={!forwardAddress}
              onPress={() => { void handleOpenMailApp(); }}
            >
              {t("emailForward.btn.openMail")}
            </Button>
            <Button
              icon="refresh-outline"
              disabled={!inboxToken || checkingInbox}
              onPress={() => { void handleCheckForwardedScans(); }}
            >
              {checkingInbox ? t("emailForward.btn.checking") : t("emailForward.btn.checkResults")}
            </Button>
          </Stack>

          <Meta color={themeColors.textMuted}>{t("emailForward.privacyNote")}</Meta>
        </Surface>
      ) : (
        <Surface tone="default" variant="editorial" gap="md">
          <Row gap="sm">
            <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.lg} height={iconContainers.lg} align="center" justify="center">
              <Icon name="mail-outline" size="xl" color={themeColors.jade} />
            </Box>
            <Stack flex={1} gap={2}>
              <Title>{t("emailHeaderCheck.pasteTitle")}</Title>
              <Meta color={themeColors.textSoft}>{t("emailHeaderCheck.pasteHint")}</Meta>
            </Stack>
          </Row>

          <InputField
            label={t("emailHeaderCheck.inputLabel")}
            placeholder={t("emailHeaderCheck.inputPlaceholder")}
            value={emailHeaderFlow.input.raw}
            onChangeText={setEmailHeaderInput}
            error={emailHeaderFlow.error}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={10000}
          />

          <Stack gap="xs">
            <Button variant="secondary" size="sm" icon="clipboard-outline" onPress={() => void pasteEmailHeaderFromClipboard()}>
              {t("emailHeaderCheck.btn.paste")}
            </Button>
            {emailHeaderFlow.status === "error" ? (
              <Button
                variant="ghost"
                size="sm"
                icon="refresh-outline"
                onPress={() => setEmailHeaderInput(emailHeaderFlow.input.raw)}
                accessibilityLabel={t("emailHeaderCheck.retryA11y")}
              >
                {t("emailHeaderCheck.retryA11y")}
              </Button>
            ) : null}
            {isValidating ? <ValidatingSkeleton /> : null}
            <Button
              icon="search"
              disabled={!canAnalyze}
              onPress={async () => {
                if (await analyzeEmailHeaderFlow()) {
                  router.push("/result");
                }
              }}
            >
              {t("emailHeaderCheck.analyzeButton")}
            </Button>
          </Stack>
        </Surface>
      )}

      <Surface tone="muted" variant="panel" gap="md">
        <Row gap="sm" align="center">
          <Box background={themeColors.surfaceRaised} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
            <Icon name="eye-outline" size="md" color={themeColors.jade} />
          </Box>
          <Title>{t("emailHeaderCheck.eyePanel.title")}</Title>
        </Row>
        <Stack gap="sm">
          {[
            t("emailHeaderCheck.eyePanel.item1"),
            t("emailHeaderCheck.eyePanel.item2"),
            t("emailHeaderCheck.eyePanel.item3"),
            t("emailHeaderCheck.eyePanel.item4"),
          ].map((item) => (
            <Row key={item} gap="sm" align="center">
              <Box background={themeColors.surfaceRaised} radius="pill" width={iconContainers.sm} height={iconContainers.sm} align="center" justify="center">
                <Icon name="checkmark" size="xs" color={themeColors.jade} />
              </Box>
              <Body color={themeColors.textSoft} style={{ flex: 1 }}>{item}</Body>
            </Row>
          ))}
        </Stack>
      </Surface>
    </Screen>
  );
}

const styles = StyleSheet.create({
  addressBox: {
    borderRadius: radii.md,
    borderWidth: 1,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.sm + 2,
    alignItems: "center",
  },
  addressText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11.5,
    lineHeight: 17,
    textAlign: "center",
  },
  copiedBanner: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },
  copiedText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12.5,
    lineHeight: 17,
  },
});

export default function EmailHeaderCheckScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <EmailHeaderCheckScreen />
    </ErrorBoundary>
  );
}
