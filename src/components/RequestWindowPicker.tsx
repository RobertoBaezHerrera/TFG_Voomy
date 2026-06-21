import React, { useMemo, useState } from "react";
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

export type RequestWindowValue = 5 | 15 | 30 | 60 | 120 | 240;

interface RequestWindowOption {
  value: RequestWindowValue;
  labelKey: string;
}

interface Props {
  value: RequestWindowValue | null;
  onChange: (value: RequestWindowValue) => void;
  placeholder?: string;
}

export default function RequestWindowPicker({
  value,
  onChange,
  placeholder,
}: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const options = useMemo<RequestWindowOption[]>(
    () => [
      { value: 5, labelKey: "createTrip.fields.requestWindowOptions.min5" },
      { value: 15, labelKey: "createTrip.fields.requestWindowOptions.min15" },
      { value: 30, labelKey: "createTrip.fields.requestWindowOptions.min30" },
      { value: 60, labelKey: "createTrip.fields.requestWindowOptions.h1" },
      { value: 120, labelKey: "createTrip.fields.requestWindowOptions.h2" },
      { value: 240, labelKey: "createTrip.fields.requestWindowOptions.h4" },
    ],
    [],
  );

  const selectedLabel =
    options.find((option) => option.value === value)?.labelKey ??
    placeholder ??
    "createTrip.fields.requestWindowPlaceholder";

  return (
    <>
      <Pressable
        style={({ pressed }) => [
          styles.input,
          pressed && styles.inputPressed,
        ]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
      >
        <Ionicons name="time-outline" size={20} color={colors.primary} />
        <Text style={[styles.inputText, !value && styles.placeholder]}>
          {/* @ts-expect-error i18next typed mode flags dynamic keys; valid in runtime */}
          {t(selectedLabel)}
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
              {t("createTrip.fields.requestWindow")}
            </Text>
            <ScrollView style={styles.list}>
              {options.map((option) => {
                // @ts-expect-error i18next typed mode flags dynamic keys; valid in runtime
                const label: string = t(option.labelKey);
                return (
                  <Pressable
                    key={option.value}
                    style={({ pressed }) => [
                      styles.row,
                      value === option.value && styles.rowActive,
                      pressed && styles.rowPressed,
                    ]}
                    onPress={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={styles.rowText}>{label}</Text>
                    {value === option.value && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={colors.primary}
                      />
                    )}
                  </Pressable>
                );
              })}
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
