import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { colors, radii, shadows, spacing, typography } from "../theme/tokens";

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

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={colors.textSoft}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        maxLength={maxLength}
        accessibilityLabel={label}
        selectionColor={colors.primaryContainer}
        style={[
          styles.input,
          focused && styles.inputFocused,
          multiline && styles.multiline,
          error && styles.inputError,
        ]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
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
    minHeight: 56,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerHighest,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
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
    minHeight: 120,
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
