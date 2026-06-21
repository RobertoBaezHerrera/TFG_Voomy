import React, { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import dayjs from "dayjs";
import { colors, radii, spacing, typography } from "../theme";

interface Props {
  value: string | null;
  onChange: (date: string) => void;
  placeholder?: string;
  minimumDate?: Date;
}

export default function DateOnlyField({
  value,
  onChange,
  placeholder,
  minimumDate,
}: Props) {
  const [showPicker, setShowPicker] = useState(false);

  const displayText = value
    ? dayjs(value).format("DD MMM YYYY")
    : placeholder ?? "";

  if (Platform.OS === "web") {
    return (
      <View style={styles.webWrapper}>
        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
        <input
          type="date"
          value={value ?? ""}
          min={minimumDate ? dayjs(minimumDate).format("YYYY-MM-DD") : undefined}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            if (e.target.value) onChange(e.target.value);
          }}
          style={webInputStyle}
        />
      </View>
    );
  }

  const handleDateChange = (_e: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setShowPicker(false);
    if (!selected) return;
    onChange(dayjs(selected).format("YYYY-MM-DD"));
  };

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
        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
        <Text style={[styles.inputText, !value && styles.placeholder]}>
          {displayText}
        </Text>
      </Pressable>
      {showPicker && (
        <DateTimePicker
          value={value ? new Date(`${value}T12:00:00`) : new Date()}
          mode="date"
          display={Platform.OS === "ios" ? "inline" : "default"}
          minimumDate={minimumDate}
          onChange={handleDateChange}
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
