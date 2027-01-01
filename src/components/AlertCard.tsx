import * as Linking from "expo-linking";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useT } from "../i18n/index";
import { localizeOfflineAlert } from "../repositories/local/alerts";
import type { AlertItem } from "../domain/scan";
import { opacity, radii } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { getRiskShortLabel } from "../theme/risk-visuals";
import { formatTimeAgo } from "../utils/time";
import { Icon } from "./Icon";

type AlertCardProps = {
  alert: AlertItem;
  variant?: "lead" | "brief";
};

function safeHttpsUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function buildMetaLine(alert: AlertItem): string {
  const parts: string[] = [];
  if (alert.source) parts.push(alert.source);
  if (alert.tag && alert.tag.trim().toLowerCase() !== alert.source.trim().toLowerCase()) {
    parts.push(alert.tag);
  }
  if (!alert.evergreen && alert.createdAt) {
    parts.push(formatTimeAgo(alert.createdAt));
  }
  return parts.join(" · ");
}

export function AlertCard({ alert, variant = "brief" }: AlertCardProps) {
  const colors = useThemeColors();
  const t = useT();
  const displayAlert = localizeOfflineAlert(alert);
  const openUrl = safeHttpsUrl(displayAlert.sourceUrl);
  const isHighRisk = alert.risk === "high_risk";
  const isSuspicious = alert.risk === "suspicious";
  const isCaution = alert.risk === "caution";

  const pillBg = isHighRisk || isSuspicious
    ? colors.tertiaryFixed
    : isCaution
      ? colors.cautionSoft
      : colors.primaryContainer;
  const pillText = isHighRisk || isSuspicious
    ? colors.tertiary
    : isCaution
      ? colors.caution
      : colors.jade;

  const metaLine = buildMetaLine(displayAlert);
  const isLead = variant === "lead";

  const cardContent = (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surfaceRaised,
          borderColor: colors.borderSoft,
        },
      ]}
    >
      <View style={styles.topRow}>
        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
          {metaLine}
        </Text>
        <View style={[styles.statusPill, { backgroundColor: pillBg }]}>
          <Text style={[styles.statusText, { color: pillText }]}>
            {getRiskShortLabel(alert.risk)}
          </Text>
        </View>
      </View>

      <Text
        style={[
          styles.title,
          {
            color: colors.text,
            fontSize: isLead ? 17 : 15.5,
            lineHeight: isLead ? 22.5 : 21,
          },
        ]}
      >
        {displayAlert.title}
      </Text>

      <Text
        style={[styles.summary, { color: colors.textSoft }]}
        numberOfLines={isLead ? 3 : 2}
      >
        {displayAlert.summary}
      </Text>

      {openUrl ? (
        <View style={styles.footer}>
          <Text style={[styles.sourceLink, { color: colors.jade }]}>
            {displayAlert.source}
          </Text>
          <View style={[styles.roundLink, { borderColor: colors.borderSoft }]}>
            <Icon
              name="arrow-up-outline"
              size="xs"
              color={colors.text}
              style={{ transform: [{ rotate: "45deg" }] }}
            />
          </View>
        </View>
      ) : null}
    </View>
  );

  if (openUrl) {
    return (
      <Pressable
        onPress={() => {
          void Linking.openURL(openUrl).catch(() => {});
        }}
        accessibilityRole="link"
        accessibilityLabel={`${displayAlert.title} — ${displayAlert.source}`}
        accessibilityHint={t("alerts.card.openSourceA11y")}
        style={({ pressed }) => pressed && { opacity: opacity.pressed }}
      >
        {cardContent}
      </Pressable>
    );
  }

  return cardContent;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  meta: {
    flex: 1,
    fontFamily: "Inter_500Medium",
    fontSize: 11.5,
    lineHeight: 16,
  },
  statusPill: {
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    flexShrink: 0,
  },
  statusText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    lineHeight: 15,
  },
  title: {
    fontFamily: "PublicSans_600SemiBold",
    letterSpacing: -0.25,
  },
  summary: {
    fontFamily: "Inter_400Regular",
    fontSize: 13.5,
    lineHeight: 19,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 2,
  },
  sourceLink: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
  },
  roundLink: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
