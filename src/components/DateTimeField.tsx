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
  onChange: (iso: string) => void;
  placeholder?: string;
  minimumDate?: Date;
}

// Devuelve "YYYY-MM-DDTHH:mm" para <input type="datetime-local">
function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  return dayjs(iso).format("YYYY-MM-DDTHH:mm");
}

export default function DateTimeField({
  value,
  onChange,
  placeholder,
  minimumDate,
}: Props) {
  const [step, setStep] = useState<"none" | "date" | "time">("none");
  const [tempDate, setTempDate] = useState<Date | null>(null);

  const displayText = value
    ? dayjs(value).format("DD MMM YYYY · HH:mm")
    : placeholder ?? "";

  // ---- Web: input nativo datetime-local
  if (Platform.OS === "web") {
    return (
      <View style={styles.webWrapper}>
        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
        <input
          type="datetime-local"
          value={toLocalInputValue(value)}
          min={
            minimumDate
              ? dayjs(minimumDate).format("YYYY-MM-DDTHH:mm")
              : undefined
          }
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            const raw = e.target.value;
            if (!raw) return;
            // raw es local time; dayjs lo parsea como local y toISOString lo pasa a UTC
            onChange(dayjs(raw).toISOString());
          }}
          style={webInputStyle}
        />
      </View>
    );
  }

  // ---- Nativo: cadena date -> time
  const handleDateChange = (_e: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setStep("none");
    if (!selected) return;
    setTempDate(selected);
    if (Platform.OS === "android") {
      // En Android el picker se cierra solo; abrimos el de hora.
      setStep("time");
    }
  };

  const handleTimeChange = (_e: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setStep("none");
    if (!selected || !tempDate) {
      return;
    }
    const combined = new Date(
      tempDate.getFullYear(),
      tempDate.getMonth(),
      tempDate.getDate(),
      selected.getHours(),
      selected.getMinutes(),
    );
    onChange(dayjs(combined).toISOString());
    setTempDate(null);
  };

  return (
    <View>
      <Pressable
        style={({ pressed }) => [
          styles.inputBox,
          pressed && styles.inputBoxPressed,
        ]}
        onPress={() => {
          setTempDate(value ? new Date(value) : new Date());
          setStep("date");
        }}
        accessibilityRole="button"
      >
        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
        <Text style={[styles.inputText, !value && styles.placeholder]}>
          {displayText}
        </Text>
      </Pressable>
      {/* Picker nativo de fecha primero y después hora; en iOS es inline, en Android es modal */}
      {step === "date" && (
        <DateTimePicker
          value={tempDate ?? new Date()}
          mode="date"
          display={Platform.OS === "ios" ? "inline" : "default"}
          minimumDate={minimumDate}
          onChange={handleDateChange}
        />
      )}
      {/* En iOS mostramos el picker de hora solo después de elegir la fecha, para evitar confusiones. En Android se muestran secuencialmente. */}
      {step === "time" && (
        <DateTimePicker
          value={tempDate ?? new Date()}
          mode="time"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={handleTimeChange}
        />
      )}
      {Platform.OS === "ios" && step === "date" && tempDate && (
        // En iOS los pickers son inline; añadimos un botón para pasar al de hora.
        <Pressable
          style={styles.iosNext}
          onPress={() => setStep("time")}
          accessibilityRole="button"
        >
          <Text style={styles.iosNextText}>→</Text>
        </Pressable>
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
  iosNext: {
    alignSelf: "flex-end",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  iosNextText: {
    ...typography.bodyBold,
    color: colors.primary,
  },
});
