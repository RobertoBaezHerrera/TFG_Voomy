import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { colors, radii, spacing, typography } from "../theme";
import { Days } from "../types/recurring";
import {
  getDayLongLabel,
  getDayShortLabel,
  sortDays,
  WEEKDAY_ORDER,
} from "../utils/recurring";

interface RecurringWeekdaySelectorProps {
  value: Days[];
  onChange: (days: Days[]) => void;
}

export default function RecurringWeekdaySelector({
  value,
  onChange,
}: RecurringWeekdaySelectorProps) {
  const { t } = useTranslation();

  const toggleDay = (day: Days) => {
    const next = value.includes(day)
      ? value.filter((selected) => selected !== day)
      : sortDays([...value, day]);
    onChange(next);
  };

  return (
    <View style={styles.row}>
      {WEEKDAY_ORDER.map((day) => {
        const selected = value.includes(day);
        return (
          <Pressable
            key={day}
            style={({ pressed }) => [
              styles.day,
              selected && styles.daySelected,
              pressed && styles.dayPressed,
            ]}
            onPress={() => toggleDay(day)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={getDayLongLabel(t, day)}
          >
            <Text style={[styles.dayText, selected && styles.dayTextSelected]}>
              {getDayShortLabel(t, day)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  day: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  daySelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dayPressed: {
    opacity: 0.8,
  },
  dayText: {
    ...typography.labelMd,
    color: colors.textSecondary,
    fontWeight: "700",
  },
  dayTextSelected: {
    color: colors.textOnPrimary,
  },
});
