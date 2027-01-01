import React from "react";
import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from "react-native";
import { typography } from "../../theme/tokens";
import { useThemeColors } from "../../theme/ThemeContext";

export type TypographyVariant = keyof typeof typography;

interface TypographyProps extends RNTextProps {
  variant?: TypographyVariant;
  color?: string;
  align?: TextStyle["textAlign"];
  weight?: TextStyle["fontWeight"];
  italic?: boolean;
}

export const Typography: React.FC<TypographyProps> = ({
  variant = "body",
  color,
  align,
  weight,
  italic,
  style,
  ...props
}) => {
  const colors = useThemeColors();
  const baseStyle = typography[variant];
  const defaultColor = variant === "meta" || variant === "caption" || variant === "label" || variant === "eyebrow"
    ? colors.textSoft
    : colors.text;
  const customStyle: TextStyle = {
    flexShrink: 1,
    color: color ?? defaultColor,
    ...(color && { color }),
    ...(align && { textAlign: align }),
    ...(weight && { fontWeight: weight }),
    ...(italic && { fontStyle: "italic" }),
  };

  return <RNText style={[baseStyle, customStyle, style]} {...props} />;
};

export const Display = (props: TypographyProps) => <Typography variant="display" accessibilityRole="header" {...props} />;
export const Headline = (props: TypographyProps) => <Typography variant="heading" accessibilityRole="header" {...props} />;
export const Title = (props: TypographyProps) => <Typography variant="title" accessibilityRole="header" {...props} />;
export const Body = (props: TypographyProps) => <Typography variant="body" {...props} />;
export const Meta = (props: TypographyProps) => <Typography variant="meta" {...props} />;
export const Label = (props: TypographyProps) => <Typography variant="label" {...props} />;

export const Code: React.FC<TypographyProps> = (props) => (
  <Typography
    variant="body"
    style={{ fontFamily: "monospace" as const, fontSize: 12, lineHeight: 18 }}
    {...props}
  />
);
