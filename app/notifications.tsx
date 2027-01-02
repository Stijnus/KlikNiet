import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, AppState, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";

import { Button } from "../src/components/Button";
import { Chip } from "../src/components/Chip";
import { EmptyState } from "../src/components/EmptyState";
import { FilterStrip } from "../src/components/FilterStrip";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon, type IconName } from "../src/components/Icon";
import { Screen } from "../src/components/Screen";
import { SegmentedControl } from "../src/components/SegmentedControl";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Surface } from "../src/components/ui/Surface";
import { Body, Label, Meta, Title } from "../src/components/ui/Typography";
import { countryCodes, getCountryProfile, type CountryCode } from "../src/domain/country";
import type { DirectoryOrganization } from "../src/domain/directory";
import {
  MAX_NOTIFICATION_KEYWORD_LENGTH,
  MAX_NOTIFICATION_KEYWORDS,
  MAX_NOTIFICATION_ORGANIZATIONS,
  NOTIFICATION_IMPORTANCE_LEVELS,
  NOTIFICATION_TOPICS,
  type NotificationImportance,
} from "../src/domain/notifications";
import type { AlertCategory } from "../src/domain/scan";
import { useT } from "../src/i18n/index";
import type { TranslationKey } from "../src/i18n/types";
import { getDirectoryOrganizations } from "../src/repositories/directory";
import {
  getNotificationPermissionStatus,
  openNotificationSettings,
  requestNotificationPermission,
  sendTestNotification,
} from "../src/services/push-notifications";
import {
  useNotificationPreferences,
  type NotificationPushState,
} from "../src/state/NotificationPreferencesContext";
import { useThemeColors } from "../src/theme/ThemeContext";
import { iconContainers, radii, spacing, typography } from "../src/theme/tokens";

const TOPIC_LABEL_KEYS: Record<AlertCategory, TranslationKey> = {
  phishing: "notifications.topic.phishing",
  data_breach: "notifications.topic.data_breach",
  banking: "notifications.topic.banking",
  delivery: "notifications.topic.delivery",
  outage: "notifications.topic.outage",
  other: "notifications.topic.other",
};

const IMPORTANCE_LABEL_KEYS: Record<NotificationImportance, TranslationKey> = {
  all: "notifications.importance.all",
  important: "notifications.importance.important",
  critical: "notifications.importance.critical",
};

const IMPORTANCE_HINT_KEYS: Record<NotificationImportance, TranslationKey> = {
  all: "notifications.importance.hint.all",
  important: "notifications.importance.hint.important",
  critical: "notifications.importance.hint.critical",
};

const ORGANIZATION_PREVIEW_LIMIT = 8;

type PushStatusInfo = {
  key: TranslationKey;
  icon: IconName;
  tone: "success" | "soft" | "muted";
};

