import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";

import { Button } from "../src/components/Button";
import { Screen } from "../src/components/Screen";
import { Surface } from "../src/components/ui/Surface";
import { Stack, Row, Box } from "../src/components/ui/Layout";
import { Typography, Title, Body, Meta, Label } from "../src/components/ui/Typography";
import { colors, spacing, typography } from "../src/theme/tokens";

export default function NotFoundScreen() {
  return (
    <Screen
      eyebrow="Navigatie"
      title="Deze pagina bestaat niet"
      description="Ga terug naar de hoofdnavigatie en kies een controle die wel beschikbaar is."
    >
      <Surface tone="default" variant="panel" padding="md" gap="md">
        <Row gap="sm" align="flex-start">
          <Box background={colors.secondaryContainer} radius={18} width={36} height={36} align="center" justify="center">
            <Ionicons name="compass-outline" size={18} color={colors.primary} />
          </Box>
          <Stack flex={1} gap={2}>
            <Title>Mogelijk ging het om een oude of onvolledige link.</Title>
            <Body color={colors.textSoft}>Je kunt veilig terug naar de home en daar opnieuw beginnen.</Body>
          </Stack>
        </Row>
        <Button onPress={() => router.replace("/")}>Terug naar home</Button>
      </Surface>
    </Screen>
  );
}

const styles = StyleSheet.create({});
