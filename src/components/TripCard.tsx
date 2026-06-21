import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import dayjs from "dayjs";
import type { Trip } from "../types/trip";
import { colors, spacing, typography } from "../theme";
import { useTranslation } from "react-i18next";
import Avatar from "./ui/Avatar";
import Card from "./ui/Card";
import Chip from "./ui/Chip";
import RecurringBadge from "./RecurringBadge";
import { getTripPrimaryDateTime } from "../utils/tripTime";
import { isRecurringTrip } from "../utils/recurring";

export interface TripCardProps {
  trip: Trip;
  onPress?: () => void;
}

export default function TripCard({ trip, onPress }: TripCardProps) {
  const { t } = useTranslation();

  const primaryDateTime = getTripPrimaryDateTime(trip);
  const formattedDate = dayjs(primaryDateTime).format("DD MMM");
  const formattedTime = new Date(primaryDateTime).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const priceText =
    trip.price === 0
      ? t("tripCard.free")
      : `${trip.price.toFixed(2).replace(".", ",")} €`;

  const seatsTone =
    trip.seatsAvailable === 0
      ? "danger"
      : trip.seatsAvailable <= 1
      ? "warning"
      : "success";
  const tripIsRecurring = isRecurringTrip(trip);

  return (
    <Card onPress={onPress} style={styles.card} variant="outline">
      <View style={styles.header}>
        <View style={styles.driverBlock}>
          <Avatar name={trip.driverName} size={40} />
          <View style={styles.driverText}>
            <Text style={styles.driver} numberOfLines={1}>
              {trip.driverName}
            </Text>
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={12} color={colors.accent} />
              <Text style={styles.rating}>{trip.driverRating.toFixed(1)}</Text>
            </View>
          </View>
        </View>
        <Chip
          label={
            trip.direction === "ida"
              ? t("tripCard.directionIda")
              : t("tripCard.directionVuelta")
          }
          tone={trip.direction === "ida" ? "info" : "warning"}
        />
      </View>

      <View style={styles.routeRow}>
        <View style={styles.routeDots}>
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          <View style={styles.routeLine} />
          <View style={[styles.dot, { backgroundColor: colors.accent }]} />
        </View>
        <View style={styles.routeText}>
          <Text style={styles.location} numberOfLines={1}>
            {trip.origin}
          </Text>
          <Text style={styles.location} numberOfLines={1}>
            {trip.destination}
          </Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <Ionicons
            name="calendar-outline"
            size={14}
            color={colors.textSecondary}
          />
          <Text style={styles.metaText}>
            {formattedDate} · {formattedTime}
          </Text>
        </View>
        <View style={styles.metaItem}>
          <Ionicons
            name="people-outline"
            size={14}
            color={colors.textSecondary}
          />
          <Text style={styles.metaText}>
            {t("tripCard.seatsRatio", {
              available: trip.seatsAvailable,
              total: trip.totalSeats,
            })}
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.footerChips}>
          <Chip
            label={t("tripCard.seatsLeft", { count: trip.seatsAvailable })}
            tone={seatsTone}
          />
          {tripIsRecurring ? <RecurringBadge days={trip.recurringDays} /> : null}
          {trip.jamLink ? (
            <Chip
              label={t("tripCard.jamAvailable")}
              tone="success"
              icon="musical-notes-outline"
            />
          ) : null}
        </View>
        <Text style={styles.price}>{priceText}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  driverBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1,
  },
  driverText: {
    flex: 1,
  },
  driver: {
    ...typography.bodyBold,
    color: colors.text,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  rating: {
    ...typography.labelMd,
    color: colors.textSecondary,
  },
  routeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  routeDots: {
    alignItems: "center",
    width: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  routeLine: {
    width: 2,
    height: 18,
    backgroundColor: colors.borderStrong,
    marginVertical: 3,
  },
  routeText: {
    flex: 1,
    gap: spacing.md,
  },
  location: {
    ...typography.bodyLg,
    color: colors.text,
  },
  metaRow: {
    flexDirection: "row",
    gap: spacing.lg,
    flexWrap: "wrap",
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaText: {
    ...typography.bodyMd,
    color: colors.textSecondary,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    flex: 1,
  },
  price: {
    ...typography.headlineSm,
    color: colors.primary,
  },
});
