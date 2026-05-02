import { router } from "expo-router";

import { Button } from "../src/components/Button";
import { EmptyState } from "../src/components/EmptyState";
import { Screen } from "../src/components/Screen";

export default function NotFoundScreen() {
  return (
    <Screen
      eyebrow="Navigatie"
      title="Deze pagina bestaat niet"
      description="Ga terug naar de hoofdnavigatie en kies een controle die wel beschikbaar is."
    >
      <EmptyState
        icon="compass-outline"
        title="Mogelijk ging het om een oude of onvolledige link."
        body="Je kunt veilig terug naar de home en daar opnieuw beginnen."
        tone="default"
        action={
          <Button onPress={() => router.replace("/")}>Terug naar home</Button>
        }
      />
    </Screen>
  );
}
