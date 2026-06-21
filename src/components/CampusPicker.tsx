import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { colors, radii, shadows, spacing, typography } from "../theme";
import type { Campus } from "../data/universities";

export type CampusValue = string | "custom";

interface Props {
  campuses: Campus[];
  value: CampusValue | null;
  onChange: (value: CampusValue) => void;
  placeholder?: string;
}

export default function CampusPicker({
  campuses,
  value,
  onChange,
  placeholder,
}: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const selectedLabel =
    value === "custom"
      ? t("createTrip.fields.destinationCustom")
      : campuses.find((c) => c.id === value)?.name ??
        placeholder ??
        t("createTrip.fields.destinationCampus");

  return (
    <>
      <Pressable
        style={({ pressed }) => [
          styles.input,
          pressed && styles.inputPressed,
        ]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={selectedLabel}
      >
        <Ionicons name="school-outline" size={20} color={colors.primary} />
        <Text style={[styles.inputText, !value && styles.placeholder]}>
          {selectedLabel}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>

      <Modal
        visible={open}
        animationType="slide"
        transparent
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable
            style={styles.sheet}
            onPress={() => {
              /* swallow */
            }}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>
              {t("createTrip.fields.destinationCampus")}
            </Text>
            <ScrollView style={styles.list}>
              {campuses.map((c) => (
                <Pressable
                  key={c.id}
                  style={({ pressed }) => [
                    styles.row,
                    value === c.id && styles.rowActive,
                    pressed && styles.rowPressed,
                  ]}
                  onPress={() => {
                    onChange(c.id);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                >
                  <Text style={styles.rowText}>{c.name}</Text>
                  {value === c.id && (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color={colors.primary}
                    />
                  )}
                </Pressable>
              ))}
              <Pressable
                style={({ pressed }) => [
                  styles.row,
                  value === "custom" && styles.rowActive,
                  pressed && styles.rowPressed,
                ]}
                onPress={() => {
                  onChange("custom");
                  setOpen(false);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.rowText}>
                  {t("createTrip.fields.destinationCustom")}
                </Text>
                {value === "custom" && (
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color={colors.primary}
                  />
                )}
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  input: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    minHeight: 52,
  },
  inputPressed: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  inputText: {
    ...typography.bodyLg,
    color: colors.text,
    flex: 1,
  },
  placeholder: {
    color: colors.textMuted,
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    maxHeight: "70%",
    ...shadows.e3,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.md,
  },
  sheetTitle: {
    ...typography.headlineSm,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  list: {
    flexGrow: 0,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
  },
  rowActive: {
    backgroundColor: colors.primarySoft,
  },
  rowPressed: {
    opacity: 0.7,
  },
  rowText: {
    ...typography.bodyLg,
    color: colors.text,
  },
});
