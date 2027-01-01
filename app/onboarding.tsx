import { useRef, useState } from "react";
import {
  FlatList,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type ViewStyle,
  type ViewToken,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

import { BrandMark } from "../src/components/BrandMark";
import { Button } from "../src/components/Button";
import { EditorialHeading } from "../src/components/EditorialHeading";
import { Icon } from "../src/components/Icon";
import { SegmentedControl } from "../src/components/SegmentedControl";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Meta } from "../src/components/ui/Typography";
import { markOnboardingSeen } from "../src/repositories/onboarding";
import { useConfig, useUpdateConfig } from "../src/state/ConfigContext";
import { iconContainers, radii, spacing } from "../src/theme/tokens";
import { useTheme } from "../src/theme/ThemeContext";
import { useT } from "../src/i18n/index";
import { countryCodes, getCountryProfile, type CountryCode } from "../src/domain/country";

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
  {
    id: "country",
    icon: "flag-outline" as const,
    eyebrowKey: "onboarding.slide.country.eyebrow" as const,
    headlineKey: "onboarding.slide.country.headline" as const,
    bodyKey: "onboarding.slide.country.body" as const,
  },
] as const;

async function complete(country: CountryCode, updateConfig: ReturnType<typeof useUpdateConfig>) {
  await updateConfig({ country });
  await markOnboardingSeen();
  router.replace("/");
}

export default function OnboardingScreen() {
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList<any>>(null);
  const { colors: themeColors, gradients, isDark } = useTheme();
  const config = useConfig();
  const updateConfig = useUpdateConfig();
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(config.country);
  const { width: screenWidth } = useWindowDimensions();
  const [slideWidth, setSlideWidth] = useState(screenWidth);
  const t = useT();
  const countryOptions = countryCodes.map((country) => ({
    value: country,
    label: t(getCountryProfile(country).labelKey),
  }));

  const handleListLayout = (e: LayoutChangeEvent) => {
    const measured = Math.floor(e.nativeEvent.layout.width);
    if (measured > 0 && measured !== slideWidth) {
      setSlideWidth(measured);
      listRef.current?.scrollToOffset({ offset: activeIndex * measured, animated: false });
    }
  };

  const handleViewableChange = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems[0]) {
        setActiveIndex(viewableItems[0].index ?? 0);
      }
    }
  ).current;

  const goNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      const nextIndex = activeIndex + 1;
      setActiveIndex(nextIndex);
      listRef.current?.scrollToOffset({
        offset: nextIndex * slideWidth,
        animated: Platform.OS !== "web",
      });
    } else {
      void complete(selectedCountry, updateConfig);
    }
  };

  const isLast = activeIndex === SLIDES.length - 1;

  return (
    <LinearGradient
      colors={gradients.hero}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.root,
        Platform.OS === "web" && !isDark
          ? ({
              backgroundImage:
                "radial-gradient(circle at 12% 18%, rgba(154,222,195,0.85) 0%, rgba(154,222,195,0) 58%), radial-gradient(circle at 92% 22%, rgba(244,169,134,0.75) 0%, rgba(244,169,134,0) 54%), linear-gradient(180deg, rgba(237,243,239,0) 58%, #EDF3EF 100%)",
            } as unknown as ViewStyle)
          : undefined,
      ]}
    >
    <SafeAreaView style={styles.root} edges={["top", "bottom", "left", "right"]}>
      <View style={styles.brandHeader}>
        <BrandMark />
      </View>
      <FlatList
        ref={listRef}
        style={styles.carousel}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        bounces={false}
        snapToInterval={slideWidth}
        decelerationRate="fast"
        extraData={slideWidth}
        onLayout={handleListLayout}
        getItemLayout={(_, index) => ({ length: slideWidth, offset: slideWidth * index, index })}
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={handleViewableChange}
        onMomentumScrollEnd={(e) => {
          if (slideWidth > 0) {
            const idx = Math.round(e.nativeEvent.contentOffset.x / slideWidth);
            if (idx >= 0 && idx < SLIDES.length) setActiveIndex(idx);
          }
        }}
        viewabilityConfig={{ viewAreaCoveragePercentThreshold: 50 }}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width: slideWidth }]}>
            <Stack gap="lg" align="center" style={styles.slideInner}>
              <Box
                background={themeColors.surfaceRaised}
                radius="pill"
                width={iconContainers.xl + 16}
                height={iconContainers.xl + 16}
                align="center"
                justify="center"
                style={{ borderWidth: 1, borderColor: themeColors.borderSoft }}
              >
                <Icon name={item.icon} size="hero" color={themeColors.jade} />
              </Box>
              <Stack gap="sm" align="center">
                <Meta color={themeColors.jade} align="center">{t(item.eyebrowKey).toUpperCase()}</Meta>
                <EditorialHeading style={{ textAlign: "center" }}>{t(item.headlineKey)}</EditorialHeading>
                <Body color={themeColors.textSoft} align="center">{t(item.bodyKey)}</Body>
                {item.id === "country" ? (
                  <SegmentedControl
                    options={countryOptions}
                    value={selectedCountry}
                    onChange={setSelectedCountry}
                    accessibilityLabel={t("onboarding.country.a11y")}
                  />
                ) : null}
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
            <Button variant="ghost" onPress={() => void complete(selectedCountry, updateConfig)}>
              {t("onboarding.btn.skip")}
            </Button>
          ) : null}
        </Stack>
      </View>
    </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  brandHeader: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    alignItems: "center",
  },
  carousel: {
    flex: 1,
    overflow: "hidden",
  },
  slide: {
    flexShrink: 0,
    justifyContent: "center",
    overflow: "hidden",
  },
  slideInner: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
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
