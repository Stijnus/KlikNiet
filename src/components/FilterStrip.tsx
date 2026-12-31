import React, { type PropsWithChildren } from "react";
import { ScrollView, StyleSheet } from "react-native";

import { layout, spacing } from "../theme/tokens";

export function FilterStrip({ children }: PropsWithChildren) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.content}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    marginHorizontal: -layout.screenPadding,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    gap: spacing.xs,
    alignItems: "center",
  },
});
