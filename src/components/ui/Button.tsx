import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radii, shadows, spacing, typography } from "../../theme";

type Variant = "primary" | "secondary" | "ghost" | "destructive";
type Size = "md" | "lg";

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: keyof typeof Ionicons.glyphMap;
  iconPosition?: "left" | "right";
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle | ViewStyle[];
}

export default function Button({
  label,
  onPress,
  variant = "primary",
  size = "lg",
  icon,
  iconPosition = "left",
  disabled,
  loading,
  fullWidth = true,
  style,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const palette = paletteFor(variant, isDisabled);
  const sizeStyle = sizeStyles[size];

  return (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: !!loading, disabled: !!isDisabled }}
      style={({ pressed }) => [
        styles.base,
        sizeStyle,
        { backgroundColor: palette.bg },
        variant === "ghost" && { borderWidth: 1, borderColor: colors.border },
        fullWidth && { alignSelf: "stretch" },
        !isDisabled && variant === "primary" && shadows.e1,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={palette.fg}
          style={styles.iconLeft}
        />
      ) : icon && iconPosition === "left" ? (
        <Ionicons
          name={icon}
          size={size === "lg" ? 20 : 18}
          color={palette.fg}
          style={styles.iconLeft}
        />
      ) : null}
      <Text
        style={[styles.label, { color: palette.fg, fontSize: sizeStyle.fontSize }]}
      >
        {label}
      </Text>
      {!loading && icon && iconPosition === "right" ? (
        <Ionicons
          name={icon}
          size={size === "lg" ? 20 : 18}
          color={palette.fg}
          style={styles.iconRight}
        />
      ) : null}
      <View />
    </Pressable>
  );
}

function paletteFor(variant: Variant, disabled?: boolean) {
  if (disabled) {
    return { bg: colors.surfaceAlt, fg: colors.textMuted };
  }
  switch (variant) {
    case "primary":
      return { bg: colors.primary, fg: colors.textOnPrimary };
    case "secondary":
      return { bg: colors.primarySoft, fg: colors.primaryDark };
    case "ghost":
      return { bg: "transparent", fg: colors.text };
    case "destructive":
      return { bg: colors.error, fg: colors.textOnPrimary };
  }
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.full,
  },
  label: {
    ...typography.button,
    textAlign: "center",
  },
  iconLeft: {
    marginRight: spacing.sm,
  },
  iconRight: {
    marginLeft: spacing.sm,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.6,
  },
});

const sizeStyles = {
  md: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    fontSize: 14,
  },
  lg: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    fontSize: 16,
  },
} as const;
