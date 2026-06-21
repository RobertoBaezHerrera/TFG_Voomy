import React from "react";
import { Image, ImageStyle, StyleSheet, Text, View, ViewStyle } from "react-native";
import { colors, radii, typography } from "../../theme";

interface AvatarProps {
  name?: string;
  uri?: string | null;
  size?: number;
  style?: ViewStyle;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function Avatar({ name, uri, size = 40, style }: AvatarProps) {
  const dimensions: ViewStyle = {
    width: size,
    height: size,
    borderRadius: radii.full,
  };

  if (uri) {
    const imageStyle: ImageStyle = {
      width: size,
      height: size,
      borderRadius: radii.full,
      backgroundColor: colors.surfaceAlt,
    };
    return (
      <Image
        source={{ uri }}
        accessibilityRole="image"
        style={[imageStyle, style as ImageStyle]}
      />
    );
  }

  const initials = initialsOf(name ?? "");
  const fontSize = Math.round(size * 0.4);

  return (
    <View
      style={[styles.fallback, dimensions, style]}
      accessibilityRole="image"
      accessibilityLabel={name}
    >
      <Text style={[styles.initials, { fontSize }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    ...typography.bodyBold,
    color: colors.primaryDark,
  },
});
