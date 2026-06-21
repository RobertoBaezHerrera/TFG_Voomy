import React, { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { colors, radii, spacing, typography } from "../theme";

interface Props {
  value: string | null;
  onChange: (time: string) => void;
  placeholder?: string;
}

const pad = (value: number) => value.toString().padStart(2, "0");

export default function TimeOnlyField({ value, onChange, placeholder }: Props) {
  const [showPicker, setShowPicker] = useState(false);

  if (Platform.OS === "web") {
    return (
      <View style={styles.webWrapper}>
        <Ionicons name="time-outline" size={20} color={colors.primary} />
        <input
          type="time"
          value={value ?? ""}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            if (e.target.value) onChange(e.target.value);
          }}
          style={webInputStyle}
        />
      </View>
    );
  }

  const handleTimeChange = (_e: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setShowPicker(false);
    if (!selected) return;
    onChange(`${pad(selected.getHours())}:${pad(selected.getMinutes())}`);
  };

  const pickerDate = value
    ? new Date(`2000-01-01T${value}:00`)
    : new Date();

  return (
    <View>
      <Pressable
        style={({ pressed }) => [
          styles.inputBox,
          pressed && styles.inputBoxPressed,
        ]}
        onPress={() => setShowPicker(true)}
        accessibilityRole="button"
      >
        <Ionicons name="time-outline" size={20} color={colors.primary} />
        <Text style={[styles.inputText, !value && styles.placeholder]}>
          {value ?? placeholder ?? ""}
        </Text>
      </Pressable>
      {showPicker && (
        <DateTimePicker
          value={pickerDate}
          mode="time"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={handleTimeChange}
        />
      )}
    </View>
  );
}

const webInputStyle = {
  flex: 1,
  border: "none",
  outline: "none",
  fontSize: 16,
  color: colors.text,
  backgroundColor: "transparent",
  fontFamily: "inherit",
} as const;

const styles = StyleSheet.create({
  inputBox: {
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
  inputBoxPressed: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  inputText: {
    ...typography.bodyLg,
    color: colors.text,
  },
  placeholder: {
    color: colors.textMuted,
  },
  webWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 52,
  },
});
