import { Stack, useRouter, useSegments } from "expo-router";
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
import { ConfigProvider } from "../src/state/ConfigContext";
import {
  hasSeenOnboarding,
  subscribeToOnboarding,
} from "../src/repositories/onboarding";
import { colors } from "../src/theme/tokens";

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
  });

  const [onboardingReady, setOnboardingReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToOnboarding((seen) => {
      setNeedsOnboarding(!seen);
      setOnboardingReady(true);
    });

    hasSeenOnboarding()
      .then((seen) => {
        setNeedsOnboarding(!seen);
        setOnboardingReady(true);
      })
      .catch(() => {
        setNeedsOnboarding(false);
        setOnboardingReady(true);
      });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if ((!fontsLoaded && !fontError) || !onboardingReady) {
      return;
    }

    const onOnboardingScreen = segments[0] === "onboarding";

    if (needsOnboarding && !onOnboardingScreen) {
      router.replace("/onboarding");
      return;
    }

    if (!needsOnboarding && onOnboardingScreen) {
      router.replace("/");
    }
  }, [fontError, fontsLoaded, needsOnboarding, onboardingReady, router, segments]);

  if ((!fontsLoaded && !fontError) || !onboardingReady) {
    return null;
  }

  return (
    <ConfigProvider>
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
    </ConfigProvider>
  );
}
