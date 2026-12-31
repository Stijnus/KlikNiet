import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { iconSizes, radii, spacing, typography } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";
import { Icon } from "./Icon";

type InputFieldProps = {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  error?: string | null;
  helperText?: string;
  keyboardType?: "default" | "url" | "phone-pad";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  autoCorrect?: boolean;
  maxLength?: number;
};

export function InputField({
  label,
  placeholder,
  value,
  onChangeText,
  multiline = false,
  error,
  helperText,
  keyboardType = "default",
  autoCapitalize = "sentences",
  autoCorrect = true,
  maxLength,
}: InputFieldProps) {
  const [focused, setFocused] = useState(false);
  const colors = useThemeColors();

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: colors.onSurfaceVariant }]}>{label}</Text>
      <TextInput
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        maxLength={maxLength}
        accessibilityLabel={label}
        accessibilityHint={helperText}
        selectionColor={colors.primary}
        style={[
          styles.input,
          {
            backgroundColor: colors.surfaceRaised,
            color: colors.text,
            borderColor: colors.borderSoft,
          },
          focused && { borderColor: colors.primary, borderWidth: 1.5 },
          multiline && styles.multiline,
          error ? { borderColor: colors.danger, borderWidth: 1.5 } : null,
        ]}
      />
      {error ? (
        <View style={styles.feedback} accessibilityLiveRegion="polite">
          <Icon name="alert-circle" size="sm" color={colors.danger} />
          <Text style={[styles.feedbackText, { color: colors.danger }]}>{error}</Text>
        </View>
      ) : helperText ? (
        <View style={styles.feedback}>
          <Text style={[styles.feedbackText, { color: colors.textSoft, marginLeft: iconSizes.sm + spacing.xxs }]}>
            {helperText}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
  },
  input: {
    minHeight: 50,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    ...typography.body,
  },
  multiline: {
    minHeight: 140,
    textAlignVertical: "top",
  },
  feedback: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xxs,
  },
  feedbackText: {
    ...typography.caption,
    flex: 1,
  },
});
