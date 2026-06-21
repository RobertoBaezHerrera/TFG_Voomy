import { StyleSheet, ViewStyle } from "react-native";
import { useTranslation } from "react-i18next";
import Chip from "./ui/Chip";
import { Days } from "../types/recurring";
import { getRecurringDaysLabel } from "../utils/recurring";

interface RecurringBadgeProps {
  days?: Days[];
  style?: ViewStyle;
}

export default function RecurringBadge({ days = [], style }: RecurringBadgeProps) {
  const { t } = useTranslation();
  const label = days.length
    ? getRecurringDaysLabel(t, days)
    : t("recurring.badge");

  return (
    <Chip
      label={label}
      tone="info"
      icon="repeat-outline"
      style={style ? [styles.badge, style] : styles.badge}
    />
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
  },
});
