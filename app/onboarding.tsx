import { useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  StyleSheet,
  View,
  type ViewToken,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../src/components/Button";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Body, Headline, Meta } from "../src/components/ui/Typography";
import { markOnboardingSeen } from "../src/repositories/onboarding";
import { colors, spacing } from "../src/theme/tokens";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

type Slide = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  eyebrow: string;
  headline: string;
  body: string;
};

const SLIDES: Slide[] = [
  {
    id: "welcome",
    icon: "shield-checkmark-outline",
    eyebrow: "Welkom bij KlikNiet",
    headline: "Blijf veilig online",
    body: "KlikNiet helpt je phishing te herkennen voordat je schade ondervindt — voor iedereen in België.",
  },
  {
    id: "tools",
    icon: "grid-outline",
    eyebrow: "5 controlemiddelen",
    headline: "Controleer links, berichten en QR-codes",
    body: "Plak een URL, telefoonnummer of berichttekst — of scan een QR-code. KlikNiet analyseert de inhoud op veertien phishingpatronen.",
  },
  {
    id: "privacy",
    icon: "phone-portrait-outline",
    eyebrow: "Jouw privacy",
    headline: "Alles blijft op je toestel",
    body: "KlikNiet analyseert 100% lokaal. Geen accounts, geen cloudopslag, geen tracking. Jouw controles zijn alleen van jou.",
  },
];

async function complete() {
  await markOnboardingSeen();
  router.replace("/");
}

export default function OnboardingScreen() {
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList<Slide>>(null);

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
    <SafeAreaView style={styles.root} edges={["top", "bottom", "left", "right"]}>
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
          <View style={styles.slide}>
            <Stack gap="xl" align="center" style={styles.slideInner}>
              <Box
                background={colors.secondaryContainer}
                radius={40}
                width={80}
                height={80}
                align="center"
                justify="center"
              >
                <Ionicons name={item.icon} size={36} color={colors.primary} />
              </Box>
              <Stack gap="md" align="center">
                <Meta color={colors.textSoft} align="center">{item.eyebrow.toUpperCase()}</Meta>
                <Headline align="center">{item.headline}</Headline>
                <Body color={colors.textSecondary} align="center">{item.body}</Body>
              </Stack>
            </Stack>
          </View>
        )}
      />

      <View style={styles.footer}>
        <Row gap="xs" style={styles.dots}>
          {SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, i === activeIndex && styles.dotActive]} />
          ))}
        </Row>

        <Stack gap="xs" style={styles.actions}>
          <Button onPress={goNext}>
            {isLast ? "Aan de slag" : "Volgende"}
          </Button>
          {!isLast ? (
            <Button variant="ghost" onPress={() => void complete()}>
              Overslaan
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
    backgroundColor: colors.background,
  },
  slide: {
    width: SCREEN_WIDTH,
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
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.outlineVariant,
  },
  dotActive: {
    width: 20,
    backgroundColor: colors.primary,
  },
  actions: {
    // nothing extra
  },
});
