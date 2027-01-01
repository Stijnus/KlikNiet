import { useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";

import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { EditorialHeading } from "../src/components/EditorialHeading";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { RiskBadge } from "../src/components/RiskBadge";
import { EmptyState } from "../src/components/EmptyState";
import { Button } from "../src/components/Button";
import { getScanHistory } from "../src/repositories/scan-history";
import { useAppState } from "../src/state/app-state";
import { useThemeColors } from "../src/theme/ThemeContext";
import { layout, spacing, iconContainers, opacity } from "../src/theme/tokens";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Label, Meta } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatTimeAgo } from "../src/utils/time";
import { getLocalizedScanHeadline } from "../src/services/scan-localization";
import type { ScanResult } from "../src/domain/scan";
import { useT } from "../src/i18n/index";
import type { TranslationKey } from "../src/i18n/types";

const KIND_ICONS: Record<ScanResult["kind"], string> = {
  link: "link-outline",
  phone: "keypad-outline",
  screenshot: "camera-outline",
  message: "chatbubble-outline",
  qr: "qr-code-outline",
  "email-header": "mail-outline",
};

const KIND_LABELS: Record<ScanResult["kind"], TranslationKey> = {
  link: "history.kind.link",
  phone: "history.kind.phone",
  screenshot: "history.kind.screenshot",
  message: "history.kind.message",
  qr: "history.kind.qr",
  "email-header": "history.kind.emailHeader",
};

type DateGroup = { label: string; items: ScanResult[] };

function HistoryScreen() {
  const [history, setHistory] = useState<ScanResult[]>([]);
  const [loaded, setLoaded] = useState(false);
  const themeColors = useThemeColors();
  const { loadHistoryResult } = useAppState();
  const t = useT();

  function groupByDate(items: ScanResult[]): DateGroup[] {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today.getTime() - 86400000);
    const weekAgo = new Date(today.getTime() - 7 * 86400000);

    const groups: Record<string, ScanResult[]> = {
      [t("history.group.today")]: [],
      [t("history.group.yesterday")]: [],
      [t("history.group.thisWeek")]: [],
      [t("history.group.earlier")]: [],
    };

    const todayKey = t("history.group.today");
    const yesterdayKey = t("history.group.yesterday");
    const thisWeekKey = t("history.group.thisWeek");
    const earlierKey = t("history.group.earlier");

    const sorted = [...items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    for (const item of sorted) {
      const d = new Date(item.createdAt);
      if (d >= today) {
        groups[todayKey].push(item);
      } else if (d >= yesterday) {
        groups[yesterdayKey].push(item);
      } else if (d >= weekAgo) {
        groups[thisWeekKey].push(item);
      } else {
        groups[earlierKey].push(item);
      }
    }

    return Object.entries(groups)
      .filter(([, items]) => items.length > 0)
      .map(([label, items]) => ({ label, items }));
  }

  useEffect(() => {
    getScanHistory().then((results) => {
      setHistory(results);
      setLoaded(true);
    });
  }, []);

  const groups = groupByDate(history);
  type HistoryRow =
    | { type: "header"; label: string; key: string }
    | { type: "item"; item: ScanResult; key: string };
  const flatData: HistoryRow[] = groups.flatMap((group) => [
    { type: "header" as const, label: group.label, key: `header-${group.label}` },
    ...group.items.map((item, idx) => ({
      type: "item" as const,
      item,
      key: `item-${group.label}-${item.kind}-${item.createdAt}-${idx}`,
    })),
  ]);

  const handleItemPress = (item: ScanResult) => {
    loadHistoryResult(item);
    router.push("/result");
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: themeColors.background }]} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <FlowHeader />
      </View>
      <FlatList
        data={flatData}
        keyExtractor={(d) => d.key}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <Stack gap="xs" style={styles.titleBlock}>
            <EditorialHeading>{t("history.headline")}</EditorialHeading>
            <Body color={themeColors.textSoft}>
              {loaded && history.length === 0
                ? t("history.empty.body")
                : t("history.scansCount", { count: history.length, plural: history.length !== 1 ? "s" : "" })}
            </Body>
          </Stack>
        }
        ListEmptyComponent={
          loaded ? (
            <EmptyState
              icon="search-outline"
              title={t("history.empty.title")}
              body={t("history.empty.bodyLong")}
              tone="default"
              action={
                <Button variant="secondary" size="sm" onPress={() => router.replace("/")}>
                  {t("history.goHome")}
                </Button>
              }
            />
          ) : null
        }
        renderItem={({ item: row }) => {
          if (row.type === "header") {
            return (
              <Label color={themeColors.textSoft} style={styles.groupHeader}>
                {row.label}
              </Label>
            );
          }

          const item = row.item;
          const localizedHeadline = getLocalizedScanHeadline(item, t);

          return (
            <Pressable
              onPress={() => handleItemPress(item)}
              accessibilityRole="button"
              accessibilityLabel={`${t(KIND_LABELS[item.kind])}: ${localizedHeadline}`}
              style={({ pressed }) => pressed && { opacity: opacity.pressed }}
            >
              <Surface tone="default" variant="panel" gap="sm" style={styles.card}>
                <Row gap="sm" justify="space-between" align="flex-start" style={styles.cardHeader}>
                  <Row gap="sm" align="center" style={styles.historyMeta}>
                    <Box background={themeColors.surfaceQuiet} radius="pill" width={iconContainers.md} height={iconContainers.md} align="center" justify="center">
                      <Icon name={KIND_ICONS[item.kind] as any} size="md" color={themeColors.jade} />
                    </Box>
                    <Stack gap={2}>
                      <Label color={themeColors.textSoft}>{t(KIND_LABELS[item.kind])}</Label>
                      <Meta color={themeColors.textMuted}>{formatTimeAgo(item.createdAt)}</Meta>
                    </Stack>
                  </Row>
                  <View style={styles.badgeWrap}>
                    <RiskBadge risk={item.risk} />
                  </View>
                </Row>
                <Body>{localizedHeadline}</Body>
              </Surface>
            </Pressable>
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  titleBlock: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  groupHeader: {
    paddingTop: spacing.xs,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  card: {
  },
  cardHeader: {
    flexWrap: "wrap",
  },
  historyMeta: {
    flex: 1,
    minWidth: 180,
  },
  badgeWrap: {
    flexShrink: 0,
  },
  separator: {
    height: 0,
  },
});

export default function HistoryScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <HistoryScreen />
    </ErrorBoundary>
  );
}
