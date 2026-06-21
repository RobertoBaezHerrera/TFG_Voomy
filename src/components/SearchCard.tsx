import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Platform,
} from "react-native";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import dayjs from "dayjs";
import { colors, radii, spacing, typography } from "../theme";
import { useTranslation } from "react-i18next";
import Button from "./ui/Button";
import Card from "./ui/Card";

export interface SearchCardParams {
  date: Date | null;
  origin: string;
  destination: string;
}

interface SearchCardProps {
  campusName?: string;
  onSearch: (params: SearchCardParams) => void;
  onChangeCampus?: () => void;
}

export default function SearchCard({
  campusName = "",
  onSearch,
  onChangeCampus,
}: SearchCardProps) {
  const { t } = useTranslation();
  const [date, setDate] = useState<Date | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [freeText, setFreeText] = useState("");
  // When true the campus is origin (vuelta); when false the campus is destination (ida)
  const [campusIsOrigin, setCampusIsOrigin] = useState(false);

  const origin = campusIsOrigin ? campusName : freeText;
  const destination = campusIsOrigin ? freeText : campusName;

  const handleDateChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date,
  ) => {
    if (event.type === "dismissed") {
      setShowPicker(false);
      return;
    }
    if (selectedDate) {
      setDate(selectedDate);
      setShowPicker(false);
    }
  };

  const handleSwap = () => {
    setCampusIsOrigin((prev) => !prev);
  };

  const handleSearch = () => {
    onSearch({ date, origin: origin.trim(), destination: destination.trim() });
  };

  const handleClear = () => {
    setDate(null);
    setFreeText("");
    onSearch({ date: null, origin: "", destination: "" });
  };

  const hasFilters = !!date || freeText.length > 0;

  return (
    <Card style={styles.card} variant="base">
      {/* Date picker row */}
      <Pressable
        style={({ pressed }) => [
          styles.fieldRow,
          pressed && styles.fieldRowPressed,
        ]}
        onPress={() => setShowPicker(true)}
        accessibilityRole="button"
      >
        <Ionicons name="calendar-outline" size={18} color={colors.primary} />
        <Text style={[styles.fieldText, !date && styles.placeholder]}>
          {date
            ? dayjs(date).format("DD MMM YYYY")
            : t("searchCard.datePlaceholder")}
        </Text>
        {date && (
          <Pressable
            onPress={() => setDate(null)}
            hitSlop={8}
            style={styles.clearDate}
            accessibilityRole="button"
          >
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </Pressable>

      {showPicker && (
        <DateTimePicker
          value={date ?? new Date()}
          mode="date"
          display={Platform.OS === "ios" ? "inline" : "default"}
          minimumDate={new Date()}
          onChange={handleDateChange}
        />
      )}

      {/* Origin / Destination with swap */}
      <View style={styles.routeContainer}>
        <View style={styles.routeInputs}>
          <View style={styles.inputRow}>
            <View style={[styles.dot, { backgroundColor: colors.primary }]} />
            {campusIsOrigin ? (
              <Text style={styles.campusText}>{campusName}</Text>
            ) : (
              <TextInput
                style={styles.routeInput}
                placeholder={t("searchCard.originPlaceholder")}
                placeholderTextColor={colors.textMuted}
                value={freeText}
                onChangeText={setFreeText}
              />
            )}
          </View>

          <View style={styles.divider} />

          <View style={styles.inputRow}>
            <View style={[styles.dot, { backgroundColor: colors.accent }]} />
            {campusIsOrigin ? (
              <TextInput
                style={styles.routeInput}
                placeholder={t("searchCard.destinationPlaceholder")}
                placeholderTextColor={colors.textMuted}
                value={freeText}
                onChangeText={setFreeText}
              />
            ) : (
              <Text style={styles.campusText}>{campusName}</Text>
            )}
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.swapButton,
            pressed && styles.swapButtonPressed,
          ]}
          onPress={handleSwap}
          accessibilityRole="button"
          accessibilityLabel="Swap origin and destination"
        >
          <Ionicons name="swap-vertical" size={22} color={colors.primary} />
        </Pressable>
      </View>

      {/* Change campus & Clear row */}
      <View style={styles.actionsRow}>
        {onChangeCampus && (
          <Pressable
            style={({ pressed }) => [
              styles.linkButton,
              pressed && styles.linkButtonPressed,
            ]}
            onPress={onChangeCampus}
            accessibilityRole="button"
          >
            <Ionicons name="school-outline" size={14} color={colors.primary} />
            <Text style={styles.linkText}>{t("searchCard.changeCampus")}</Text>
          </Pressable>
        )}

        {hasFilters && (
          <Pressable
            style={({ pressed }) => [
              styles.linkButton,
              styles.linkButtonRight,
              pressed && styles.linkButtonPressed,
            ]}
            onPress={handleClear}
            accessibilityRole="button"
          >
            <Ionicons
              name="close-circle-outline"
              size={14}
              color={colors.textMuted}
            />
            <Text style={[styles.linkText, { color: colors.textMuted }]}>
              {t("searchCard.clearButton")}
            </Text>
          </Pressable>
        )}
      </View>

      <Button
        label={t("searchCard.searchButton")}
        icon="search"
        onPress={handleSearch}
        variant="primary"
        size="lg"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.screen,
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  fieldRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  fieldRowPressed: {
    backgroundColor: colors.primarySoft,
  },
  fieldText: {
    ...typography.bodyLg,
    color: colors.text,
    flex: 1,
  },
  placeholder: {
    color: colors.textMuted,
  },
  clearDate: {
    padding: 2,
  },
  routeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  routeInputs: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.lg,
    overflow: "hidden",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: spacing.md + 10 + spacing.sm,
  },
  routeInput: {
    flex: 1,
    ...typography.bodyLg,
    color: colors.text,
    paddingVertical: 0,
    outlineStyle: "none" as unknown as undefined,
  },
  campusText: {
    flex: 1,
    ...typography.bodyLg,
    color: colors.textSecondary,
  },
  swapButton: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  swapButtonPressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.85,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  linkButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  linkButtonRight: {
    marginLeft: "auto",
  },
  linkButtonPressed: {
    opacity: 0.6,
  },
  linkText: {
    ...typography.labelMd,
    color: colors.primary,
  },
});