function resolvePushStatus(enabled: boolean, pushState: NotificationPushState): PushStatusInfo {
  if (pushState.syncing) {
    return { key: "notifications.status.syncing", icon: "sync-outline", tone: "muted" };
  }
  if (!enabled) {
    return { key: "notifications.status.disabled", icon: "notifications-off-outline", tone: "muted" };
  }
  if (pushState.permission === "denied") {
    return { key: "notifications.status.denied", icon: "alert-circle-outline", tone: "soft" };
  }
  if (pushState.permission === "undetermined") {
    return { key: "notifications.status.undetermined", icon: "alert-circle-outline", tone: "soft" };
  }
  if (pushState.permission === "unavailable") {
    return pushState.supported
      ? { key: "notifications.status.unavailable", icon: "information-circle-outline", tone: "soft" }
      : { key: "notifications.status.webUnavailable", icon: "information-circle-outline", tone: "soft" };
  }
  if (pushState.pushRegistered) {
    return { key: "notifications.status.pushActive", icon: "checkmark-circle-outline", tone: "success" };
  }
  if (pushState.supported && pushState.remoteAvailable) {
    return { key: "notifications.status.notRegistered", icon: "alert-circle-outline", tone: "soft" };
  }
  if (pushState.supported) {
    return { key: "notifications.status.localOnly", icon: "checkmark-circle-outline", tone: "success" };
  }
  return { key: "notifications.status.unavailable", icon: "information-circle-outline", tone: "soft" };
}

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export default function NotificationsScreen() {
  const colors = useThemeColors();
  const t = useT();
  const { preferences, hydrated, updatePreferences, pushState, refreshPushState } =
    useNotificationPreferences();

  const [organizationQuery, setOrganizationQuery] = useState("");
  const [showAllOrganizations, setShowAllOrganizations] = useState(false);
  const [keywordInput, setKeywordInput] = useState("");
  const [keywordError, setKeywordError] = useState<TranslationKey | null>(null);
  const [masterBusy, setMasterBusy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const [testFeedback, setTestFeedback] = useState<"sent" | "denied" | "failed" | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refreshPushState();
    }, [refreshPushState]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshPushState();
    });
    return () => subscription.remove();
  }, [refreshPushState]);

  const organizationsByRegion = useMemo(
    () => preferences.regions.flatMap((region) => getDirectoryOrganizations(region)),
    [preferences.regions],
  );

  const selectedOrganizations = useMemo(() => {
    const byId = new Map(organizationsByRegion.map((org) => [org.id, org]));
    return preferences.organizationIds
      .map((id) => byId.get(id))
      .filter((org): org is DirectoryOrganization => Boolean(org));
  }, [organizationsByRegion, preferences.organizationIds]);

  const availableOrganizations = useMemo(() => {
    const selected = new Set(preferences.organizationIds);
    const tokens = normalizeSearch(organizationQuery).split(/\s+/).filter(Boolean);
    return organizationsByRegion.filter((org) => {
      if (selected.has(org.id)) return false;
      if (tokens.length === 0) return true;
      const haystack = normalizeSearch(
        [org.name, org.officialDomain, ...(org.aliases ?? []), ...org.alertKeywords].join(" "),
      );
      return tokens.every((token) => haystack.includes(token));
    });
  }, [organizationsByRegion, organizationQuery, preferences.organizationIds]);

  const hasOrganizationQuery = organizationQuery.trim().length > 0;
  const visibleOrganizations =
    hasOrganizationQuery || showAllOrganizations
      ? availableOrganizations
      : availableOrganizations.slice(0, ORGANIZATION_PREVIEW_LIMIT);
  const canExpandOrganizations =
    !hasOrganizationQuery && availableOrganizations.length > ORGANIZATION_PREVIEW_LIMIT;

  const pushStatus = resolvePushStatus(preferences.enabled, pushState);
  const pushStatusColor = {
    success: colors.success,
    soft: colors.textSoft,
    muted: colors.textMuted,
  }[pushStatus.tone];
  const keywordsFull = preferences.keywords.length >= MAX_NOTIFICATION_KEYWORDS;

  async function handleMasterChange(value: string) {
    if (masterBusy) return;
    const nextEnabled = value === "on";
    setMasterBusy(true);
    try {
      if (nextEnabled) {
        // Ask the OS first; the stored preference keeps intent so returning from settings resumes delivery.
        await requestNotificationPermission();
      }
      await refreshPushState();
      await updatePreferences({ enabled: nextEnabled });
    } finally {
      setMasterBusy(false);
    }
  }

  function toggleTopic(topic: AlertCategory) {
    const active = preferences.topics.includes(topic);
    if (active && preferences.topics.length <= 1) return;
    const next = active
      ? preferences.topics.filter((item) => item !== topic)
      : [...preferences.topics, topic];
    void updatePreferences({ topics: next });
  }

  function toggleRegion(region: CountryCode) {
    const active = preferences.regions.includes(region);
    if (active && preferences.regions.length <= 1) return;
    const nextRegions = active
      ? preferences.regions.filter((item) => item !== region)
      : [...preferences.regions, region];
    const allowedOrganizationIds = new Set(
      nextRegions.flatMap((code) => getDirectoryOrganizations(code).map((org) => org.id)),
    );
    const nextOrganizationIds = preferences.organizationIds.filter((id) =>
      allowedOrganizationIds.has(id),
    );
    void updatePreferences({ regions: nextRegions, organizationIds: nextOrganizationIds });
  }

  function toggleOrganization(organizationId: string) {
    const active = preferences.organizationIds.includes(organizationId);
    if (!active && preferences.organizationIds.length >= MAX_NOTIFICATION_ORGANIZATIONS) return;
    const next = active
      ? preferences.organizationIds.filter((id) => id !== organizationId)
      : [...preferences.organizationIds, organizationId];
    void updatePreferences({ organizationIds: next });
  }

  function handleAddKeyword() {
    const normalized = keywordInput.replace(/\s+/g, " ").trim().slice(0, MAX_NOTIFICATION_KEYWORD_LENGTH);
    if (!normalized) return;
    if (keywordsFull) {
      setKeywordError("notifications.keywords.limitReached");
      return;
    }
    const duplicate = preferences.keywords.some(
      (keyword) => keyword.toLocaleLowerCase() === normalized.toLocaleLowerCase(),
    );
    if (duplicate) {
      setKeywordError("notifications.keywords.duplicate");
      return;
    }
    setKeywordError(null);
    setKeywordInput("");
    void updatePreferences({ keywords: [...preferences.keywords, normalized] });
  }

  function removeKeyword(keyword: string) {
    setKeywordError(null);
    void updatePreferences({
      keywords: preferences.keywords.filter((item) => item !== keyword),
    });
  }

  async function handleTestNotification() {
    if (testBusy) return;
    setTestBusy(true);
    setTestFeedback(null);
    try {
      const sent = await sendTestNotification(
        t("notifications.test.title"),
        t("notifications.test.body"),
      );
      await refreshPushState();
      if (sent) {
        setTestFeedback("sent");
        Alert.alert(t("notifications.test.sentTitle"), t("notifications.test.sentBody"));
        return;
      }
      const permission = await getNotificationPermissionStatus();
      if (permission !== "granted") {
        setTestFeedback("denied");
        Alert.alert(t("notifications.test.deniedTitle"), t("notifications.test.deniedBody"));
      } else {
        setTestFeedback("failed");
        Alert.alert(t("notifications.test.failedTitle"), t("notifications.test.failedBody"));
      }
    } finally {
      setTestBusy(false);
    }
  }

  if (!hydrated) {
    return (
      <Screen
        topSlot={<FlowHeader />}
        eyebrow={t("notifications.eyebrow")}
        title={t("notifications.title")}
        description={t("notifications.description")}
      >
        <EmptyState
          icon="sync-outline"
          title={t("notifications.loading.title")}
          body={t("notifications.loading.body")}
          tone="default"
        />
      </Screen>
    );
  }

  const testFeedbackKey: TranslationKey | null = testFeedback
    ? testFeedback === "sent"
      ? "notifications.test.resultSent"
      : testFeedback === "denied"
        ? "notifications.test.resultDenied"
        : "notifications.test.resultFailed"
    : null;

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow={t("notifications.eyebrow")}
      title={t("notifications.title")}
      description={t("notifications.description")}
    >
      <Stack gap="sm">
        <Surface tone="default" variant="editorial" gap="sm">
          <Row gap="sm" align="center">
            <Box
              background={colors.surfaceQuiet}
              radius="pill"
              width={iconContainers.md}
              height={iconContainers.md}
              align="center"
              justify="center"
            >
              <Icon name="notifications-outline" size="md" color={colors.jade} />
            </Box>
            <Stack flex={1} gap={1}>
              <Title>{t("notifications.master.title")}</Title>
              <Body color={colors.textSoft}>{t("notifications.master.description")}</Body>
            </Stack>
          </Row>
          <SegmentedControl
            options={[
              { value: "off", label: t("notifications.toggle.off") },
              { value: "on", label: t("notifications.toggle.on") },
            ]}
            value={preferences.enabled ? "on" : "off"}
            disabled={masterBusy}
            onChange={(value) => {
              void handleMasterChange(value);
            }}
            accessibilityLabel={t("notifications.master.toggleA11y")}
          />
          <Row gap="xs" align="flex-start">
            <Icon name={pushStatus.icon} size="sm" color={pushStatusColor} />
            <Meta
              color={colors.textSoft}
              style={styles.statusText}
              accessibilityLiveRegion="polite"
            >
              {t(pushStatus.key)}
            </Meta>
          </Row>
          {preferences.enabled && pushState.supported && pushState.permission !== "granted" ? (
            <Button
              variant="secondary"
              size="sm"
              icon="settings-outline"
              onPress={() => {
                void openNotificationSettings();
              }}
            >
              {t("notifications.action.openSettings")}
            </Button>
          ) : null}
        </Surface>

        <Surface tone="default" variant="editorial" gap="sm">
          <Stack gap="xxs">
            <Title>{t("notifications.importance.title")}</Title>
            <Body color={colors.textSoft}>
              {t(IMPORTANCE_HINT_KEYS[preferences.importance])}
            </Body>
          </Stack>
          <SegmentedControl
            options={NOTIFICATION_IMPORTANCE_LEVELS.map((level) => ({
              value: level,
              label: t(IMPORTANCE_LABEL_KEYS[level]),
            }))}
            value={preferences.importance}
            onChange={(value) => {
              void updatePreferences({ importance: value });
            }}
            accessibilityLabel={t("notifications.importance.a11y")}
          />
        </Surface>

        <Surface tone="default" variant="editorial" gap="sm">
          <Stack gap="xxs">
            <Title>{t("notifications.topics.title")}</Title>
            <Body color={colors.textSoft}>{t("notifications.topics.helper")}</Body>
          </Stack>
          <FilterStrip>
            {NOTIFICATION_TOPICS.map((topic) => {
              const active = preferences.topics.includes(topic);
              return (
                <Chip
                  key={topic}
                  size="sm"
                  label={t(TOPIC_LABEL_KEYS[topic])}
                  variant={active ? "active" : "default"}
                  onPress={() => toggleTopic(topic)}
                  accessibilityState={{
                    selected: active,
                    disabled: active && preferences.topics.length <= 1,
                  }}
                />
              );
            })}
          </FilterStrip>
        </Surface>

        <Surface tone="default" variant="editorial" gap="sm">
          <Stack gap="xxs">
            <Title>{t("notifications.regions.title")}</Title>
            <Body color={colors.textSoft}>{t("notifications.regions.helper")}</Body>
          </Stack>
          <FilterStrip>
            {countryCodes.map((country) => {
              const active = preferences.regions.includes(country);
              const profile = getCountryProfile(country);
              return (
                <Chip
                  key={country}
                  size="sm"
                  label={t(profile.labelKey)}
                  variant={active ? "active" : "default"}
                  onPress={() => toggleRegion(country)}
                  accessibilityState={{
                    selected: active,
                    disabled: active && preferences.regions.length <= 1,
                  }}
                />
              );
            })}
          </FilterStrip>
        </Surface>

        <Surface tone="default" variant="editorial" gap="sm">
          <Stack gap="xxs">
            <Title>{t("notifications.organizations.title")}</Title>
            <Body color={colors.textSoft}>{t("notifications.organizations.helper")}</Body>
          </Stack>
          {selectedOrganizations.length > 0 ? (
            <Stack gap="xs">
              <Label color={colors.textMuted}>
                {t("notifications.organizations.selected", {
                  count: selectedOrganizations.length,
                })}
              </Label>
              <Row wrap="wrap" gap="xs" align="flex-start">
                {selectedOrganizations.map((org) => (
                  <Chip
                    key={org.id}
                    size="sm"
                    label={org.name}
                    icon="close"
                    variant="active"
                    onPress={() => toggleOrganization(org.id)}
                    accessibilityLabel={t("notifications.organizations.remove", {
                      name: org.name,
                    })}
                    accessibilityState={{ selected: true }}
                  />
                ))}
              </Row>
            </Stack>
          ) : null}
          <View style={[styles.searchBox, { backgroundColor: colors.surfaceQuiet }]}>
            <Icon name="search-outline" size="sm" color={colors.textMuted} />
            <TextInput
              value={organizationQuery}
              onChangeText={setOrganizationQuery}
              placeholder={t("notifications.organizations.searchPlaceholder")}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t("notifications.organizations.searchA11y")}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              style={[styles.searchInput, { color: colors.text }]}
            />
            {organizationQuery.length > 0 ? (
              <Pressable
                onPress={() => setOrganizationQuery("")}
                accessibilityRole="button"
                accessibilityLabel={t("notifications.organizations.clearSearch")}
                hitSlop={spacing.xs}
              >
                <Icon name="close-circle" size="sm" color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          {availableOrganizations.length === 0 ? (
            <Meta color={colors.textMuted}>
              {t("notifications.organizations.noResults")}
            </Meta>
          ) : (
            <Stack gap="xs">
              <Label color={colors.textMuted}>
                {t("notifications.organizations.results", {
                  count: availableOrganizations.length,
                })}
              </Label>
              <Row wrap="wrap" gap="xs" align="flex-start">
                {visibleOrganizations.map((org) => (
                  <Chip
                    key={org.id}
                    size="sm"
                    label={org.name}
                    variant="default"
                    onPress={() => toggleOrganization(org.id)}
                    accessibilityState={{ selected: false }}
                  />
                ))}
              </Row>
              {canExpandOrganizations ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onPress={() => setShowAllOrganizations((previous) => !previous)}
                >
                  {showAllOrganizations
                    ? t("notifications.organizations.showLess")
                    : t("notifications.organizations.showAll", {
                        count: availableOrganizations.length,
                      })}
                </Button>
              ) : null}
            </Stack>
          )}
        </Surface>

        <Surface tone="default" variant="editorial" gap="sm">
          <Stack gap="xxs">
            <Title>{t("notifications.keywords.title")}</Title>
            <Body color={colors.textSoft}>{t("notifications.keywords.helper")}</Body>
          </Stack>
          {preferences.keywords.length > 0 ? (
            <Row wrap="wrap" gap="xs" align="flex-start">
              {preferences.keywords.map((keyword) => (
                <Chip
                  key={keyword}
                  size="sm"
                  label={keyword}
                  icon="close"
                  variant="active"
                  onPress={() => removeKeyword(keyword)}
                  accessibilityLabel={t("notifications.keywords.remove", { keyword })}
                  accessibilityState={{ selected: true }}
                />
              ))}
            </Row>
          ) : null}
          {keywordsFull ? (
            <Meta color={colors.textSoft}>{t("notifications.keywords.limitReached")}</Meta>
          ) : (
            <View style={styles.keywordComposer}>
              <View style={[styles.searchBox, { backgroundColor: colors.surfaceQuiet }]}>
                <TextInput
                  value={keywordInput}
                  onChangeText={(value) => {
                    setKeywordInput(value);
                    if (keywordError) setKeywordError(null);
                  }}
                  onSubmitEditing={handleAddKeyword}
                  placeholder={t("notifications.keywords.placeholder")}
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel={t("notifications.keywords.inputA11y")}
                  maxLength={MAX_NOTIFICATION_KEYWORD_LENGTH}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  style={[styles.searchInput, { color: colors.text }]}
                />
              </View>
              <Row justify="space-between" gap="xs" align="center">
                <Meta color={colors.textMuted}>
                  {t("notifications.keywords.counter", {
                    count: keywordInput.length,
                    max: MAX_NOTIFICATION_KEYWORD_LENGTH,
                  })}
                </Meta>
                <Button
                  variant="secondary"
                  size="sm"
                  icon="add"
                  disabled={keywordInput.trim().length === 0}
                  onPress={handleAddKeyword}
                >
                  {t("notifications.keywords.add")}
                </Button>
              </Row>
            </View>
          )}
          {keywordError ? (
            <Meta color={colors.danger} accessibilityLiveRegion="polite">
              {t(keywordError)}
            </Meta>
          ) : null}
        </Surface>

        <Surface tone="default" variant="editorial" gap="sm">
          <Stack gap="xxs">
            <Title>{t("notifications.test.sectionTitle")}</Title>
            <Body color={colors.textSoft}>{t("notifications.test.sectionBody")}</Body>
          </Stack>
          {!pushState.supported ? (
            <Meta color={colors.textSoft}>{t("notifications.test.unsupported")}</Meta>
          ) : !preferences.enabled ? (
            <Meta color={colors.textSoft}>{t("notifications.test.disabledOff")}</Meta>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            icon="notifications-outline"
            disabled={testBusy || !pushState.supported || !preferences.enabled}
            onPress={() => {
              void handleTestNotification();
            }}
          >
            {testBusy ? t("notifications.test.sending") : t("notifications.test.button")}
          </Button>
          {testFeedbackKey ? (
            <Meta
              color={testFeedback === "sent" ? colors.success : colors.textSoft}
              accessibilityLiveRegion="polite"
            >
              {t(testFeedbackKey)}
            </Meta>
          ) : null}
        </Surface>
      </Stack>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusText: {
    flex: 1,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.lg,
  },
  searchInput: {
    ...typography.body,
    flex: 1,
    paddingVertical: spacing.xxs,
  },
  keywordComposer: {
    gap: spacing.xs,
  },
});
