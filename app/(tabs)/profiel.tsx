import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";

import { Screen } from "../../src/components/Screen";
import { Surface } from "../../src/components/ui/Surface";
import { TopBar } from "../../src/components/TopBar";
import { Stack, Row, Box } from "../../src/components/ui/Layout";
import { Typography, Title, Body } from "../../src/components/ui/Typography";
import { Cell } from "../../src/components/Cell";
import { colors, spacing, typography } from "../../src/theme/tokens";

const items = [
  {
    id: "notifs",
    icon: "notifications-outline" as const,
    title: "Meldingen",
    body: "Meldingen staan zacht en informatief ingesteld.",
  },
  {
    id: "privacy",
    icon: "shield-outline" as const,
    title: "Privacy",
    body: "Resultaten blijven lokaal op dit toestel in het prototype.",
  },
  {
    id: "account",
    icon: "person-outline" as const,
    title: "Profiel",
    body: "Profiel blijft bewust licht in deze MVP-fase.",
  },
];

export default function ProfileScreen() {
  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow="Persoonlijk"
      title="Profiel en rustinstellingen"
      description="Lichte voorkeuren en veilige defaults zonder extra complexiteit."
    >
      <Stack gap="md">
        {items.map((item) => (
          <Surface key={item.id} tone="default" variant="panel" padding="md">
            <Row gap="sm">
              <Box background={colors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
                <Ionicons name={item.icon} size={18} color={colors.primary} />
              </Box>
              <Stack flex={1} gap={2}>
                <Title>{item.title}</Title>
                <Body color={colors.textSoft}>{item.body}</Body>
              </Stack>
            </Row>
          </Surface>
        ))}
      </Stack>
    </Screen>
  );
}

const styles = StyleSheet.create({});
