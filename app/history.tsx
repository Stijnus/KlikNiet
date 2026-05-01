import { useEffect, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { RiskBadge } from "../src/components/RiskBadge";
import { getScanHistory } from "../src/repositories/scan-history";
import { colors, layout, radii, spacing } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Headline, Label, Meta, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import type { ScanResult } from "../src/domain/scan";

const KIND_ICONS: Record<ScanResult["kind"], string> = {
  link: "link-outline",
  phone: "keypad-outline",
  screenshot: "camera-outline",
  message: "chatbubble-outline",
  qr: "qr-code-outline",
  "email-header": "mail-outline",
};

const KIND_LABELS: Record<ScanResult["kind"], string> = {
  link: "Link",
  phone: "Nummer",
  screenshot: "Screenshot",
  message: "Bericht",
  qr: "QR-code",
  "email-header": "E-mailheaders",
};

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("nl-BE", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
}

function HistoryScreen() {
  const [history, setHistory] = useState<ScanResult[]>([]);
  const [loaded, setLoaded] = useState(false);
  const themeColors = useThemeColors();

  useEffect(() => {
    getScanHistory().then((results) => {
      setHistory(results);
      setLoaded(true);
    });
  }, []);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: themeColors.background }]} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <FlowHeader />
      </View>
      <FlatList
        data={history}
        keyExtractor={(item, index) => `${item.createdAt}-${index}`}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <Stack gap="xs" style={styles.titleBlock}>
            <Headline>Mijn controles</Headline>
            <Body color={colors.textSecondary}>
              {loaded && history.length === 0
                ? "Je hebt nog geen scans uitgevoerd."
                : `${history.length} scan${history.length !== 1 ? "s" : ""} opgeslagen`}
            </Body>
          </Stack>
        }
        ListEmptyComponent={
          loaded ? (
            <Surface tone="muted" variant="panel" gap="md" style={styles.emptyState}>
              <Stack align="center" gap="sm">
                <Box background={colors.surfaceContainerHigh} radius={32} width={64} height={64} align="center" justify="center">
                  <Ionicons name="search-outline" size={28} color={colors.textSoft} />
                </Box>
                <Title align="center">Nog geen scans</Title>
                <Body color={colors.textSecondary} align="center">
                  Voer een eerste controle uit via het startscherm om je geschiedenis op te bouwen.
                </Body>
              </Stack>
            </Surface>
          ) : null
        }
        renderItem={({ item }) => (
          <Surface tone="default" variant="panel" gap="sm" style={styles.card}>
            <Row gap="sm" justify="space-between" align="flex-start" style={styles.cardHeader}>
              <Row gap="sm" align="center" style={styles.historyMeta}>
                <Box background={colors.surfaceContainerHigh} radius={12} width={32} height={32} align="center" justify="center">
                  <Ionicons
                    name={KIND_ICONS[item.kind] as any}
                    size={16}
                    color={colors.primary}
                  />
                </Box>
                <Stack gap={2}>
                  <Label color={colors.textSoft}>{KIND_LABELS[item.kind]}</Label>
                  <Meta color={colors.textMuted}>{formatDate(item.createdAt)}</Meta>
                </Stack>
              </Row>
              <View style={styles.badgeWrap}>
                <RiskBadge risk={item.risk} />
              </View>
            </Row>
            <Body>{item.headline}</Body>
          </Surface>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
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
  emptyState: {
    marginTop: spacing.xl,
  },
  card: {
    // Surface handles background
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
