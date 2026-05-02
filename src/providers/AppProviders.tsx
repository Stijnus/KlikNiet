import type { PropsWithChildren } from "react";
import { StatusBar } from "expo-status-bar";

import { AppStateProvider } from "../state/app-state";
import { ConfigProvider } from "../state/ConfigContext";
import { ProfileProvider } from "../state/ProfileContext";
import { ThemeProvider, useTheme } from "../theme/ThemeContext";

function ThemedStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? "light" : "dark"} />;
}

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <ConfigProvider>
      <ProfileProvider>
        <AppStateProvider>
          <ThemeProvider>
            <ThemedStatusBar />
            {children}
          </ThemeProvider>
        </AppStateProvider>
      </ProfileProvider>
    </ConfigProvider>
  );
}
