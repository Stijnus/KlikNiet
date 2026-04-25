import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { colors, radii, shadows, spacing, typography } from "../theme/tokens";
import { useThemeColors } from "../theme/ThemeContext";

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
  const themeColors = useThemeColors();

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: themeColors.onSurfaceVariant }]}>{label}</Text>
      <TextInput
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={themeColors.textSoft}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        maxLength={maxLength}
        accessibilityLabel={label}
        selectionColor={themeColors.primaryContainer}
        style={[
          styles.input,
          {
            backgroundColor: themeColors.surfaceContainerHighest,
            color: themeColors.text,
          },
          focused && [styles.inputFocused, { borderColor: themeColors.focusRing }],
          multiline && styles.multiline,
          error && { borderColor: themeColors.danger },
        ]}
      />
      {error ? (
        <Text style={[styles.error, { color: themeColors.danger }]}>{error}</Text>
      ) : helperText ? (
        <Text style={[styles.helper, { color: themeColors.textSoft }]}>{helperText}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
  label: {
    ...typography.label,
    color: colors.onSurfaceVariant,
  },
  input: {
    minHeight: 48,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerHighest,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 2,
    borderColor: "transparent",
    ...typography.body,
    color: colors.text,
  },
  inputFocused: {
    borderColor: colors.focusRing,
    ...shadows.glow,
  },
  inputError: {
    borderColor: colors.danger,
  },
  multiline: {
    minHeight: 100,
    textAlignVertical: "top",
  },
  helper: {
    ...typography.caption,
    color: colors.textSoft,
  },
  error: {
    ...typography.caption,
    color: colors.danger,
  },
});
