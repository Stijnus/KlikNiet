import { Redirect, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useFonts } from "expo-font";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from "@expo-google-fonts/inter";
import {
  PublicSans_600SemiBold,
  PublicSans_700Bold,
} from "@expo-google-fonts/public-sans";

import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { AppStateProvider } from "../src/state/app-state";
import { hasSeenOnboarding } from "../src/repositories/onboarding";
import { colors } from "../src/theme/tokens";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
  });

  const [onboardingReady, setOnboardingReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    hasSeenOnboarding()
      .then((seen) => {
        setNeedsOnboarding(!seen);
        setOnboardingReady(true);
      })
      .catch(() => {
        setNeedsOnboarding(false);
        setOnboardingReady(true);
      });
  }, []);

  if (!fontsLoaded || !onboardingReady) {
    return null;
  }

  if (needsOnboarding) {
    return <Redirect href="/onboarding" />;
  }

  return (
    <AppStateProvider>
      <ErrorBoundary>
        <StatusBar style="dark" backgroundColor={colors.background} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: "fade",
          }}
        />
      </ErrorBoundary>
    </AppStateProvider>
  );
}
