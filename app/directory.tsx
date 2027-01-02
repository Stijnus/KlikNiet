import { useMemo, useState } from "react";
import * as Linking from "expo-linking";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { AlertCard } from "../src/components/AlertCard";
import { Button } from "../src/components/Button";
import { Chip } from "../src/components/Chip";
import { EmptyState } from "../src/components/EmptyState";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FilterStrip } from "../src/components/FilterStrip";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { Screen } from "../src/components/Screen";
import { Row, Stack } from "../src/components/ui/Layout";
import { Surface } from "../src/components/ui/Surface";
import { Body, Label, Title } from "../src/components/ui/Typography";
import { getCountryProfile } from "../src/domain/country";
import {
  DIRECTORY_CATEGORIES,
  type DirectoryCategory,
  type DirectoryOrganization,
} from "../src/domain/directory";
import type { AlertItem } from "../src/domain/scan";
import { useT } from "../src/i18n/index";
import type { TranslationKey } from "../src/i18n/types";
import {
  getDirectoryOrganizations,
  matchAlertsForOrganization,
  searchDirectoryOrganizations,
} from "../src/repositories/directory";
import { useConfig } from "../src/state/ConfigContext";
import { useAlertsFeed } from "../src/state/useAlertsFeed";
import { useThemeColors } from "../src/theme/ThemeContext";
import { opacity, radii, spacing } from "../src/theme/tokens";
import { toTelHref } from "../src/utils/phone-tel";

type CategoryFilter = "all" | DirectoryCategory;

const CATEGORY_LABEL_KEYS: Record<CategoryFilter, TranslationKey> = {
  all: "directory.filter.all",
  bank: "directory.filter.bank",
  government: "directory.filter.government",
  city: "directory.filter.city",
  delivery: "directory.filter.delivery",
  telecom: "directory.filter.telecom",
  energy: "directory.filter.energy",
  health: "directory.filter.health",
  other: "directory.filter.other",
};

