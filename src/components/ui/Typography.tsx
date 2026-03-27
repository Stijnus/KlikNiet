import React from "react";
import { Text as RNText, type TextProps as RNTextProps, StyleSheet, type TextStyle } from "react-native";
import { typography, colors } from "../../theme/tokens";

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
  const baseStyle = typography[variant];
  const customStyle: TextStyle = {
    ...(color && { color }),
    ...(align && { textAlign: align }),
    ...(weight && { fontWeight: weight }),
    ...(italic && { fontStyle: "italic" }),
  };

  return <RNText style={[baseStyle, customStyle, style]} {...props} />;
};

export const Display = (props: TypographyProps) => <Typography variant="display" {...props} />;
export const Headline = (props: TypographyProps) => <Typography variant="heading" {...props} />;
export const Title = (props: TypographyProps) => <Typography variant="title" {...props} />;
export const Body = (props: TypographyProps) => <Typography variant="body" {...props} />;
export const Meta = (props: TypographyProps) => <Typography variant="meta" {...props} />;
export const Label = (props: TypographyProps) => <Typography variant="label" {...props} />;
