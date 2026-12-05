import { StyleSheet, View } from "react-native";

import { useLocale } from "../i18n/index";
import { localizeOfflineAlert } from "../repositories/local/alerts";
import type { AlertItem } from "../domain/scan";
import { iconContainers, radii } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { riskVisuals } from "../theme/risk-visuals";
import { formatTimeAgo } from "../utils/time";
import { Icon } from "./Icon";
import { Surface } from "./ui/Surface";
import { Stack, Row, Box } from "./ui/Layout";
import { Title, Body, Meta, Headline } from "./ui/Typography";

type AlertCardProps = {
  alert: AlertItem;
  variant?: "lead" | "brief";
};

export function AlertCard({ alert, variant = "brief" }: AlertCardProps) {
  const colors = useThemeColors();
  useLocale();
  const displayAlert = localizeOfflineAlert(alert);
  const lead = variant === "lead";
  const visual = riskVisuals[alert.risk];

  const accent = colors[visual.accent];
  const surface = colors[visual.surface];

  const containerSize = lead ? iconContainers.lg : iconContainers.md;
  const iconSize = lead ? "xl" : "md";

  return (
    <View>
      <Surface
        tone="default"
        variant={lead ? "editorial" : "quiet"}
        gap="md"
        style={lead ? { backgroundColor: surface } : undefined}
      >
        <Row gap="sm" align="flex-start">
          <Box
            background={surface}
            radius={radii.xs}
            width={containerSize}
            height={containerSize}
            align="center"
            justify="center"
          >
            <Icon name={visual.iconLead} size={iconSize} color={accent} />
          </Box>
          <Stack flex={1} gap={2}>
            <Meta color={accent} style={styles.tagLabel}>
              {displayAlert.tag}
            </Meta>
            {lead ? <Headline>{displayAlert.title}</Headline> : <Title>{displayAlert.title}</Title>}
          </Stack>
        </Row>

        <Body color={colors.textSoft}>{displayAlert.summary}</Body>

        <Row justify="space-between" wrap="wrap" gap="xs">
          <Meta color={colors.textSoft}>{displayAlert.source}</Meta>
          {!alert.evergreen && alert.createdAt ? <Meta color={colors.textSoft}>{formatTimeAgo(alert.createdAt)}</Meta> : null}
        </Row>
      </Surface>
    </View>
  );
}

const styles = StyleSheet.create({
  tagLabel: {
    textTransform: "uppercase",
  },
});
