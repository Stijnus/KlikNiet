import type { PropsWithChildren } from "react";
import { StatusBar } from "expo-status-bar";

import { AppStateProvider } from "../state/app-state";

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <AppStateProvider>
      <StatusBar style="dark" />
      {children}
    </AppStateProvider>
  );
}
