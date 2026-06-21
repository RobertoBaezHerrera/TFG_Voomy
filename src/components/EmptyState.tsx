import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radii, spacing, typography } from "../theme";
import Button from "./ui/Button";

interface Props {
  icon?: string;
  title: string;
  description?: string;
  ctaLabel?: string;
  onPressCta?: () => void;
}

export default function EmptyState({
  icon,
  title,
  description,
  ctaLabel,
  onPressCta,
}: Props) {
  return (
    <View style={styles.container}>
      {icon ? (
        <View style={styles.iconCircle}>
          <Text style={styles.icon}>{icon}</Text>
        </View>
      ) : null}
      <Text style={styles.title}>{title}</Text>
      {description ? (
        <Text style={styles.description}>{description}</Text>
      ) : null}
      {ctaLabel && onPressCta ? (
        <View style={styles.cta}>
          <Button
            label={ctaLabel}
            onPress={onPressCta}
            variant="primary"
            size="lg"
            fullWidth={false}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
    gap: spacing.md,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  icon: {
    fontSize: 40,
  },
  title: {
    ...typography.headlineSm,
    color: colors.text,
    textAlign: "center",
  },
  description: {
    ...typography.bodyMd,
    color: colors.textSecondary,
    textAlign: "center",
    maxWidth: 320,
  },
  cta: {
    marginTop: spacing.sm,
  },
});
