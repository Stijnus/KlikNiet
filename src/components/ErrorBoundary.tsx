import React, { type PropsWithChildren } from "react";
import { StyleSheet, View } from "react-native";

import { spacing } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { captureException } from "../services/crash-reporting";
import { useT } from "../i18n/index";
import { Button } from "./Button";
import { Stack } from "./ui/Layout";
import { Body, Headline } from "./ui/Typography";

type State = { hasError: boolean };

function ErrorFallback({ onReset }: { onReset: () => void }) {
  const t = useT();
  const colors = useThemeColors();
  return (
    <View
      accessibilityRole="alert"
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <Stack gap="lg" align="center" style={{ maxWidth: 320 }}>
        <Headline align="center">{t("components.errorBoundary.title")}</Headline>
        <Body align="center" color={colors.textSoft}>
          {t("components.errorBoundary.body")}
        </Body>
        <Button variant="secondary" size="lg" onPress={onReset}>
          {t("components.errorBoundary.retry")}
        </Button>
      </Stack>
    </View>
  );
}

export class ErrorBoundary extends React.Component<PropsWithChildren, State> {
  constructor(props: PropsWithChildren) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    captureException(error, { componentStack: info.componentStack ?? "" });
    if (__DEV__) {
      console.error("[ErrorBoundary]", error, info.componentStack);
    }
  }

  reset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return <ErrorFallback onReset={this.reset} />;
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },
});
