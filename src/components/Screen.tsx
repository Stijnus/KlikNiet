import type { PropsWithChildren, ReactNode } from "react";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { layout, spacing, typography } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { EditorialHeading } from "./EditorialHeading";

type ScreenProps = PropsWithChildren<{
  eyebrow?: string;
  title: string;
  description?: string;
  headerRight?: ReactNode;
  topSlot?: ReactNode;
  utilityBar?: ReactNode;
  scrollable?: boolean;
}>;

export function Screen({
  eyebrow,
  title,
  description,
  headerRight,
  topSlot,
  utilityBar,
  children,
  scrollable = true,
}: ScreenProps) {
  const themeColors = useThemeColors();
  const insets = useSafeAreaInsets();
  const content = (
    <View style={styles.inner}>
      {topSlot}
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          {eyebrow ? <Text style={[styles.eyebrow, { color: themeColors.jade }]}>{eyebrow}</Text> : null}
          <EditorialHeading>{title}</EditorialHeading>
          {description ? <Text style={[styles.description, { color: themeColors.textSoft }]}>{description}</Text> : null}
        </View>
        {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
      </View>
      <View style={styles.content}>{children}</View>
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: utilityBar ? themeColors.pineDark : themeColors.background }]}
      edges={["top", "left", "right"]}
    >
      {utilityBar}
      <View style={[styles.bodyWrap, { backgroundColor: themeColors.background }]}>
        {scrollable ? (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: spacing.xl + insets.bottom }]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {content}
          </ScrollView>
        ) : (
          <View style={styles.staticContent}>{content}</View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  bodyWrap: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  staticContent: {
    flex: 1,
  },
  inner: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  headerCopy: {
    flex: 1,
    gap: 5,
    maxWidth: layout.maxWidth,
  },
  headerRight: {
    paddingTop: spacing.xs,
  },
  eyebrow: {
    ...typography.eyebrow,
  },
  description: {
    ...typography.body,
    fontSize: 13.5,
    lineHeight: 19.5,
    maxWidth: 360,
  },
  content: {
    gap: spacing.sm + 2,
  },
});
