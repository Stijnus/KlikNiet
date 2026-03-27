import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";

import { Screen } from "../../src/components/Screen";
import { Surface } from "../../src/components/ui/Surface";
import { TopBar } from "../../src/components/TopBar";
import { Stack, Row, Box } from "../../src/components/ui/Layout";
import { Title, Body } from "../../src/components/ui/Typography";
import { colors } from "../../src/theme/tokens";

const staticItems = [
  {
    id: "notifs",
    icon: "notifications-outline" as const,
    title: "Meldingen",
    body: "Meldingen staan zacht en informatief ingesteld.",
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
        {staticItems.map((item) => (
          <Surface key={item.id} tone="default" variant="panel" padding="md">
            <Row gap="sm">
              <Box
                background={colors.secondaryContainer}
                radius={18}
                width={36}
                height={36}
                align="center"
                justify="center"
              >
                <Ionicons name={item.icon} size={18} color={colors.primary} />
              </Box>
              <Stack flex={1} gap={2}>
                <Title>{item.title}</Title>
                <Body color={colors.textSoft}>{item.body}</Body>
              </Stack>
            </Row>
          </Surface>
        ))}

        <Pressable
          onPress={() => router.push("/privacy")}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Surface tone="default" variant="panel" padding="md">
            <Row gap="sm" justify="space-between" align="center">
              <Row gap="sm" flex={1}>
                <Box
                  background={colors.secondaryContainer}
                  radius={18}
                  width={36}
                  height={36}
                  align="center"
                  justify="center"
                >
                  <Ionicons name="shield-outline" size={18} color={colors.primary} />
                </Box>
                <Stack flex={1} gap={2}>
                  <Title>Privacy</Title>
                  <Body color={colors.textSoft}>Geen data, geen accounts, alles blijft lokaal.</Body>
                </Stack>
              </Row>
              <Ionicons name="chevron-forward" size={18} color={colors.textSoft} />
            </Row>
          </Surface>
        </Pressable>
      </Stack>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
});
