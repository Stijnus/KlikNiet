import { useRef, useState } from "react";
import { Animated, Platform, Pressable, StyleSheet } from "react-native";

import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { Screen } from "../src/components/Screen";
import { Row, Stack } from "../src/components/ui/Layout";
import { Body, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { motion, opacity } from "../src/theme/tokens";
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

function FaqRow({ item }: { item: FaqItem }) {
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
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={t(item.q as TranslationKey)}
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => pressed && { opacity: opacity.pressed }}
    >
      <Surface tone="default" variant="panel" gap="sm">
        <Row gap="sm" justify="space-between" align="flex-start">
          <Title style={styles.question}>{t(item.q as TranslationKey)}</Title>
          <Animated.View style={{ transform: [{ rotate }] }}>
            <Icon name="chevron-down" size="md" color={themeColors.textSoft} />
          </Animated.View>
        </Row>
        {open ? (
          <Body color={themeColors.textSoft}>{t(item.a as TranslationKey, { reportTarget })}</Body>
        ) : null}
      </Surface>
    </Pressable>
  );
}

function FaqScreenInner() {
  const t = useT();
  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow={t("faq.eyebrow")}
      title={t("faq.title")}
      description={t("faq.description")}
    >
      <Stack gap="sm">
        {FAQ_ITEMS.map((item) => (
          <FaqRow key={item.id} item={item} />
        ))}
      </Stack>
    </Screen>
  );
}

const styles = StyleSheet.create({
  question: {
    flex: 1,
    minWidth: 0,
  },
});

export default function FaqScreen() {
  return (
    <ErrorBoundary>
      <FaqScreenInner />
    </ErrorBoundary>
  );
}
