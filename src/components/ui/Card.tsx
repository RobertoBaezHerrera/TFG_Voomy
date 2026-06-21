import React from "react";
import { Pressable, StyleSheet, View, ViewStyle } from "react-native";
import { colors, radii, shadows, spacing } from "../../theme";

interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle | ViewStyle[];
  // Visual emphasis: "base" (default), "outline" (border instead of shadow),
  // "raised" (stronger shadow for floating CTAs/sheets).
  variant?: "base" | "outline" | "raised";
  padding?: number;
}

export default function Card({
  children,
  onPress,
  style,
  variant = "base",
  padding = spacing.cardPadding,
}: CardProps) {
  const variantStyle =
    variant === "outline"
      ? { ...styles.outline, ...shadows.e1 }
      : variant === "raised"
      ? { ...styles.base, ...shadows.e2 }
      : { ...styles.base, ...shadows.e1 };

  const composedStyle = [
    variantStyle,
    { padding },
    style,
  ] as ViewStyle[];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          ...composedStyle,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
      >
        {children}
      </Pressable>
    );
  }

  return <View style={composedStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
  },
  outline: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
});
