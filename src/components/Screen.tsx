import type { PropsWithChildren, ReactNode } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { colors, layout, spacing, typography } from "../theme/tokens";

type ScreenProps = PropsWithChildren<{
  eyebrow?: string;
  title: string;
  description?: string;
  headerRight?: ReactNode;
  topSlot?: ReactNode;
  scrollable?: boolean;
}>;

export function Screen({
  eyebrow,
  title,
  description,
  headerRight,
  topSlot,
  children,
  scrollable = true,
}: ScreenProps) {
  const content = (
    <View style={styles.inner}>
      {topSlot}
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          <Text style={styles.title}>{title}</Text>
          {description ? <Text style={styles.description}>{description}</Text> : null}
        </View>
        {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
      </View>
      <View style={styles.content}>{children}</View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      {scrollable ? (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {content}
        </ScrollView>
      ) : (
        <View style={styles.staticContent}>{content}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: layout.tabBarHeight + spacing.xxxl,
  },
  staticContent: {
    flex: 1,
  },
  inner: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    gap: spacing.xl,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.lg,
  },
  headerCopy: {
    flex: 1,
    gap: spacing.xs,
    maxWidth: layout.maxWidth,
  },
  headerRight: {
    paddingTop: spacing.xs,
  },
  eyebrow: {
    ...typography.eyebrow,
    color: colors.secondary,
  },
  title: {
    ...typography.screenTitle,
    color: colors.text,
  },
  description: {
    ...typography.body,
    color: colors.textMuted,
    maxWidth: 360,
  },
  content: {
    gap: spacing.lg,
  },
});