function OrganizationCard({
  org,
  matchedAlerts,
  expanded,
  onToggle,
}: {
  org: DirectoryOrganization;
  matchedAlerts: AlertItem[];
  expanded: boolean;
  onToggle: () => void;
}) {
  const colors = useThemeColors();
  const t = useT();
  const telHref = org.phone ? toTelHref(org.phone) : null;

  return (
    <Surface tone="default" variant="panel" gap="sm">
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`${org.name}, ${org.officialDomain}`}
        accessibilityState={{ expanded }}
        style={({ pressed }) => [pressed && { opacity: opacity.pressed }]}
      >
        <Row justify="space-between" align="flex-start" gap="sm">
          <Stack gap="xxs" style={{ flex: 1 }}>
            <Row gap="xs" align="center" style={{ flexWrap: "wrap" }}>
              <Title>{org.name}</Title>
              {matchedAlerts.length > 0 ? (
                <View style={[styles.alertBadge, { backgroundColor: colors.dangerSoft }]}>
                  <Icon name="warning-outline" size="xs" color={colors.danger} />
                  <Text style={[styles.alertBadgeText, { color: colors.danger }]}>
                    {matchedAlerts.length === 1
                      ? t("directory.badge.recentAlert")
                      : t("directory.badge.recentAlerts", { count: matchedAlerts.length })}
                  </Text>
                </View>
              ) : null}
            </Row>
            <Row gap="xs" align="center" style={{ flexWrap: "wrap" }}>
              <Icon name="globe-outline" size="xs" color={colors.primary} />
              <Body color={colors.primary}>{org.officialDomain}</Body>
              {org.phone ? (
                <>
                  <Body color={colors.textMuted}>·</Body>
                  <Body color={colors.textSoft}>{org.phone}</Body>
                </>
              ) : null}
            </Row>
          </Stack>
          <Icon
            name={expanded ? "chevron-up" : "chevron-down"}
            size="md"
            color={colors.textMuted}
          />
        </Row>
      </Pressable>

      {expanded ? (
        <Stack gap="sm">
          {org.phoneLabel && org.phone ? (
            <Label color={colors.textMuted}>{org.phoneLabel}</Label>
          ) : null}
          <View style={styles.actionsWrap}>
            {telHref && org.phone ? (
              <Button
                variant="primary"
                size="sm"
                icon="call-outline"
                onPress={() => {
                  void Linking.openURL(telHref).catch(() => {});
                }}
              >
                {t("directory.action.call", { phone: org.phone })}
              </Button>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              icon="open-outline"
              onPress={() => {
                void Linking.openURL(org.officialUrl).catch(() => {});
              }}
            >
              {t("directory.action.openWebsite")}
            </Button>
            {org.phishingUrl ? (
              <Button
                variant="secondary"
                size="sm"
                icon="shield-checkmark-outline"
                onPress={() => {
                  void Linking.openURL(org.phishingUrl!).catch(() => {});
                }}
              >
                {t("directory.action.phishingInfo")}
              </Button>
            ) : null}
          </View>

          {matchedAlerts.length > 0 ? (
            <Stack gap="xs">
              <Label color={colors.danger}>{t("directory.recentIncidents")}</Label>
              {matchedAlerts.map((alert) => (
                <AlertCard key={alert.id} alert={alert} variant="brief" />
              ))}
            </Stack>
          ) : null}
        </Stack>
      ) : null}
    </Surface>
  );
}

function DirectoryScreenInner() {
  const config = useConfig();
  const colors = useThemeColors();
  const t = useT();
  const countryProfile = getCountryProfile(config.country);
  const { alerts } = useAlertsFeed();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const liveAlerts = useMemo(() => alerts.filter((item) => !item.evergreen), [alerts]);

  const availableCategories = useMemo(() => {
    const allOrgs = getDirectoryOrganizations(config.country);
    const present = new Set(allOrgs.map((org) => org.category));
    const list: CategoryFilter[] = ["all"];
    for (const cat of DIRECTORY_CATEGORIES) {
      if (present.has(cat)) list.push(cat);
    }
    return list;
  }, [config.country]);

  const organizations = useMemo(
    () => searchDirectoryOrganizations(config.country, query, category),
    [config.country, query, category],
  );

  const alertsByOrgId = useMemo(() => {
    const map = new Map<string, AlertItem[]>();
    for (const org of organizations) {
      const matched = matchAlertsForOrganization(org, liveAlerts);
      if (matched.length > 0) map.set(org.id, matched);
    }
    return map;
  }, [organizations, liveAlerts]);

  const sortedOrganizations = useMemo(() => {
    return [...organizations].sort((a, b) => {
      const aAlerts = alertsByOrgId.get(a.id)?.length ?? 0;
      const bAlerts = alertsByOrgId.get(b.id)?.length ?? 0;
      if (aAlerts !== bAlerts) return bAlerts - aAlerts;
      return a.name.localeCompare(b.name);
    });
  }, [organizations, alertsByOrgId]);

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow={t("directory.eyebrow")}
      title={t("directory.title")}
      description={t("directory.description", { country: t(countryProfile.labelKey) })}
    >
      <View style={[styles.searchBox, { backgroundColor: colors.surfaceRaised }]}>
        <Icon name="search-outline" size="md" color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t("directory.searchPlaceholder")}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={t("directory.searchA11y")}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.searchInput, { color: colors.text }]}
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => setQuery("")}
            accessibilityRole="button"
            accessibilityLabel={t("directory.clearSearch")}
            hitSlop={8}
          >
            <Icon name="close-circle" size="md" color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <FilterStrip>
        {availableCategories.map((cat) => (
          <Chip
            key={cat}
            size="sm"
            label={t(CATEGORY_LABEL_KEYS[cat])}
            variant={category === cat ? "active" : "default"}
            onPress={() => setCategory(cat)}
          />
        ))}
      </FilterStrip>

      <Label color={colors.textMuted}>
        {t("directory.count", { count: sortedOrganizations.length })}
      </Label>

      {sortedOrganizations.length === 0 ? (
        <EmptyState
          icon="search-outline"
          title={t("directory.empty.title")}
          body={t("directory.empty.body")}
          tone="default"
          action={
            <Button
              variant="secondary"
              size="sm"
              onPress={() => {
                setQuery("");
                setCategory("all");
              }}
            >
              {t("directory.empty.reset")}
            </Button>
          }
        />
      ) : (
        <Stack gap="sm">
          {sortedOrganizations.map((org) => (
            <OrganizationCard
              key={org.id}
              org={org}
              matchedAlerts={alertsByOrgId.get(org.id) ?? []}
              expanded={expandedId === org.id}
              onToggle={() => setExpandedId((prev) => (prev === org.id ? null : org.id))}
            />
          ))}
        </Stack>
      )}

      <Surface tone="quiet" variant="inset" gap="xs">
        <Body color={colors.textSoft}>{t("directory.disclaimer")}</Body>
      </Surface>
    </Screen>
  );
}

export default function DirectoryScreen() {
  return (
    <ErrorBoundary>
      <DirectoryScreenInner />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.lg,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    paddingVertical: 4,
  },
  alertBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  alertBadgeText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  actionsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
});
