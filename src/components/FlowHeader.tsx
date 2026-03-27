import { router } from "expo-router";
import { TopBar } from "./TopBar";

type FlowHeaderProps = {
  label?: string;
  canGoBack?: boolean;
};

export function FlowHeader({ canGoBack = true }: FlowHeaderProps) {
  return <TopBar onBack={canGoBack ? () => router.back() : undefined} />;
}
