import React from "react";
import { View } from "react-native";

import { spacing } from "../theme/tokens";
import { Chip, type ChipSize } from "./Chip";
import type { IconName } from "./Icon";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: ChipSize;
  disabled?: boolean;
  accessibilityLabel?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  disabled = false,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: spacing.xs,
      }}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Chip
            key={option.value}
            label={option.label}
            icon={option.icon}
            size={size}
            variant={active ? "active" : "default"}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            accessibilityState={{ selected: active, disabled }}
          />
        );
      })}
    </View>
  );
}
