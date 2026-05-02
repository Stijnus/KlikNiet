import React from "react";
import { View, type ViewProps, StyleSheet, type ViewStyle, type FlexStyle } from "react-native";
import { radii, spacing, type RadiusToken } from "../../theme/tokens";

interface BoxProps extends ViewProps {
  padding?: keyof typeof spacing | number;
  paddingX?: keyof typeof spacing | number;
  paddingY?: keyof typeof spacing | number;
  paddingTop?: keyof typeof spacing | number;
  paddingBottom?: keyof typeof spacing | number;
  paddingLeft?: keyof typeof spacing | number;
  paddingRight?: keyof typeof spacing | number;
  margin?: keyof typeof spacing | number;
  marginX?: keyof typeof spacing | number;
  marginY?: keyof typeof spacing | number;
  marginTop?: keyof typeof spacing | number;
  marginBottom?: keyof typeof spacing | number;
  marginLeft?: keyof typeof spacing | number;
  marginRight?: keyof typeof spacing | number;
  gap?: keyof typeof spacing | number;
  flex?: number;
  direction?: FlexStyle["flexDirection"];
  align?: FlexStyle["alignItems"];
  justify?: FlexStyle["justifyContent"];
  wrap?: FlexStyle["flexWrap"];
  width?: FlexStyle["width"];
  height?: FlexStyle["height"];
  background?: string;
  radius?: RadiusToken | number;
}

function resolveSpacing(val?: keyof typeof spacing | number): number | undefined {
  if (typeof val === "string" && val in spacing) return spacing[val];
  if (typeof val === "number") return val;
  return undefined;
}

export const Box: React.FC<BoxProps> = ({
  padding,
  paddingX,
  paddingY,
  paddingTop,
  paddingBottom,
  paddingLeft,
  paddingRight,
  margin,
  marginX,
  marginY,
  marginTop,
  marginBottom,
  marginLeft,
  marginRight,
  gap,
  flex,
  direction,
  align,
  justify,
  wrap,
  width,
  height,
  background,
  radius,
  style,
  ...props
}) => {
  const resolveRadius = (val?: RadiusToken | number) => {
    if (typeof val === "string" && val in radii) return radii[val];
    return val;
  };

  const boxStyle: any = {
    padding: resolveSpacing(padding),
    paddingHorizontal: resolveSpacing(paddingX),
    paddingVertical: resolveSpacing(paddingY),
    paddingTop: resolveSpacing(paddingTop),
    paddingBottom: resolveSpacing(paddingBottom),
    paddingLeft: resolveSpacing(paddingLeft),
    paddingRight: resolveSpacing(paddingRight),
    margin: resolveSpacing(margin),
    marginHorizontal: resolveSpacing(marginX),
    marginVertical: resolveSpacing(marginY),
    marginTop: resolveSpacing(marginTop),
    marginBottom: resolveSpacing(marginBottom),
    marginLeft: resolveSpacing(marginLeft),
    marginRight: resolveSpacing(marginRight),
    gap: resolveSpacing(gap),
    flex,
    flexDirection: direction,
    alignItems: align,
    justifyContent: justify,
    flexWrap: wrap,
    width,
    height,
    backgroundColor: background,
    borderRadius: resolveRadius(radius),
  };

  return <View style={[boxStyle, style]} {...props} />;
};

export const Stack: React.FC<BoxProps> = (props) => <Box direction="column" {...props} />;
export const Row: React.FC<BoxProps> = (props) => <Box direction="row" align="center" {...props} />;

export const Cluster: React.FC<BoxProps> = (props) => <Box direction="row" wrap="wrap" {...props} />;

export const Spacer: React.FC<{ size?: keyof typeof spacing | number }> = ({ size = "md" }) => {
  const s = resolveSpacing(size);
  return <View style={{ width: s, height: s }} />;
};
