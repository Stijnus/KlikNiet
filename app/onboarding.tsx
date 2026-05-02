import { useRef, useState } from "react";
import {
  FlatList,
  StyleSheet,
  View,
  useWindowDimensions,
  type ViewToken,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../src/components/Button";
import { Icon } from "../src/components/Icon";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Headline, Meta } from "../src/components/ui/Typography";
import { markOnboardingSeen } from "../src/repositories/onboarding";
import { iconContainers, radii, spacing } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { t } from "../src/i18n/index";

const SLIDES = [
  {
    id: "welcome",
    icon: "shield-checkmark-outline" as const,
    eyebrowKey: "onboarding.slide.welcome.eyebrow" as const,
    headlineKey: "onboarding.slide.welcome.headline" as const,
    bodyKey: "onboarding.slide.welcome.body" as const,
  },
  {
    id: "tools",
    icon: "grid-outline" as const,
    eyebrowKey: "onboarding.slide.tools.eyebrow" as const,
    headlineKey: "onboarding.slide.tools.headline" as const,
    bodyKey: "onboarding.slide.tools.body" as const,
  },
  {
    id: "privacy",
    icon: "phone-portrait-outline" as const,
    eyebrowKey: "onboarding.slide.privacy.eyebrow" as const,
    headlineKey: "onboarding.slide.privacy.headline" as const,
    bodyKey: "onboarding.slide.privacy.body" as const,
  },
] as const;

async function complete() {
  await markOnboardingSeen();
  router.replace("/");
}

export default function OnboardingScreen() {
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList<any>>(null);
  const themeColors = useThemeColors();
  const { width: screenWidth } = useWindowDimensions();

  const handleViewableChange = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems[0]) {
        setActiveIndex(viewableItems[0].index ?? 0);
      }
    }
  ).current;

  const goNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      listRef.current?.scrollToIndex({ index: activeIndex + 1, animated: true });
    } else {
      void complete();
    }
  };

  const isLast = activeIndex === SLIDES.length - 1;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: themeColors.background }]} edges={["top", "bottom", "left", "right"]}>
      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={handleViewableChange}
        viewabilityConfig={{ viewAreaCoveragePercentThreshold: 50 }}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width: screenWidth }]}>
            <Stack gap="xl" align="center" style={styles.slideInner}>
              <Box
                background={themeColors.primary}
                radius="xxl"
                width={iconContainers.xl}
                height={iconContainers.xl}
                align="center"
                justify="center"
              >
                <Icon name={item.icon} size="hero" color={themeColors.textInverse} />
              </Box>
              <Stack gap="md" align="center">
                <Meta color={themeColors.textSoft} align="center">{t(item.eyebrowKey).toUpperCase()}</Meta>
                <Headline align="center">{t(item.headlineKey)}</Headline>
                <Body color={themeColors.textSoft} align="center">{t(item.bodyKey)}</Body>
              </Stack>
            </Stack>
          </View>
        )}
      />

      <View style={styles.footer}>
        <Row gap="xs" style={styles.dots}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                { backgroundColor: themeColors.outlineVariant, width: spacing.xs, height: spacing.xs, borderRadius: spacing.xxs },
                i === activeIndex && [styles.dotActive, { backgroundColor: themeColors.primary, width: spacing.lg, height: spacing.xs }],
              ]}
            />
          ))}
        </Row>

        <Stack gap="xs" style={styles.actions}>
          <Button onPress={goNext}>
            {isLast ? t("onboarding.btn.start") : t("onboarding.btn.next")}
          </Button>
          {!isLast ? (
            <Button variant="ghost" onPress={() => void complete()}>
              {t("onboarding.btn.skip")}
            </Button>
          ) : null}
        </Stack>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  slide: {
    flex: 1,
    justifyContent: "center",
  },
  slideInner: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxxl,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  dots: {
    justifyContent: "center",
  },
  dot: {
    borderRadius: radii.pill,
  },
  dotActive: {
    borderRadius: radii.pill,
  },
  actions: {
  },
});
