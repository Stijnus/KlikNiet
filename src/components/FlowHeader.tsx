import { router } from "expo-router";
import { TopBar } from "./TopBar";

type FlowHeaderProps = {
  label?: string;
  canGoBack?: boolean;
};

export function FlowHeader({ canGoBack = true }: FlowHeaderProps) {
  function handleBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace("/(tabs)");
  }

  return <TopBar onBack={canGoBack ? handleBack : undefined} />;
}
