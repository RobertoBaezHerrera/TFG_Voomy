import React from "react";
import { StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radii, spacing, typography } from "../../theme";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";

interface ChipProps {
  label: string;
  tone?: Tone;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle | ViewStyle[];
}

export default function Chip({ label, tone = "neutral", icon, style }: ChipProps) {
  const palette = palettes[tone];

  return (
    <View
      style={[styles.base, { backgroundColor: palette.bg }, style]}
      accessibilityRole="text"
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={12}
          color={palette.fg}
          style={styles.icon}
        />
      ) : null}
      <Text style={[styles.label, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const palettes: Record<Tone, { bg: string; fg: string }> = {
  neutral: { bg: colors.surfaceAlt, fg: colors.textSecondary },
  success: { bg: colors.successLight, fg: colors.primaryDark },
  warning: { bg: colors.warningLight, fg: colors.accentDark },
  danger: { bg: colors.errorLight, fg: colors.errorText },
  info: { bg: colors.primarySoft, fg: colors.primaryDark },
};

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radii.full,
    alignSelf: "flex-start",
  },
  label: {
    ...typography.labelMd,
  },
  icon: {
    marginRight: 4,
  },
});
