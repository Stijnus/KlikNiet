import { router } from "expo-router";

import { Button } from "../src/components/Button";
import { EmptyState } from "../src/components/EmptyState";
import { Screen } from "../src/components/Screen";
import { useT } from "../src/i18n/index";

export default function NotFoundScreen() {
  const t = useT();

  return (
    <Screen
      eyebrow={t("notFound.eyebrow")}
      title={t("notFound.title")}
      description={t("notFound.subtitle")}
    >
      <EmptyState
        icon="compass-outline"
        title={t("notFound.hint")}
        body={t("notFound.body")}
        tone="default"
        action={
          <Button onPress={() => router.replace("/")}>{t("notFound.goHome")}</Button>
        }
      />
    </Screen>
  );
}
