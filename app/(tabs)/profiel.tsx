import { ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Icon } from "../../src/components/Icon";
import { TopBar } from "../../src/components/TopBar";
import { Box, Row, Stack } from "../../src/components/ui/Layout";
import { Display, Label, Meta } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { layout, radii, spacing } from "../../src/theme/tokens";
import { t } from "../../src/i18n/index";

export default function ProfileScreen() {
  const colors = useThemeColors();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TopBar />

        <Stack align="center" gap="md" style={styles.header}>
          <Box
            background={colors.surfaceContainerHighest}
            radius="pill"
            width={128}
            height={128}
            align="center"
            justify="center"
          >
            <Icon name="person" size="display" color={colors.textSoft} />
          </Box>
          <Stack align="center" gap={4}>
            <Display>Alex</Display>
            <Box background={colors.surfaceContainerLow} radius="pill" paddingX="md" paddingY="xs">
              <Row gap="xs" align="center">
                <Icon name="checkmark-circle-outline" size="sm" color={colors.secondary} />
                <Label color={colors.secondary}>{t("profile.conciergeBadge")}</Label>
              </Row>
            </Box>
          </Stack>
        </Stack>

        <Surface tone="muted" variant="panel" padding="md">
          <Stack gap={2} align="center">
            <Meta color={colors.textMuted}>KlikNiet versie 1.0.0</Meta>
            <Meta color={colors.textMuted}>Bescherm jezelf. Bescherm anderen.</Meta>
          </Stack>
        </Surface>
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
    paddingBottom: layout.tabBarHeight + spacing.xxxl,
    gap: spacing.md,
  },
  header: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
});
