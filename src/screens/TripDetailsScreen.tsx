import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  Linking,
  Switch,
  ActivityIndicator,
} from "react-native";
import { useEffect, useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import dayjs from "dayjs";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../types/navigation";
import { colors, radii, shadows, spacing, typography } from "../theme";
import { useAppContext } from "../store/useAppContext";
import { useTranslation } from "react-i18next";
import { alert } from "../utils/alert";
import Avatar from "../components/ui/Avatar";
import Button from "../components/ui/Button";
import Chip from "../components/ui/Chip";
import RecurringBadge from "../components/RecurringBadge";
import { getTripPrimaryDateTime } from "../utils/tripTime";
import {
  getNextTripOccurrence,
  getRecurringDaysLabel,
  isRecurringTrip,
  toDateKey,
} from "../utils/recurring";
import {
  isSupabaseTripId,
  useCancelNextTripOccurrence,
  useCancelRecurringTrip,
  useCancelTrip,
  useTripDetails,
} from "../hooks/useTrips";
import {
  useCancelSeatRequest,
  useRequestSeat,
  useRespondToRequest,
  useTripRequests,
} from "../hooks/useRequests";
import {
  useCancelRecurringBooking,
  useRecurringBookings,
} from "../hooks/useRecurringBookings";
import {
  isTripActionable,
  isTripCompleted,
  isTripRequestWindowOpen,
} from "../utils/tripAvailability";
import type { SeatRequest } from "../types/request";

type Props = NativeStackScreenProps<RootStackParamList, "TripDetails">;

type StatusTone = "info" | "success" | "warning" | "danger";

export default function TripDetailsScreen({ navigation, route }: Props) {
  const { tripId } = route.params ?? {};
  const {
    trips,
    requestSeat,
    cancelRequest,
    requests,
    isGuest,
    currentUser,
    cancelTrip: cancelLocalTrip,
    cancelNextTripOccurrence: cancelNextLocalTripOccurrence,
    cancelRecurringTrip: cancelLocalRecurringTrip,
  } = useAppContext();
  const { t } = useTranslation();
  const [repeatRecurring, setRepeatRecurring] = useState(true);
  const [now, setNow] = useState(() => dayjs());

  useEffect(() => {
    const intervalId = setInterval(() => setNow(dayjs()), 30000);
    return () => clearInterval(intervalId);
  }, []);

  const tripDetailsQuery = useTripDetails(tripId);
  const tripRequestsQuery = useTripRequests(tripId);
  const requestSeatMutation = useRequestSeat();
  const cancelSeatRequestMutation = useCancelSeatRequest();
  const respondToRequestMutation = useRespondToRequest();
  const cancelTripMutation = useCancelTrip();
  const cancelNextOccurrenceMutation = useCancelNextTripOccurrence();
  const cancelRecurringTripMutation = useCancelRecurringTrip();
  const recurringBookingsQuery = useRecurringBookings();
  const cancelRecurringBookingMutation = useCancelRecurringBooking();
  const localTrip = trips.find((tr) => tr.id === tripId);
  // Adaptador temporal de migracion: viajes UUID usan Supabase/RPC;
  // viajes mock/locales siguen en AppContext para guest y demos.
  const isRealTrip = tripDetailsQuery.enabled && isSupabaseTripId(tripId);
  const trip = tripDetailsQuery.trip ?? localTrip;
  const isOwnTrip = !!currentUser && trip?.driverId === currentUser.id;
  const tripIsRecurring = trip ? isRecurringTrip(trip) : false;
  const tripIsCancelled = trip?.status === "cancelled";
  const tripIsCompleted = trip ? isTripCompleted(trip, now) : false;
  const tripCanBeCancelled = trip ? isTripActionable(trip, now) : false;
  const requestWindowOpen = trip ? isTripRequestWindowOpen(trip, now) : false;
  const requestSource = isRealTrip ? tripRequestsQuery.requests : requests;

  const myActiveRequest = currentUser
    ? requestSource.find(
        (r) =>
          r.tripId === tripId &&
          r.requesterId === currentUser.id &&
          (r.status === "pending" || r.status === "accepted"),
      )
    : undefined;
  const myLatestRequest = currentUser
    ? [...requestSource]
        .reverse()
        .find((r) => r.tripId === tripId && r.requesterId === currentUser.id)
    : undefined;
  const incomingTripRequests =
    isRealTrip && currentUser && isOwnTrip
      ? requestSource.filter((request) => request.driverId === currentUser.id)
      : [];
  const activeRecurringBooking =
    isRealTrip && tripIsRecurring && currentUser && !isOwnTrip
      ? recurringBookingsQuery.bookings.find(
          (booking) => booking.tripId === tripId && booking.active,
        )
      : undefined;

  const noSeats = (trip?.seatsAvailable ?? 0) === 0;
  const canRequest =
    !myActiveRequest &&
    !noSeats &&
    !isGuest &&
    !isOwnTrip &&
    !!trip &&
    isTripActionable(trip, now) &&
    requestWindowOpen;

  const handleRequestSeat = async () => {
    if (isGuest) {
      alert.toast.info(t("tripDetails.loginToRequest"));
      return;
    }

    if (isRealTrip) {
      try {
        await requestSeatMutation.mutateAsync({
          tripId,
          repeatRecurring: tripIsRecurring && repeatRecurring,
        });
        alert.toast.success(t("tripDetails.validation.requestSent"));
      } catch {
        alert.toast.error(t("tripDetails.requestError"));
      }
      return;
    }

    requestSeat(tripId, {
      repeatRecurring: tripIsRecurring && repeatRecurring,
    });
    alert.toast.success(t("tripDetails.validation.requestSent"));
  };

  const handleCancel = () => {
    if (!myActiveRequest) return;
    if (!tripCanBeCancelled) return;
    alert.confirm(
      t("tripDetails.confirmCancel.title"),
      t("tripDetails.confirmCancel.body"),
      async () => {
        if (isRealTrip) {
          try {
            await cancelSeatRequestMutation.mutateAsync(myActiveRequest.id);
            alert.toast.success(t("tripDetails.requestCancelled"));
          } catch {
            alert.toast.error(t("tripDetails.cancelRequestError"));
          }
          return;
        }

        cancelRequest(myActiveRequest.id);
        alert.toast.success(t("tripDetails.requestCancelled"));
      },
    );
  };

  const handleRespondToRealRequest = async (
    request: SeatRequest,
    status: "accepted" | "rejected",
  ) => {
    try {
      await respondToRequestMutation.mutateAsync({
        requestId: request.id,
        status,
      });
      alert.toast.success(
        status === "accepted"
          ? t("tripDetails.requestAccepted")
          : t("tripDetails.requestRejected"),
      );
    } catch {
      alert.toast.error(t("tripDetails.respondRequestError"));
    }
  };

  const handleCancelTrip = () => {
    if (!trip || !tripCanBeCancelled) return;
    alert.confirm(
      t("tripDetails.cancelTripConfirm.title"),
      t("tripDetails.cancelTripConfirm.body"),
      async () => {
        if (isRealTrip) {
          try {
            await cancelTripMutation.mutateAsync(trip.id);
            alert.toast.success(t("tripDetails.cancelTripSuccess"));
          } catch {
            alert.toast.error(t("tripDetails.cancelTripError"));
          }
          return;
        }

        cancelLocalTrip(trip.id);
        alert.toast.success(t("tripDetails.cancelTripSuccess"));
      },
    );
  };

  const handleCancelNextOccurrence = () => {
    if (!trip || !tripCanBeCancelled || !nextOccurrence) return;
    const occurrenceDate = toDateKey(nextOccurrence.toDate());
    alert.confirm(
      t("tripDetails.cancelNextOccurrenceConfirm.title"),
      t("tripDetails.cancelNextOccurrenceConfirm.body"),
      async () => {
        if (isRealTrip) {
          try {
            await cancelNextOccurrenceMutation.mutateAsync({
              tripId: trip.id,
              occurrenceDate,
            });
            alert.toast.success(t("tripDetails.cancelNextOccurrenceSuccess"));
          } catch {
            alert.toast.error(t("tripDetails.cancelNextOccurrenceError"));
          }
          return;
        }

        cancelNextLocalTripOccurrence(trip.id);
        alert.toast.success(t("tripDetails.cancelNextOccurrenceSuccess"));
      },
    );
  };

  const handleCancelRecurringTrip = () => {
    if (!trip || !tripCanBeCancelled) return;
    alert.confirm(
      t("tripDetails.cancelRecurringConfirm.title"),
      t("tripDetails.cancelRecurringConfirm.body"),
      async () => {
        if (isRealTrip) {
          try {
            await cancelRecurringTripMutation.mutateAsync(trip.id);
            alert.toast.success(t("tripDetails.cancelRecurringSuccess"));
          } catch {
            alert.toast.error(t("tripDetails.cancelRecurringError"));
          }
          return;
        }

        cancelLocalRecurringTrip(trip.id);
        alert.toast.success(t("tripDetails.cancelRecurringSuccess"));
      },
    );
  };

  const handleCancelRecurringBooking = () => {
    if (!activeRecurringBooking) return;

    alert.confirm(
      t("activity.cancelRecurringBookingConfirm.title"),
      t("activity.cancelRecurringBookingConfirm.body"),
      async () => {
        try {
          await cancelRecurringBookingMutation.mutateAsync(
            activeRecurringBooking.id,
          );
          await recurringBookingsQuery.refetch();
          alert.toast.success(t("activity.cancelRecurringBookingSuccess"));
        } catch {
          alert.toast.error(t("activity.cancelRecurringBookingError"));
        }
      },
    );
  };

  const seatsTone = (seats: number) => {
    if (seats >= 3) return colors.primary;
    if (seats >= 1) return colors.accentDark;
    return colors.errorText;
  };

  const getRequestStatusText = (status: SeatRequest["status"]) => {
    switch (status) {
      case "pending":
        return t("inbox.statusPending");
      case "accepted":
        return t("inbox.statusAccepted");
      case "rejected":
        return t("inbox.statusRejected");
      case "cancelled":
        return t("inbox.statusCancelled");
    }
  };

  const statusBanner: { text: string; tone: StatusTone } | null = (() => {
    if (tripIsCancelled)
      return { text: t("tripDetails.statusCancelled"), tone: "danger" };
    if (tripIsCompleted)
      return { text: t("tripDetails.statusCompleted"), tone: "success" };
    if (!myLatestRequest) return null;
    if (myLatestRequest.status === "pending")
      return { text: t("tripDetails.statusBanner.pending"), tone: "warning" };
    if (myLatestRequest.status === "accepted")
      return { text: t("tripDetails.statusBanner.accepted"), tone: "success" };
    if (myLatestRequest.status === "rejected")
      return { text: t("tripDetails.statusBanner.rejected"), tone: "danger" };
    return null;
  })();

  const priceText =
    trip && trip.price === 0
      ? t("tripDetails.free")
      : trip
        ? `${trip.price.toFixed(2).replace(".", ",")} €`
        : "";
  const primaryDateTime = trip ? getTripPrimaryDateTime(trip) : null;
  const originTime = trip
    ? new Date(trip.departureTime).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  const destinationTime = trip
    ? new Date(trip.endTime).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  const nextOccurrence = trip ? getNextTripOccurrence(trip, now) : null;
  const nextOccurrenceDate = nextOccurrence
    ? nextOccurrence.format("DD MMM YYYY")
    : "";

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.backButtonPressed,
          ]}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={t("common.back-no-arrow")}
        >
          <Ionicons name="chevron-back" size={22} color={colors.primary} />
          <Text style={styles.backText}>{t("common.back-no-arrow")}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {isRealTrip && tripDetailsQuery.loading ? (
          <View style={styles.empty}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.emptyText}>{t("tripDetails.loading")}</Text>
          </View>
        ) : isRealTrip && tripDetailsQuery.error ? (
          <View style={styles.empty}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name="warning-outline"
                size={32}
                color={colors.textMuted}
              />
            </View>
            <Text style={styles.emptyTitle}>
              {t("tripDetails.loadErrorTitle")}
            </Text>
            <Text style={styles.emptyText}>
              {t("tripDetails.loadErrorMessage")}
            </Text>
          </View>
        ) : !trip ? (
          <View style={styles.empty}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name="document-text-outline"
                size={32}
                color={colors.textMuted}
              />
            </View>
            <Text style={styles.emptyTitle}>
              {t("tripDetails.notFoundTitle")}
            </Text>
            <Text style={styles.emptyText}>
              {t("tripDetails.notFoundMessage")}
            </Text>
          </View>
        ) : (
          <>
            {/* Driver card — avatar + nombre + rating + dirección del viaje */}
            <View style={styles.driverCard}>
              <Avatar name={trip.driverName} size={64} />
              <View style={styles.driverInfo}>
                <Text style={styles.driverName} numberOfLines={1}>
                  {trip.driverName}
                </Text>
                <Text style={styles.driverRoleLabel}>
                  {t("tripDetails.driverRoleLabel")}
                </Text>
                <View style={styles.driverRatingRow}>
                  <Ionicons name="star" size={14} color={colors.accent} />
                  <Text style={styles.driverRating}>
                    {trip.driverRating.toFixed(1)}
                  </Text>
                </View>
              </View>
              <Chip
                label={
                  trip.direction === "ida"
                    ? t("tripDetails.directionIda")
                    : t("tripDetails.directionVuelta")
                }
                tone={trip.direction === "ida" ? "info" : "warning"}
              />
            </View>

            {statusBanner && (
              <View
                style={[styles.statusBanner, bannerStyles[statusBanner.tone]]}
              >
                <Ionicons
                  name={bannerIcons[statusBanner.tone]}
                  size={18}
                  color={bannerTextColors[statusBanner.tone]}
                />
                <Text
                  style={[
                    styles.statusBannerText,
                    { color: bannerTextColors[statusBanner.tone] },
                  ]}
                >
                  {statusBanner.text}
                </Text>
              </View>
            )}

            {tripIsRecurring && (
              <View style={styles.recurringPanel}>
                <View style={styles.recurringPanelIcon}>
                  <Ionicons
                    name="repeat-outline"
                    size={22}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.recurringPanelText}>
                  <Text style={styles.recurringPanelTitle}>
                    {t("recurring.title")}
                  </Text>
                  <Text style={styles.recurringPanelSub}>
                    {t("tripDetails.recurringSummary", {
                      days: getRecurringDaysLabel(t, trip.recurringDays ?? []),
                    })}
                  </Text>
                  {nextOccurrenceDate ? (
                    <Text style={styles.recurringPanelSub}>
                      {t("tripDetails.nextOccurrence", {
                        date: nextOccurrenceDate,
                      })}
                    </Text>
                  ) : null}
                </View>
                <RecurringBadge days={trip.recurringDays} />
              </View>
            )}

            {activeRecurringBooking ? (
              <View style={styles.activeBookingPanel}>
                <View style={styles.activeBookingIcon}>
                  <Ionicons
                    name="checkmark-circle"
                    size={22}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.activeBookingText}>
                  <Text style={styles.activeBookingTitle}>
                    {t("tripDetails.activeRecurringBooking")}
                  </Text>
                  <Text style={styles.activeBookingSub}>
                    {t("activity.recurringBookingSummary", {
                      days: getRecurringDaysLabel(
                        t,
                        activeRecurringBooking.days,
                      ),
                    })}
                  </Text>
                </View>
                <Button
                  label={t("activity.cancelRecurringBooking")}
                  icon="close-circle-outline"
                  onPress={handleCancelRecurringBooking}
                  variant="secondary"
                  size="md"
                  fullWidth={false}
                  loading={cancelRecurringBookingMutation.isPending}
                />
              </View>
            ) : null}

            {/* Card: Ruta */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>
                {t("tripDetails.routeLabel")}
              </Text>
              <View style={styles.routeRow}>
                <View style={styles.routeDots}>
                  <View
                    style={[styles.dot, { backgroundColor: colors.primary }]}
                  />
                  <View style={styles.routeLine} />
                  <View
                    style={[styles.dot, { backgroundColor: colors.accent }]}
                  />
                </View>
                <View style={styles.routeText}>
                  <View style={styles.locationLine}>
                    <Text style={styles.location}>{trip.origin}</Text>
                    <Text style={styles.routeTime}>{originTime}</Text>
                  </View>
                  <View style={styles.locationLine}>
                    <Text style={styles.location}>{trip.destination}</Text>
                    <Text style={styles.routeTime}>{destinationTime}</Text>
                  </View>
                </View>
              </View>

              {(trip.destinationShareLink || trip.originShareLink) && (
                <View style={styles.locationActions}>
                  {trip.originShareLink ? (
                    <Pressable
                      style={({ pressed }) => [
                        styles.locationBtn,
                        pressed && styles.locationBtnPressed,
                      ]}
                      onPress={() => Linking.openURL(trip.originShareLink!)}
                      accessibilityRole="button"
                    >
                      <Ionicons
                        name="navigate-outline"
                        size={14}
                        color={colors.primary}
                      />
                      <Text style={styles.locationBtnText} numberOfLines={1}>
                        {t("createTrip.originLabel")}
                      </Text>
                    </Pressable>
                  ) : null}
                  {trip.destinationShareLink ? (
                    <Pressable
                      style={({ pressed }) => [
                        styles.locationBtn,
                        pressed && styles.locationBtnPressed,
                      ]}
                      onPress={() =>
                        Linking.openURL(trip.destinationShareLink!)
                      }
                      accessibilityRole="button"
                    >
                      <Ionicons
                        name="location-outline"
                        size={14}
                        color={colors.primary}
                      />
                      <Text style={styles.locationBtnText} numberOfLines={1}>
                        {t("tripDetails.openLocation")}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              )}
            </View>

            {/* Card: Detalles */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>
                {t("tripDetails.detailsLabel")}
              </Text>
              <View style={styles.detailRow}>
                <View style={styles.detailIcon}>
                  <Ionicons
                    name="calendar-outline"
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.detailText}>
                  <Text style={styles.detailValue}>
                    {dayjs(primaryDateTime!).format("DD MMM YYYY")}
                  </Text>
                  {tripIsRecurring ? (
                    <Text style={styles.detailSub}>
                      {getRecurringDaysLabel(t, trip.recurringDays ?? [])}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.detailRow}>
                <View style={styles.detailIcon}>
                  <Ionicons
                    name="people-outline"
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.detailText}>
                  <Text style={styles.detailValue}>
                    {t("tripDetails.seats")}
                  </Text>
                  <Text
                    style={[
                      styles.detailSub,
                      {
                        color: seatsTone(trip.seatsAvailable),
                        fontWeight: "600",
                      },
                    ]}
                  >
                    {t("tripDetails.seatsRatio", {
                      available: trip.seatsAvailable,
                      total: trip.totalSeats,
                    })}
                  </Text>
                </View>
              </View>

              <View style={styles.detailRow}>
                <View style={styles.detailIcon}>
                  <Ionicons
                    name="hourglass-outline"
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.detailText}>
                  <Text style={styles.detailSub}>
                    {t("tripDetails.requestWindow", {
                      minutes: trip.requestWindowMinutes,
                    })}
                  </Text>
                </View>
              </View>
            </View>

            {/* Card: Vehículo (opcional) */}
            {trip.vehicle && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>
                  {t("tripDetails.vehicleLabel")}
                </Text>
                <View style={styles.vehicleRow}>
                  <View style={styles.vehicleIconCircle}>
                    <Ionicons
                      name="car-sport"
                      size={26}
                      color={colors.primary}
                    />
                  </View>
                  <View style={styles.vehicleInfo}>
                    <Text style={styles.vehicleModel}>
                      {trip.vehicle.model}
                    </Text>
                    <Text style={styles.vehicleSub}>
                      {[trip.vehicle.color, trip.vehicle.plate]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                    {trip.vehicle.isEcoFriendly && (
                      <View style={styles.ecoChip}>
                        <Ionicons
                          name="leaf-outline"
                          size={12}
                          color={colors.primaryDark}
                        />
                        <Text style={styles.ecoText}>
                          {t("tripDetails.ecoFriendly")}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            )}

            {/* Card: Preferencias */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>
                {t("tripDetails.preferencesLabel")}
              </Text>
              <View style={styles.prefsRow}>
                <Chip
                  label={
                    trip.preferences.music
                      ? t("tripDetails.musicYes")
                      : t("tripDetails.musicNo")
                  }
                  icon="musical-notes-outline"
                  tone={trip.preferences.music ? "success" : "neutral"}
                />
                <Chip
                  label={
                    trip.preferences.smoking
                      ? t("tripDetails.smokingYes")
                      : t("tripDetails.smokingNo")
                  }
                  icon="flame-outline"
                  tone={trip.preferences.smoking ? "warning" : "neutral"}
                />
                <Chip
                  label={
                    trip.preferences.pets
                      ? t("tripDetails.petsYes")
                      : t("tripDetails.petsNo")
                  }
                  icon="paw-outline"
                  tone={trip.preferences.pets ? "success" : "neutral"}
                />
              </View>
              {trip.jamLink ? (
                <Pressable
                  style={({ pressed }) => [
                    styles.jamButton,
                    pressed && styles.jamButtonPressed,
                  ]}
                  onPress={() => Linking.openURL(trip.jamLink!)}
                  accessibilityRole="button"
                >
                  <Ionicons name="link" size={16} color={colors.primary} />
                  <Text style={styles.jamLinkText}>
                    {t("tripDetails.jamLink")}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {isOwnTrip && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>
                  {t("tripDetails.driverActions")}
                </Text>
                {!tripCanBeCancelled ? (
                  <Chip
                    label={
                      tripIsCompleted
                        ? t("tripDetails.statusCompleted")
                        : t("tripDetails.statusCancelled")
                    }
                    tone={tripIsCompleted ? "success" : "danger"}
                    icon={tripIsCompleted ? "checkmark-circle" : "close-circle"}
                  />
                ) : tripIsRecurring ? (
                  <>
                    <Button
                      label={t("tripDetails.cancelNextOccurrence")}
                      icon="calendar-clear-outline"
                      onPress={handleCancelNextOccurrence}
                      variant="secondary"
                      size="md"
                      loading={cancelNextOccurrenceMutation.isPending}
                      disabled={isRealTrip && !nextOccurrence}
                    />
                    <Button
                      label={t("tripDetails.cancelRecurring")}
                      icon="repeat-outline"
                      onPress={handleCancelRecurringTrip}
                      variant="destructive"
                      size="md"
                      loading={cancelRecurringTripMutation.isPending}
                    />
                  </>
                ) : (
                  <Button
                    label={t("tripDetails.cancelTrip")}
                    icon="trash-outline"
                    onPress={handleCancelTrip}
                    variant="destructive"
                    size="md"
                    loading={cancelTripMutation.isPending}
                  />
                )}
                {tripIsRecurring && nextOccurrence ? (
                  <Text style={styles.detailSub}>
                    {trip.cancelledOccurrenceDates?.includes(
                      toDateKey(nextOccurrence.toDate()),
                    )
                      ? t("tripDetails.nextOccurrenceCancelled")
                      : t("tripDetails.nextOccurrenceActive")}
                  </Text>
                ) : null}
              </View>
            )}

            {isOwnTrip && isRealTrip ? (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>
                  {t("inbox.receivedSection")}
                </Text>
                {tripRequestsQuery.loading ? (
                  <View style={styles.inlineState}>
                    <ActivityIndicator color={colors.primary} />
                    <Text style={styles.detailSub}>
                      {t("activity.loading")}
                    </Text>
                  </View>
                ) : incomingTripRequests.length === 0 ? (
                  <Text style={styles.detailSub}>{t("inbox.emptyReceived")}</Text>
                ) : (
                  incomingTripRequests.map((request) => (
                    <View key={request.id} style={styles.tripRequestCard}>
                      <View style={styles.tripRequestHeader}>
                        <Text style={styles.tripRequestName}>
                          {request.requesterName}
                        </Text>
                        <Chip
                          label={getRequestStatusText(request.status)}
                          tone={
                            request.status === "accepted"
                              ? "success"
                              : request.status === "pending"
                                ? "warning"
                                : request.status === "rejected"
                                  ? "danger"
                                  : "neutral"
                          }
                        />
                      </View>
                      <Text style={styles.detailSub}>
                        {dayjs(request.occurrenceDate).format(
                          "DD MMM YYYY HH:mm",
                        )}
                      </Text>
                      {request.status === "pending" && tripCanBeCancelled ? (
                        <View style={styles.requestActions}>
                          <Button
                            label={t("inbox.acceptButton")}
                            icon="checkmark"
                            onPress={() =>
                              handleRespondToRealRequest(request, "accepted")
                            }
                            variant="primary"
                            size="md"
                            fullWidth={false}
                            loading={respondToRequestMutation.isPending}
                          />
                          <Button
                            label={t("inbox.rejectButton")}
                            icon="close"
                            onPress={() =>
                              handleRespondToRealRequest(request, "rejected")
                            }
                            variant="destructive"
                            size="md"
                            fullWidth={false}
                            loading={respondToRequestMutation.isPending}
                          />
                        </View>
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Sticky bottom CTA bar (sólo si hay trip y no es own) */}
      {trip && !isOwnTrip && isTripActionable(trip, now) && (
        <SafeAreaView edges={["bottom"]} style={styles.stickyBar}>
          {tripIsRecurring && canRequest ? (
            <View style={styles.repeatOption}>
              <View style={styles.repeatOptionText}>
                <Text style={styles.repeatOptionTitle}>
                  {t("tripDetails.repeatRecurring")}
                </Text>
                <Text style={styles.repeatOptionSub}>
                  {t("tripDetails.repeatRecurringHint")}
                </Text>
              </View>
              <Switch
                value={repeatRecurring}
                onValueChange={setRepeatRecurring}
                trackColor={{
                  false: colors.border,
                  true: colors.primary,
                }}
                thumbColor={colors.surface}
              />
            </View>
          ) : null}
          <View style={styles.stickyBarRow}>
            <View style={styles.priceBlock}>
              <Text style={styles.priceLabel}>{t("tripDetails.shareLabel")}</Text>
              <View style={styles.priceRow}>
                <Text style={styles.priceText}>{priceText}</Text>
                {trip.price > 0 && (
                  <Text style={styles.priceUnit}>{t("tripDetails.perSeat")}</Text>
                )}
              </View>
            </View>
            {myActiveRequest ? (
              <Button
                label={t("tripDetails.cancelRequest")}
                icon="close-circle-outline"
                onPress={handleCancel}
                variant="destructive"
                size="lg"
                loading={cancelSeatRequestMutation.isPending}
                fullWidth={false}
                style={styles.ctaButton}
              />
            ) : (
              <Button
                label={
                  isGuest
                    ? t("tripDetails.loginToRequestShort")
                    : noSeats
                    ? t("tripDetails.noSeats")
                    : t("tripDetails.requestSeat")
                }
                icon={noSeats ? "ban-outline" : "hand-right-outline"}
                onPress={handleRequestSeat}
                variant="primary"
                size="lg"
                disabled={!canRequest}
                loading={requestSeatMutation.isPending}
                fullWidth={false}
                style={styles.ctaButton}
              />
            )}
          </View>
        </SafeAreaView>
      )}
    </SafeAreaView>
  );
}

const bannerStyles = {
  info: { backgroundColor: colors.primarySoft },
  success: { backgroundColor: colors.successLight },
  warning: { backgroundColor: colors.warningLight },
  danger: { backgroundColor: colors.errorLight },
} as const;

const bannerTextColors = {
  info: colors.primaryDark,
  success: colors.primaryDark,
  warning: colors.accentDark,
  danger: colors.errorText,
} as const;

const bannerIcons = {
  info: "information-circle" as const,
  success: "checkmark-circle" as const,
  warning: "time" as const,
  danger: "close-circle" as const,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    alignSelf: "flex-start",
  },
  backButtonPressed: {
    opacity: 0.6,
  },
  backText: {
    ...typography.bodyLg,
    color: colors.primary,
    fontWeight: "600",
  },
  content: {
    flexGrow: 1,
    padding: spacing.screen,
    paddingBottom: 240, // espacio para sticky bar + toggle recurrente
    gap: spacing.md,
  },
  empty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: spacing.xxl,
    gap: spacing.md,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    ...typography.headlineSm,
    color: colors.text,
    textAlign: "center",
  },
  emptyText: {
    ...typography.bodyMd,
    color: colors.textMuted,
    textAlign: "center",
  },
  driverCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.e1,
  },
  driverInfo: {
    flex: 1,
  },
  driverName: {
    ...typography.headlineSm,
    color: colors.text,
  },
  driverRoleLabel: {
    ...typography.labelSm,
    color: colors.textSecondary,
    marginTop: 2,
    textTransform: "uppercase",
  },
  driverRatingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  driverRating: {
    ...typography.bodyMd,
    color: colors.textSecondary,
  },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radii.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  statusBannerText: {
    ...typography.bodyMd,
    fontWeight: "600",
    flex: 1,
  },
  recurringPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.primaryLight,
  },
  recurringPanelIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  recurringPanelText: {
    flex: 1,
    gap: 2,
  },
  recurringPanelTitle: {
    ...typography.bodyLg,
    color: colors.primaryDark,
    fontWeight: "700",
  },
  recurringPanelSub: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  activeBookingPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.successLight,
    borderRadius: radii.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.primaryLight,
  },
  activeBookingIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  activeBookingText: {
    flex: 1,
    gap: 2,
  },
  activeBookingTitle: {
    ...typography.bodyLg,
    color: colors.primaryDark,
    fontWeight: "700",
  },
  activeBookingSub: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
    ...shadows.e1,
  },
  sectionLabel: {
    ...typography.labelMd,
    color: colors.textSecondary,
    textTransform: "uppercase",
    marginBottom: 2,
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
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  routeLine: {
    width: 2,
    height: 24,
    backgroundColor: colors.borderStrong,
    marginVertical: 3,
  },
  routeText: {
    flex: 1,
    gap: spacing.md,
  },
  locationLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  location: {
    ...typography.bodyLg,
    color: colors.text,
    flex: 1,
  },
  routeTime: {
    ...typography.labelMd,
    color: colors.primaryDark,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    overflow: "hidden",
  },
  locationActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  locationBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.full,
  },
  locationBtnPressed: {
    opacity: 0.75,
  },
  locationBtnText: {
    ...typography.labelMd,
    color: colors.primaryDark,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  detailIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  detailText: {
    flex: 1,
  },
  detailValue: {
    ...typography.bodyLg,
    color: colors.text,
  },
  detailSub: {
    ...typography.bodyMd,
    color: colors.textSecondary,
  },
  vehicleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  vehicleIconCircle: {
    width: 56,
    height: 56,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  vehicleInfo: {
    flex: 1,
    gap: 2,
  },
  vehicleModel: {
    ...typography.bodyLg,
    color: colors.text,
    fontWeight: "600",
  },
  vehicleSub: {
    ...typography.bodyMd,
    color: colors.textSecondary,
  },
  ecoChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.full,
    marginTop: 4,
  },
  ecoText: {
    ...typography.labelSm,
    color: colors.primaryDark,
    fontWeight: "700",
  },
  prefsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  inlineState: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  tripRequestCard: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  tripRequestHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  tripRequestName: {
    ...typography.bodyLg,
    color: colors.text,
    fontWeight: "600",
    flex: 1,
  },
  requestActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  jamButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.xs,
    alignSelf: "flex-start",
  },
  jamButtonPressed: {
    opacity: 0.7,
  },
  jamLinkText: {
    ...typography.labelMd,
    color: colors.primary,
    textDecorationLine: "underline",
  },
  ownTripBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.xl,
    padding: spacing.md,
  },
  ownTripText: {
    flex: 1,
  },
  ownTripTitle: {
    ...typography.bodyMd,
    color: colors.primaryDark,
    fontWeight: "600",
  },
  ownTripSubtitle: {
    ...typography.bodySm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  stickyBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    gap: spacing.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    ...shadows.e3,
  },
  stickyBarRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  repeatOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  repeatOptionText: {
    flex: 1,
  },
  repeatOptionTitle: {
    ...typography.bodyMd,
    color: colors.primaryDark,
    fontWeight: "700",
  },
  repeatOptionSub: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  priceBlock: {
    flex: 1,
  },
  priceLabel: {
    ...typography.labelSm,
    color: colors.textMuted,
    textTransform: "uppercase",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
  },
  priceText: {
    ...typography.display,
    fontSize: 28,
    color: colors.primary,
  },
  priceUnit: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  ctaButton: {
    paddingHorizontal: spacing.lg,
  },
});
