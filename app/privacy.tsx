import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { Screen } from "../src/components/Screen";
import { Surface } from "../src/components/ui/Surface";
import { Box, Stack } from "../src/components/ui/Layout";
import { Body, Title } from "../src/components/ui/Typography";
import { iconContainers, radii } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { t } from "../src/i18n/index";

const sections = [
  {
    id: "local",
    icon: "phone-portrait-outline" as const,
    title: "Alles blijft lokaal",
    body: "KlikNiet verwerkt alle controles volledig op je toestel. Links, telefoonnummers en screenshots worden nooit naar een server gestuurd, opgeslagen in de cloud of gedeeld met derden.",
  },
  {
    id: "no_accounts",
    icon: "person-remove-outline" as const,
    title: "Geen accounts of tracking",
    body: "KlikNiet vereist geen login en heeft geen account. We verzamelen geen persoonsgegevens, geen gebruiksstatistieken en geen locatiegegevens.",
  },
  {
    id: "no_ads",
    icon: "eye-off-outline" as const,
    title: "Geen advertenties",
    body: "De app bevat geen advertenties en deelt geen gegevens met derden voor commerciële doeleinden.",
  },
  {
    id: "permissions",
    icon: "camera-outline" as const,
    title: "Camera en fotobibliotheek",
    body: "Toegang tot je camera en fotobibliotheek wordt alleen gevraagd wanneer je zelf een screenshot uploadt of foto maakt. Beelden worden nooit opgeslagen buiten je toestel.",
  },
  {
    id: "open",
    icon: "information-circle-outline" as const,
    title: "Vragen of opmerkingen?",
    body: "KlikNiet is een Belgisch consumentenproject. Neem contact op via de App Store-pagina als je vragen hebt over privacy of gegevensverwerking.",
  },
];

export default function PrivacyScreen() {
  const colors = useThemeColors();

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow="Privacybeleid"
      title="Jouw gegevens, jouw toestel"
      description="KlikNiet verzamelt niets. Geen data, geen accounts, geen tracking."
    >
      <Stack gap="md">
        {sections.map((section) => (
          <Surface key={section.id} tone="default" variant="panel" gap="sm">
            <Stack gap="xs">
              <Box
                background={colors.primary}
                radius="xs"
                width={iconContainers.md}
                height={iconContainers.md}
                align="center"
                justify="center"
              >
                <Icon name={section.icon} size="md" color={colors.textInverse} />
              </Box>
              <Title>{section.title}</Title>
              <Body color={colors.textSoft}>{section.body}</Body>
            </Stack>
          </Surface>
        ))}
      </Stack>
    </Screen>
  );
}
