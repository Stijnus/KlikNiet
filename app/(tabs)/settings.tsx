import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../src/components/Button";
import { EditorialHeading } from "../../src/components/EditorialHeading";
import { Icon, type IconName } from "../../src/components/Icon";
import { TopBar } from "../../src/components/TopBar";
import { SegmentedControl } from "../../src/components/SegmentedControl";
import { Box, Row, Stack } from "../../src/components/ui/Layout";
import { Body, Meta, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { iconContainers, layout, opacity, radii, spacing } from "../../src/theme/tokens";
import type { ThemePreference } from "../../src/theme/tokens";
import { useConfig, useUpdateConfig } from "../../src/state/ConfigContext";
import { useLocale, detectLocale, useT } from "../../src/i18n/index";
import type { SupportedLocale, TranslationKey } from "../../src/i18n/types";
import { clearScanHistory } from "../../src/repositories/scan-history";
import { getReleaseChannelInfo, switchToReleaseChannel } from "../../src/services/beta-channel";
import {
  getNotificationScannerStatus,
  openNotificationScannerSettings,
  setNotificationScannerOptIn,
  type NotificationScannerStatus,
} from "../../src/services/proactive-protection";
import {
  captureException,
  flushCrashReporting,
  getCrashReportingDiagnostics,
  initializeCrashReporting,
  setCrashReportingEnabled,
} from "../../src/services/crash-reporting";

type SettingsRowProps = {
  icon: IconName;
  title: string;
  subtitle: string;
  onPress: () => void;
  chevron?: boolean;
  showDivider?: boolean;
  destructive?: boolean;
};

function SettingsRow({
  icon,
  title,
  subtitle,
  onPress,
  chevron = true,
  showDivider = false,
  destructive = false,
}: SettingsRowProps) {
  const colors = useThemeColors();
  return (
    <View>
      {showDivider ? <View style={[styles.hairline, { backgroundColor: colors.hairline }]} /> : null}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityHint={subtitle}
        style={({ pressed }) => [styles.rowPress, pressed && { opacity: opacity.pressed }]}
      >
        <Box
          background={destructive ? colors.errorContainer : colors.surfaceQuiet}
          radius="pill"
          width={iconContainers.md}
          height={iconContainers.md}
          align="center"
          justify="center"
        >
          <Icon name={icon} size="md" color={destructive ? colors.danger : colors.jade} />
        </Box>
        <Stack flex={1} gap={1}>
          <Text style={[styles.rowTitle, { color: destructive ? colors.danger : colors.text }]}>
            {title}
          </Text>
          <Text style={[styles.rowSub, { color: colors.textSoft }]}>{subtitle}</Text>
        </Stack>
        {chevron ? <Icon name="chevron-forward" size="sm" color={colors.textMuted} /> : null}
      </Pressable>
    </View>
  );
}

const LANGUAGE_OPTIONS: { value: "auto" | SupportedLocale; labelKey: "settings.language.auto" | "settings.language.nl" | "settings.language.fr" | "settings.language.en" | "settings.language.de" }[] = [
  { value: "auto", labelKey: "settings.language.auto" },
  { value: "nl", labelKey: "settings.language.nl" },
  { value: "fr", labelKey: "settings.language.fr" },
  { value: "en", labelKey: "settings.language.en" },
  { value: "de", labelKey: "settings.language.de" },
];

const THEME_OPTIONS: { value: ThemePreference; key: string }[] = [
  { value: "system", key: "settings.theme.system" },
  { value: "light", key: "settings.theme.light" },
  { value: "dark", key: "settings.theme.dark" },
];

export default function SettingsScreen() {
  const colors = useThemeColors();
  const config = useConfig();
  const updateConfig = useUpdateConfig();
  const t = useT();
  useLocale();
  const detectedLocale = detectLocale();
  const [diagnosticsEnabled, setDiagnosticsEnabled] = useState(false);
  const [diagnosticsBusy, setDiagnosticsBusy] = useState(true);
  const [historyCleared, setHistoryCleared] = useState(false);
  const [channelBusy, setChannelBusy] = useState(false);
  const [scannerStatus, setScannerStatus] = useState<NotificationScannerStatus>({
    supported: false,
    optIn: false,
    systemPermissionGranted: false,
  });
  const diagnosticsChanging = useRef(false);
  const historyClearedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const channelInfo = getReleaseChannelInfo(config.releaseChannel);
  const isBeta = channelInfo.channel === "beta";
  const nativeBetaUrl =
    Platform.OS === "ios"
      ? config.betaNativeBuildUrls.ios
      : Platform.OS === "android"
        ? config.betaNativeBuildUrls.android
        : null;

  useEffect(() => {
    return () => {
      if (historyClearedTimerRef.current) clearTimeout(historyClearedTimerRef.current);
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!isBeta || Platform.OS !== "android") return;
      let active = true;
      const refreshStatus = () => {
        void getNotificationScannerStatus().then((status) => {
          if (active) setScannerStatus(status);
        });
      };
      refreshStatus();
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") refreshStatus();
      });
      return () => {
        active = false;
        sub.remove();
      };
    }, [isBeta]),
  );

  async function handleNotificationScannerChange(value: string) {
    if (value === "on") {
      Alert.alert(
        t("settings.proactive.android.consentTitle"),
        t("settings.proactive.android.consentBody"),
        [
          { text: t("settings.alert.clearHistory.cancel"), style: "cancel" },
          {
            text: t("settings.haptics.on"),
            onPress: () => {
              void setNotificationScannerOptIn(true).then(() => getNotificationScannerStatus()).then(setScannerStatus);
            },
          },
        ],
      );
      return;
    }
    await setNotificationScannerOptIn(false);
    setScannerStatus(await getNotificationScannerStatus());
  }

  function handleChannelSwitch() {
    if (channelBusy) return;
    const target = isBeta ? "stable" : "beta";
    Alert.alert(
      t(target === "beta" ? "settings.beta.confirmToBeta.title" : "settings.beta.confirmToStable.title"),
      t(target === "beta" ? "settings.beta.confirmToBeta.body" : "settings.beta.confirmToStable.body"),
      [
        { text: t("settings.alert.clearHistory.cancel"), style: "cancel" },
        {
          text: t(target === "beta" ? "settings.beta.switchToBeta" : "settings.beta.switchToStable"),
          onPress: () => {
            setChannelBusy(true);
            void switchToReleaseChannel(target, {
              onBeforeReload: () => updateConfig({ releaseChannel: target }),
            })
              .then(async (result) => {
                if (!result.ok) {
                  if (result.mode === "ota_no_update") {
                    if (result.targetChannel === "stable") {
                      Alert.alert(t("settings.beta.noStableUpdateTitle"), t("settings.beta.noStableUpdateBody"));
                      return;
                    }
                    Alert.alert(
                      t("settings.beta.noUpdateTitle"),
                      t("settings.beta.noUpdateBody"),
                      nativeBetaUrl
                        ? [
                            { text: t("common.close"), style: "cancel" },
                            { text: t("settings.beta.openNativeBeta"), onPress: () => { void Linking.openURL(nativeBetaUrl).catch(() => {}); } },
                          ]
                        : undefined,
                    );
                    return;
                  }
                  Alert.alert(t("settings.beta.errorTitle"), t("settings.beta.errorBody"));
                  return;
                }
                if (result.mode === "local_preference") {
                  await updateConfig({ releaseChannel: target });
                  Alert.alert(
                    t(target === "beta" ? "settings.beta.localBetaTitle" : "settings.beta.localStableTitle"),
                    t(target === "beta" ? "settings.beta.localBetaBody" : "settings.beta.localStableBody"),
                  );
                }
              })
              .finally(() => {
                setChannelBusy(false);
              });
          },
        },
      ],
    );
  }

  useEffect(() => {
    let mounted = true;
    void initializeCrashReporting()
      .finally(() => {
        if (mounted) {
          setDiagnosticsEnabled(getCrashReportingDiagnostics().optedIn);
          setDiagnosticsBusy(false);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  async function handleDiagnosticsChange(value: string) {
    if (diagnosticsBusy || diagnosticsChanging.current) return;
    diagnosticsChanging.current = true;
    setDiagnosticsBusy(true);
    try {
      await setCrashReportingEnabled(value === "on");
    } catch {
      Alert.alert(t("settings.diagnostics.errorTitle"), t("settings.diagnostics.errorBody"));
    } finally {
      setDiagnosticsEnabled(getCrashReportingDiagnostics().optedIn);
      diagnosticsChanging.current = false;
      setDiagnosticsBusy(false);
    }
  }

  function handleClearHistory() {
    const confirmClear = () => {
      void clearScanHistory().then(() => {
        setHistoryCleared(true);
        if (historyClearedTimerRef.current) clearTimeout(historyClearedTimerRef.current);
        historyClearedTimerRef.current = setTimeout(() => setHistoryCleared(false), 3000);
      });
    };
    if (Platform.OS === "web" && typeof window !== "undefined") {
      if (window.confirm(`${t("settings.alert.clearHistory.title")}\n\n${t("settings.alert.clearHistory.body")}`)) {
        confirmClear();
      }
      return;
    }
    Alert.alert(
      t("settings.alert.clearHistory.title"),
      t("settings.alert.clearHistory.body"),
      [
        { text: t("settings.alert.clearHistory.cancel"), style: "cancel" },
        { text: t("settings.alert.clearHistory.confirm"), style: "destructive", onPress: confirmClear },
      ],
    );
  }

  async function handleSentrySmokeTest() {
    const testId = new Date().toISOString();
    const diagnostics = getCrashReportingDiagnostics();
    const eventId = captureException(new Error(`KlikNiet in-app Sentry smoke test ${testId}`), {
      source: "settings-screen",
      testId,
      sentryProjectId: diagnostics.projectId,
    });
    if (!eventId) {
      Alert.alert(
        t("settings.alert.sentry.inactive"),
        t("settings.alert.sentry.inactiveBody", { projectId: diagnostics.projectId, environment: diagnostics.environment }),
      );
      return;
    }
    const flushed = await flushCrashReporting();
    Alert.alert(
      t("settings.alert.sentry.sent"),
      t("settings.alert.sentry.sentBody", {
        eventId,
        testId,
        flushStatus: flushed ? t("settings.alert.sentry.flushOk") : t("settings.alert.sentry.flushNotConfirmed"),
      }),
    );
  }

  const autoLabel = `${t("settings.language.auto")} (${t(`settings.language.${detectedLocale}` as Parameters<typeof t>[0])})`;
  const languageOptions = LANGUAGE_OPTIONS.map((opt) => ({
    value: opt.value,
    label: opt.value === "auto" ? autoLabel : t(opt.labelKey),
  }));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TopBar onProfile={() => router.navigate("/profiel")} />

        <EditorialHeading>{t("tab.settings")}</EditorialHeading>

        <Surface tone="default" variant="editorial" gap="sm">
          <Row gap="sm" align="center">
            <Box background={colors.surfaceQuiet} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
              <Icon name="language-outline" size="md" color={colors.jade} />
            </Box>
            <Stack flex={1} gap={1}>
              <Title>{t("settings.language.label")}</Title>
              <Body color={colors.textSoft}>{t("settings.language.subtitle")}</Body>
            </Stack>
          </Row>
          <SegmentedControl
            options={languageOptions}
            value={config.language}
            onChange={(v) => { void updateConfig({ language: v }); }}
            accessibilityLabel={t("settings.language.label")}
          />
        </Surface>

        <Surface tone="default" variant="editorial" gap="sm">
          <Row gap="sm" align="center">
            <Box background={colors.surfaceQuiet} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
              <Icon name="moon-outline" size="md" color={colors.jade} />
            </Box>
            <Stack flex={1} gap={1}>
              <Title>{t("settings.theme.label")}</Title>
              <Body color={colors.textSoft}>
                {config.theme === "system" ? t("settings.theme.subtitleSystem") : t("settings.theme.subtitleFixed")}
              </Body>
            </Stack>
          </Row>
          <SegmentedControl
            options={THEME_OPTIONS.map((opt) => ({ value: opt.value, label: t(opt.key as TranslationKey) }))}
            value={config.theme}
            onChange={(v) => { void updateConfig({ theme: v }); }}
            accessibilityLabel={t("settings.theme.label")}
          />
        </Surface>

        <Surface tone="default" variant="editorial" gap="sm">
          <Row gap="sm" align="center">
            <Box background={colors.surfaceQuiet} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
              <Icon name="phone-portrait-outline" size="md" color={colors.jade} />
            </Box>
            <Stack flex={1} gap={1}>
              <Title>{t("settings.haptics.label")}</Title>
              <Body color={colors.textSoft}>
                {config.haptics ? t("settings.haptics.subtitleOn") : t("settings.haptics.subtitleOff")}
              </Body>
            </Stack>
          </Row>
          <SegmentedControl
            options={[
              { value: "on", label: t("settings.haptics.on") },
              { value: "off", label: t("settings.haptics.off") },
            ]}
            value={config.haptics ? "on" : "off"}
            onChange={(value) => { void updateConfig({ haptics: value === "on" }); }}
            accessibilityLabel={t("settings.haptics.label")}
          />
        </Surface>

        <Surface tone="default" variant="editorial" gap="sm">
          <Title>{t("settings.diagnostics.title")}</Title>
          <Body color={colors.textSoft}>{t("settings.diagnostics.description")}</Body>
          <SegmentedControl
            options={[
              { value: "off", label: t("settings.haptics.off") },
              { value: "on", label: t("settings.haptics.on") },
            ]}
            value={diagnosticsEnabled ? "on" : "off"}
            disabled={diagnosticsBusy}
            onChange={(value) => { void handleDiagnosticsChange(value); }}
            accessibilityLabel={t("settings.diagnostics.title")}
          />
        </Surface>

        <Surface tone={isBeta ? "accent" : "default"} variant="editorial" gap="sm">
          <Row gap="sm" align="center">
            <Box background={colors.surfaceQuiet} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
              <Icon name="flask-outline" size="md" color={colors.jade} />
            </Box>
            <Stack flex={1} gap={1}>
              <Title>{t("settings.beta.title")}</Title>
              <Body color={colors.textSoft}>
                {t(isBeta ? "settings.beta.statusBeta" : "settings.beta.statusStable")}
              </Body>
            </Stack>
          </Row>
          <Body color={colors.textSoft}>{t("settings.beta.description")}</Body>
          {channelInfo.runtimeVersion || channelInfo.updateId ? (
            <Meta color={colors.textMuted}>
              {t("settings.beta.runtimeMeta", {
                runtime: channelInfo.runtimeVersion ?? "1.1.0",
                update: channelInfo.updateId ? channelInfo.updateId.slice(0, 8) : "embedded",
              })}
            </Meta>
          ) : null}
          <Button
            variant={isBeta ? "secondary" : "primary"}
            size="sm"
            icon={isBeta ? "arrow-undo-outline" : "flask-outline"}
            disabled={channelBusy}
            onPress={handleChannelSwitch}
          >
            {channelBusy
              ? t("settings.beta.switching")
              : t(isBeta ? "settings.beta.switchToStable" : "settings.beta.switchToBeta")}
          </Button>
          {nativeBetaUrl ? (
            <Button
              variant="ghost"
              size="sm"
              icon="open-outline"
              onPress={() => { void Linking.openURL(nativeBetaUrl).catch(() => {}); }}
            >
              {t("settings.beta.openNativeBeta")}
            </Button>
          ) : null}
        </Surface>

        {isBeta && config.featureFlags.enableNotificationScanner && Platform.OS !== "web" ? (
          <Surface tone="default" variant="editorial" gap="sm">
            <Row gap="sm" align="center">
              <Box background={colors.surfaceQuiet} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
                <Icon name="shield-checkmark-outline" size="md" color={colors.jade} />
              </Box>
              <Stack flex={1} gap={1}>
                <Title>{t("settings.proactive.title")}</Title>
                <Body color={colors.textSoft}>
                  {t(Platform.OS === "android" ? "settings.proactive.android.subtitle" : "settings.proactive.ios.subtitle")}
                </Body>
              </Stack>
            </Row>
            {Platform.OS === "android" ? (
              <Stack gap="xs">
                <Body color={colors.textSoft}>{t("settings.proactive.android.description")}</Body>
                <SegmentedControl
                  options={[
                    { value: "off", label: t("settings.haptics.off") },
                    { value: "on", label: t("settings.haptics.on") },
                  ]}
                  value={scannerStatus.optIn ? "on" : "off"}
                  disabled={!scannerStatus.supported}
                  onChange={(value) => { void handleNotificationScannerChange(value); }}
                  accessibilityLabel={t("settings.proactive.title")}
                />
                {scannerStatus.optIn && !scannerStatus.systemPermissionGranted ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon="notifications-outline"
                    onPress={() => { void openNotificationScannerSettings(); }}
                  >
                    {t("settings.proactive.android.grantPermission")}
                  </Button>
                ) : null}
              </Stack>
            ) : (
              <Stack gap="xs">
                <Body color={colors.textSoft}>{t("settings.proactive.ios.steps")}</Body>
                <Button
                  variant="secondary"
                  size="sm"
                  icon="settings-outline"
                  onPress={() => { void Linking.openSettings().catch(() => {}); }}
                >
                  {t("settings.proactive.ios.openSettings")}
                </Button>
              </Stack>
            )}
          </Surface>
        ) : null}

        {/* Grouped white hairline navigation sheet */}
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft },
          ]}
        >
          <SettingsRow
            icon="person-outline"
            title={t("profile.account")}
            subtitle={t("emergency.personalCard.title")}
            onPress={() => router.navigate("/profiel")}
          />
          <SettingsRow
            icon="time-outline"
            title={t("settings.row.history")}
            subtitle={t("settings.row.historySubtitle")}
            onPress={() => router.push("/history")}
            showDivider
          />
          <SettingsRow
            icon="notifications-outline"
            title={t("settings.row.notifications")}
            subtitle={t("settings.row.notificationsSubtitle")}
            onPress={() => router.push("/notifications" as Href)}
            showDivider
          />
          <SettingsRow
            icon="help-circle-outline"
            title={t("settings.row.faq")}
            subtitle={t("settings.row.faqSubtitle")}
            onPress={() => router.push("/faq")}
            showDivider
          />
          <SettingsRow
            icon="shield-outline"
            title={t("profile.privacy")}
            subtitle={t("profile.privacySubtitle")}
            onPress={() => router.push("/privacy")}
            showDivider
          />
          <SettingsRow
            icon="trash-outline"
            title={t("settings.row.clearHistory")}
            subtitle={historyCleared ? t("history.empty.title") : t("settings.row.clearHistorySubtitle")}
            onPress={handleClearHistory}
            chevron={false}
            showDivider
            destructive
          />
          {process.env.EXPO_PUBLIC_APP_ENV !== "production" ? (
            <SettingsRow
              icon="bug-outline"
              title={t("settings.row.sentryTest")}
              subtitle={t("settings.row.sentryTestSubtitle")}
              onPress={() => { void handleSentrySmokeTest(); }}
              chevron={false}
              showDivider
            />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    gap: spacing.sm + 2,
  },
  sheet: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  hairline: {
    height: 1,
    marginLeft: 62,
  },
  rowPress: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
    minHeight: 58,
  },
  rowTitle: {
    fontFamily: "PublicSans_600SemiBold",
    fontSize: 15,
    lineHeight: 20,
  },
  rowSub: {
    fontFamily: "Inter_400Regular",
    fontSize: 12.5,
    lineHeight: 17,
  },
});
