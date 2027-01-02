import { Stack, useNavigationContainerRef, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useFonts } from "expo-font";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from "@expo-google-fonts/inter";
import {
  PublicSans_400Regular,
  PublicSans_500Medium,
  PublicSans_600SemiBold,
  PublicSans_700Bold,
} from "@expo-google-fonts/public-sans";
import {
  Newsreader_400Regular_Italic,
  Newsreader_500Medium_Italic,
  Newsreader_600SemiBold,
  Newsreader_700Bold,
} from "@expo-google-fonts/newsreader";

import { AppLoadingSplash } from "../src/components/AppLoadingSplash";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { NotificationRuntime } from "../src/components/NotificationRuntime";
import { AppStateProvider } from "../src/state/app-state";
import { ConfigProvider } from "../src/state/ConfigContext";
import { NotificationPreferencesProvider } from "../src/state/NotificationPreferencesContext";
import { ProfileProvider } from "../src/state/ProfileContext";
import { ThemeProvider, useTheme } from "../src/theme/ThemeContext";
import {
  hasSeenOnboarding,
  subscribeToOnboarding,
} from "../src/repositories/onboarding";
import {
  initializeCrashReporting,
  markCrashReportingAppLoaded,
  registerCrashReportingNavigationContainer,
} from "../src/services/crash-reporting";
import { useShareIntent } from "../src/utils/use-share-intent";

void initializeCrashReporting().catch(() => {});

function ShareIntentHandler() {
  useShareIntent();
  return null;
}

function ThemedRootStack() {
  const { colors, isDark } = useTheme();

  return (
    <ErrorBoundary>
      <StatusBar style={isDark ? "light" : "dark"} backgroundColor={colors.background} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: "fade",
        }}
      />
    </ErrorBoundary>
  );
}

function RootLayout() {
  const navigationRef = useNavigationContainerRef();
  const router = useRouter();
  const segments = useSegments();
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    PublicSans_400Regular,
    PublicSans_500Medium,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
    Newsreader_400Regular_Italic,
    Newsreader_500Medium_Italic,
    Newsreader_600SemiBold,
    Newsreader_700Bold,
  });

  const [onboardingReady, setOnboardingReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [navigationReady, setNavigationReady] = useState(false);

  useEffect(() => {
    registerCrashReportingNavigationContainer(navigationRef);
  }, [navigationRef]);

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
    const redirect = () => {
      if ((!fontsLoaded && !fontError) || !onboardingReady || !navigationRef.isReady()) {
        return;
      }

      setNavigationReady(true);
      markCrashReportingAppLoaded();

      const onOnboardingScreen = segments[0] === "onboarding";

      if (needsOnboarding && !onOnboardingScreen) {
        router.replace("/onboarding");
        return;
      }

      if (!needsOnboarding && onOnboardingScreen) {
        router.replace("/");
      }
    };
    const unsubscribe = navigationRef.addListener("ready", redirect);
    redirect();
    return unsubscribe;
  }, [fontError, fontsLoaded, navigationRef, needsOnboarding, onboardingReady, router, segments]);

  if ((!fontsLoaded && !fontError) || !onboardingReady) {
    return (
      <ConfigProvider>
        <ThemeProvider>
          <AppLoadingSplash />
        </ThemeProvider>
      </ConfigProvider>
    );
  }

  return (
    <ConfigProvider>
      <NotificationPreferencesProvider>
        <ProfileProvider>
          <AppStateProvider>
            <ShareIntentHandler />
            <ThemeProvider>
              <ThemedRootStack />
              <ErrorBoundary>
                <NotificationRuntime navigationReady={navigationReady} />
              </ErrorBoundary>
            </ThemeProvider>
          </AppStateProvider>
        </ProfileProvider>
      </NotificationPreferencesProvider>
    </ConfigProvider>
  );
}

export default RootLayout;
