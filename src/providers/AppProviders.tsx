import type { PropsWithChildren } from "react";
import { StatusBar } from "expo-status-bar";

import { AppStateProvider } from "../state/app-state";
import { ConfigProvider } from "../state/ConfigContext";
import { ThemeProvider, useTheme } from "../theme/ThemeContext";

function ThemedStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? "light" : "dark"} />;
}

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <ConfigProvider>
      <AppStateProvider>
        <ThemeProvider>
          <ThemedStatusBar />
          {children}
        </ThemeProvider>
      </AppStateProvider>
    </ConfigProvider>
  );
}
