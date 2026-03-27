import React from "react";
import { View, type ViewProps, StyleSheet, type ViewStyle, type FlexStyle } from "react-native";
import { spacing } from "../../theme/tokens";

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
  radius?: number;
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
  const getSpacing = (val?: keyof typeof spacing | number) => {
    if (typeof val === "string" && val in spacing) return spacing[val];
    return val;
  };

  const boxStyle: any = {
    padding: getSpacing(padding),
    paddingHorizontal: getSpacing(paddingX),
    paddingVertical: getSpacing(paddingY),
    paddingTop: getSpacing(paddingTop),
    paddingBottom: getSpacing(paddingBottom),
    paddingLeft: getSpacing(paddingLeft),
    paddingRight: getSpacing(paddingRight),
    margin: getSpacing(margin),
    marginHorizontal: getSpacing(marginX),
    marginVertical: getSpacing(marginY),
    marginTop: getSpacing(marginTop),
    marginBottom: getSpacing(marginBottom),
    marginLeft: getSpacing(marginLeft),
    marginRight: getSpacing(marginRight),
    gap: getSpacing(gap),
    flex,
    flexDirection: direction,
    alignItems: align,
    justifyContent: justify,
    flexWrap: wrap,
    width,
    height,
    backgroundColor: background,
    borderRadius: radius,
  };

  return <View style={[boxStyle, style]} {...props} />;
};

export const Stack: React.FC<BoxProps> = (props) => <Box direction="column" {...props} />;
export const Row: React.FC<BoxProps> = (props) => <Box direction="row" align="center" {...props} />;
