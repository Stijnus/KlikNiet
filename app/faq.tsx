import { useRef, useState } from "react";
import { Animated, Platform, Pressable, StyleSheet, View } from "react-native";

import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { LatestAlertsSection } from "../src/components/LatestAlertsSection";
import { Screen } from "../src/components/Screen";
import { Row } from "../src/components/ui/Layout";
import { Body, Title } from "../src/components/ui/Typography";
import { motion, opacity, radii } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { useT } from "../src/i18n/index";
import type { TranslationKey } from "../src/i18n/types";
import { useConfig } from "../src/state/ConfigContext";
import { useReducedMotion } from "../src/utils/reduced-motion";

type FaqItem = {
  id: string;
  q: string;
  a: string;
};

const FAQ_ITEMS: FaqItem[] = [
  { id: "data", q: "faq.q1.q", a: "faq.q1.a" },
  { id: "offline", q: "faq.q2.q", a: "faq.q2.a" },
  { id: "clicked", q: "faq.q3.q", a: "faq.q3.a" },
  { id: "score", q: "faq.q4.q", a: "faq.q4.a" },
  { id: "accurate", q: "faq.q5.q", a: "faq.q5.a" },
  { id: "channels", q: "faq.q6.q", a: "faq.q6.a" },
  { id: "share", q: "faq.q7.q", a: "faq.q7.a" },
  { id: "history", q: "faq.q8.q", a: "faq.q8.a" },
  { id: "report", q: "faq.q9.q", a: "faq.q9.a" },
];

function FaqRow({ item, showDivider }: { item: FaqItem; showDivider: boolean }) {
  const [open, setOpen] = useState(false);
  const rotation = useRef(new Animated.Value(0)).current;
  const themeColors = useThemeColors();
  const t = useT();
  const config = useConfig();
  const reducedMotion = useReducedMotion();
  const reportTarget = t(`country.reportTarget.${config.country}` as TranslationKey);

  const toggle = () => {
    const toValue = open ? 0 : 1;
    setOpen(!open);
    Animated.timing(rotation, {
      toValue,
      duration: reducedMotion ? 0 : motion.base,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  };

  const rotate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });

  return (
    <View>
      {showDivider ? <View style={[styles.hairline, { backgroundColor: themeColors.hairline }]} /> : null}
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={t(item.q as TranslationKey)}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.row, pressed && { opacity: opacity.pressed }]}
      >
        <Row gap="sm" justify="space-between" align="flex-start">
          <Title style={styles.question}>{t(item.q as TranslationKey)}</Title>
          <Animated.View style={{ transform: [{ rotate }] }}>
            <Icon name="chevron-down" size="md" color={themeColors.textMuted} />
          </Animated.View>
        </Row>
        {open ? (
          <Body color={themeColors.textSoft} style={styles.answer}>
            {t(item.a as TranslationKey, { reportTarget })}
          </Body>
        ) : null}
      </Pressable>
    </View>
  );
}

function FaqScreenInner() {
  const themeColors = useThemeColors();
  const t = useT();
  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow={t("faq.eyebrow")}
      title={t("faq.title")}
      description={t("faq.description")}
    >
      <View
        style={[
          styles.sheet,
          { backgroundColor: themeColors.surfaceRaised, borderColor: themeColors.borderSoft },
        ]}
      >
        {FAQ_ITEMS.map((item, idx) => (
          <FaqRow key={item.id} item={item} showDivider={idx > 0} />
        ))}
      </View>
      <LatestAlertsSection />
    </Screen>
  );
}

export default function FaqScreen() {
  return (
    <ErrorBoundary>
      <FaqScreenInner />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  sheet: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  hairline: {
    height: 1,
    marginLeft: 16,
  },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 15,
    gap: 8,
    minHeight: 54,
  },
  question: {
    flex: 1,
    minWidth: 0,
  },
  answer: {
    paddingTop: 2,
  },
});
