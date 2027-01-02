import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { Screen } from "../src/components/Screen";
import { Surface } from "../src/components/ui/Surface";
import { Box, Stack } from "../src/components/ui/Layout";
import { Body, Title } from "../src/components/ui/Typography";
import { iconContainers } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { useT } from "../src/i18n/index";
import type { TranslationKey } from "../src/i18n/types";
import { useConfig } from "../src/state/ConfigContext";

const sections = [
  {
    id: "local",
    icon: "phone-portrait-outline" as const,
    title: "privacy.section.local.title",
    body: "privacy.section.local.body",
  },
  {
    id: "no_accounts",
    icon: "person-remove-outline" as const,
    title: "privacy.section.noAccount.title",
    body: "privacy.section.noAccount.body",
  },
  {
    id: "no_ads",
    icon: "eye-off-outline" as const,
    title: "privacy.section.noAds.title",
    body: "privacy.section.noAds.body",
  },
  {
    id: "permissions",
    icon: "camera-outline" as const,
    title: "privacy.section.camera.title",
    body: "privacy.section.camera.body",
  },
  {
    id: "notifications",
    icon: "notifications-outline" as const,
    title: "privacy.section.notifications.title",
    body: "privacy.section.notifications.body",
  },
  {
    id: "channels",
    icon: "git-branch-outline" as const,
    title: "privacy.section.channels.title",
    body: "privacy.section.channels.body",
  },
  {
    id: "open",
    icon: "information-circle-outline" as const,
    title: "privacy.section.contact.title",
    body: "privacy.section.contact.body",
  },
];

export default function PrivacyScreen() {
  const colors = useThemeColors();
  const t = useT();
  const config = useConfig();
  const reportTarget = t(`country.reportTarget.${config.country}` as TranslationKey);

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow={t("privacy.eyebrow")}
      title={t("privacy.title")}
      description={t("privacy.subtitle")}
    >
      <Stack gap="md">
        {sections.map((section) => (
          <Surface key={section.id} tone="default" variant="panel" gap="sm">
            <Stack gap="xs">
              <Box
                background={colors.surfaceQuiet}
                radius="pill"
                width={iconContainers.md}
                height={iconContainers.md}
                align="center"
                justify="center"
              >
                <Icon name={section.icon} size="md" color={colors.jade} />
              </Box>
              <Title>{t(section.title as TranslationKey)}</Title>
              <Body color={colors.textSoft}>{t(section.body as TranslationKey, { reportTarget })}</Body>
            </Stack>
          </Surface>
        ))}
      </Stack>
    </Screen>
  );
}
