import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import dayjs from "dayjs";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { colors, radii, shadows, spacing, typography } from "../theme";
import { useAppContext } from "../store/useAppContext";
import { SeatRequest } from "../types/request";
import type {
  ActivityHistoryTrip,
  SeatRequestWithTrip,
} from "../services/supabase/requests";
import { useTranslation } from "react-i18next";
import { alert } from "../utils/alert";
import Button from "../components/ui/Button";
import Chip from "../components/ui/Chip";
import RatingModal from "../components/RatingModal";
import RecurringBadge from "../components/RecurringBadge";
import { getTripPrimaryDateTime } from "../utils/tripTime";
import {
  getNextTripOccurrence,
  getRecurringDaysLabel,
  isRecurringTrip,
} from "../utils/recurring";
import { useAuthContext } from "../store/useAuthContext";
import {
  useActivityHistory,
  useCancelSeatRequest,
  useIncomingRequests,
  useOutgoingRequests,
  useRespondToRequest,
} from "../hooks/useRequests";
import { useAddTripRating, usePendingRatings } from "../hooks/useRatings";
import {
  useCancelRecurringBooking,
  useRecurringBookings,
} from "../hooks/useRecurringBookings";
import { useCancelRecurringTrip, useDriverTrips } from "../hooks/useTrips";
import { isTripActionable, isTripCompleted } from "../utils/tripAvailability";
import type { Trip } from "../types/trip";
import type { RecurringBooking } from "../types/recurring";
import type { RecurringBookingWithTrip } from "../services/supabase/recurring";

type ActivityRecurringBooking = RecurringBooking | RecurringBookingWithTrip;
type ActivityRecurringItem =
  | {
      id: string;
      kind: "booking";
      booking: ActivityRecurringBooking;
      trip?: Trip;
      days: RecurringBooking["days"];
    }
  | {
      id: string;
      kind: "driver-trip";
      trip: Trip;
      days: NonNullable<Trip["recurringDays"]>;
    };

type StatusTone = "neutral" | "success" | "warning" | "danger" | "info";

export default function ActivityScreen() {
  const {
    currentUser,
    isGuest,
    trips,
    getRequestsForDriver,
    getRequestsForUser,
    respondToRequest,
    getRecurringBookingsForUser,
    cancelRecurringBooking,
    cancelRecurringTrip: cancelLocalRecurringTrip,
  } = useAppContext();
  const { session, profile } = useAuthContext();
  const navigation = useNavigation();
  const { t, i18n } = useTranslation();
  const [queueIndex, setQueueIndex] = useState(0);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const incomingRequestsQuery = useIncomingRequests();
  const outgoingRequestsQuery = useOutgoingRequests();
  const activityHistoryQuery = useActivityHistory();
  const driverTripsQuery = useDriverTrips();
  const pendingRatingsQuery = usePendingRatings();
  const recurringBookingsQuery = useRecurringBookings();
  const refetchIncomingRequests = incomingRequestsQuery.refetch;
  const refetchOutgoingRequests = outgoingRequestsQuery.refetch;
  const refetchActivityHistory = activityHistoryQuery.refetch;
  const refetchDriverTrips = driverTripsQuery.refetch;
  const refetchPendingRatings = pendingRatingsQuery.refetch;
  const refetchRecurringBookings = recurringBookingsQuery.refetch;
  const respondToRequestMutation = useRespondToRequest();
  const cancelSeatRequestMutation = useCancelSeatRequest();
  const addTripRatingMutation = useAddTripRating();
  const cancelRecurringBookingMutation = useCancelRecurringBooking();
  const cancelRecurringTripMutation = useCancelRecurringTrip();
  const usesRealActivity = !!session && !!profile && !isGuest;

  const myTrips = usesRealActivity
    ? driverTripsQuery.trips
    : trips.filter((trip) => trip.driverId === currentUser?.id);
  const activePendingRating = usesRealActivity
    ? pendingRatingsQuery.ratings[queueIndex]
    : null;

  useFocusEffect(
    useCallback(() => {
      if (!usesRealActivity) return;

      void refetchIncomingRequests();
      void refetchOutgoingRequests();
      void refetchDriverTrips();
      void refetchPendingRatings();
      void refetchRecurringBookings();
      if (historyExpanded) {
        void refetchActivityHistory();
      }
      setQueueIndex(0);
    }, [
      historyExpanded,
      refetchActivityHistory,
      refetchDriverTrips,
      refetchIncomingRequests,
      refetchOutgoingRequests,
      refetchPendingRatings,
      refetchRecurringBookings,
      usesRealActivity,
    ]),
  );

  if (isGuest || !currentUser) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.header}>
          <Text style={styles.title}>{t("inbox.title")}</Text>
        </View>
        <View style={styles.emptyState}>
          <View style={styles.emptyIconCircle}>
            <Ionicons
              name="lock-closed-outline"
              size={32}
              color={colors.textMuted}
            />
          </View>
          <Text style={styles.emptyText}>{t("inbox.guestEmpty")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const incomingRequests = usesRealActivity
    ? incomingRequestsQuery.requests
    : getRequestsForDriver(currentUser.id);
  const outgoingRequests = usesRealActivity
    ? outgoingRequestsQuery.requests
    : getRequestsForUser(currentUser.id);
  const localRecurringBookings = getRecurringBookingsForUser(currentUser.id);
  const recurringBookings = usesRealActivity
    ? recurringBookingsQuery.bookings
    : localRecurringBookings;
  const requestsLoading =
    usesRealActivity &&
    (incomingRequestsQuery.loading ||
      outgoingRequestsQuery.loading ||
      driverTripsQuery.loading ||
      recurringBookingsQuery.loading);
  const requestsError =
    usesRealActivity &&
    (incomingRequestsQuery.error ||
      outgoingRequestsQuery.error ||
      driverTripsQuery.error ||
      recurringBookingsQuery.error);

  const getTripById = (tripId: string) => trips.find((tr) => tr.id === tripId);

  const getTripRoute = (tripId: string) => {
    const request = [...incomingRequests, ...outgoingRequests].find(
      (candidate) => candidate.tripId === tripId,
    ) as SeatRequestWithTrip | undefined;
    const trip = request?.trip ?? trips.find((tr) => tr.id === tripId);
    if (!trip) return t("inbox.tripNotFound");
    return `${trip.origin} → ${trip.destination}`;
  };

  const getDriverName = (tripId: string) => {
    const request = [...incomingRequests, ...outgoingRequests].find(
      (candidate) => candidate.tripId === tripId,
    ) as SeatRequestWithTrip | undefined;
    const trip = request?.trip ?? trips.find((tr) => tr.id === tripId);
    if (!trip) return "—";
    return trip.driverName;
  };

  const statusToTone = (status: string): StatusTone => {
    switch (status) {
      case "pending":
        return "warning";
      case "accepted":
        return "success";
      case "rejected":
        return "danger";
      case "cancelled":
        return "neutral";
      default:
        return "neutral";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "pending":
        return t("inbox.statusPending");
      case "accepted":
        return t("inbox.statusAccepted");
      case "rejected":
        return t("inbox.statusRejected");
      case "cancelled":
        return t("activity.outgoing.statusCancelled");
      default:
        return status;
    }
  };

  const getRequestStatusLabel = (
    request: SeatRequest,
    requestTrip?: SeatRequestWithTrip["trip"],
  ) => {
    if (request.status === "cancelled" && requestTrip?.status === "cancelled") {
      return t("activity.cancelledByTrip");
    }

    if (
      request.status === "accepted" &&
      requestTrip &&
      isTripCompleted(requestTrip)
    ) {
      return t("tripDetails.statusCompleted");
    }

    return getStatusText(request.status);
  };

  const openTripDetails = (tripId: string) => {
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate("TripDetails", { tripId });
    }
  };

  const getTripStatusLabel = (trip: Trip) => {
    if (trip.status === "cancelled") return t("tripDetails.statusCancelled");
    if (isTripCompleted(trip)) return t("tripDetails.statusCompleted");
    return t("tripDetails.statusActive");
  };

  const getTripStatusTone = (trip: Trip): StatusTone => {
    if (trip.status === "cancelled") return "danger";
    if (isTripCompleted(trip)) return "success";
    return "info";
  };

  const getBookingTrip = (
    booking: ActivityRecurringBooking,
  ): Trip | undefined => {
    const bookingWithTrip = booking as RecurringBookingWithTrip;
    return bookingWithTrip.trip ?? getTripById(booking.tripId);
  };

  const getVehicleText = (trip?: Trip) => {
    if (!trip?.vehicle) return null;
    return [trip.vehicle.model, trip.vehicle.color].filter(Boolean).join(" - ");
  };

  const getNextOccurrenceLabel = (trip?: Trip) => {
    if (!trip) return null;
    const nextOccurrence = getNextTripOccurrence(trip, dayjs());
    if (!nextOccurrence) return null;

    return nextOccurrence.locale(i18n.language).format("DD MMM YYYY");
  };

  const activeRecurringItems: ActivityRecurringItem[] = [
    ...recurringBookings.map((booking) => ({
      id: `booking-${booking.id}`,
      kind: "booking" as const,
      booking,
      trip: getBookingTrip(booking),
      days: booking.days,
    })),
    ...myTrips
      .filter((trip) => isRecurringTrip(trip) && trip.status === "active")
      .map((trip) => ({
        id: `driver-trip-${trip.id}`,
        kind: "driver-trip" as const,
        trip,
        days: trip.recurringDays ?? [],
      })),
  ];

  const handleCancelRecurringItem = (item: ActivityRecurringItem) => {
    alert.confirm(
      item.kind === "driver-trip"
        ? t("tripDetails.cancelRecurringConfirm.title")
        : t("activity.cancelRecurringBookingConfirm.title"),
      item.kind === "driver-trip"
        ? t("tripDetails.cancelRecurringConfirm.body")
        : t("activity.cancelRecurringBookingConfirm.body"),
      async () => {
        if (item.kind === "driver-trip") {
          if (usesRealActivity) {
            try {
              await cancelRecurringTripMutation.mutateAsync(item.trip.id);
              await refetchDriverTrips();
              alert.toast.success(t("tripDetails.cancelRecurringSuccess"));
            } catch {
              alert.toast.error(t("tripDetails.cancelRecurringError"));
            }
            return;
          }

          cancelLocalRecurringTrip(item.trip.id);
          alert.toast.success(t("tripDetails.cancelRecurringSuccess"));
          return;
        }

        if (usesRealActivity) {
          try {
            await cancelRecurringBookingMutation.mutateAsync(item.booking.id);
            await refetchRecurringBookings();
            alert.toast.success(t("activity.cancelRecurringBookingSuccess"));
          } catch {
            alert.toast.error(t("activity.cancelRecurringBookingError"));
          }
          return;
        }

        cancelRecurringBooking(item.booking.id);
        alert.toast.success(t("activity.cancelRecurringBookingSuccess"));
      },
    );
  };

  const handleAccept = async (request: SeatRequest) => {
    if (usesRealActivity) {
      try {
        await respondToRequestMutation.mutateAsync({
          requestId: request.id,
          status: "accepted",
        });
        alert.toast.success(t("tripDetails.requestAccepted"));
      } catch {
        alert.toast.error(t("tripDetails.respondRequestError"));
      }
      return;
    }

    respondToRequest(request.id, "accepted");
  };

  const handleReject = (request: SeatRequest) => {
    alert.confirm(
      t("inbox.rejectConfirmTitle"),
      t("inbox.rejectConfirmMessage", { name: request.requesterName }),
      async () => {
        if (usesRealActivity) {
          try {
            await respondToRequestMutation.mutateAsync({
              requestId: request.id,
              status: "rejected",
            });
            alert.toast.success(t("tripDetails.requestRejected"));
          } catch {
            alert.toast.error(t("tripDetails.respondRequestError"));
          }
          return;
        }

        respondToRequest(request.id, "rejected");
      },
    );
  };

  const handleCancel = (request: SeatRequest) => {
    alert.confirm(
      t("tripDetails.confirmCancel.title"),
      t("tripDetails.confirmCancel.body"),
      async () => {
        if (usesRealActivity) {
          try {
            await cancelSeatRequestMutation.mutateAsync(request.id);
            alert.toast.success(t("tripDetails.requestCancelled"));
          } catch {
            alert.toast.error(t("tripDetails.cancelRequestError"));
          }
        }
      },
    );
  };

  const renderRequest = (request: SeatRequest, isIncoming: boolean) => {
    const isPending = request.status === "pending";
    const requestWithTrip = request as SeatRequestWithTrip;
    const requestTrip = requestWithTrip.trip ?? getTripById(request.tripId);
    const canRespond =
      isIncoming &&
      isPending &&
      !!requestTrip &&
      isTripActionable(requestTrip);
    const canCancel =
      !isIncoming &&
      usesRealActivity &&
      (request.status === "pending" || request.status === "accepted") &&
      !!requestTrip &&
      isTripActionable(requestTrip);

    return (
      <Pressable
        key={request.id}
        style={({ pressed }) => [
          styles.requestCard,
          pressed && styles.requestCardPressed,
        ]}
        onPress={() => openTripDetails(request.tripId)}
        accessibilityRole="button"
      >
        <View style={styles.requestHeader}>
          <Text style={styles.requestName} numberOfLines={1}>
            {isIncoming ? request.requesterName : getDriverName(request.tripId)}
          </Text>
          <Chip
            label={getRequestStatusLabel(request, requestTrip)}
            tone={statusToTone(request.status)}
          />
        </View>

        <View style={styles.routeRow}>
          <Ionicons
            name="navigate-outline"
            size={14}
            color={colors.textSecondary}
          />
          <Text style={styles.requestRoute} numberOfLines={1}>
            {getTripRoute(request.tripId)}
          </Text>
        </View>
        <View style={styles.routeRow}>
          <Ionicons name="time-outline" size={14} color={colors.textMuted} />
          <Text style={styles.requestDate}>
            {new Date(request.createdAt).toLocaleDateString(i18n.language, {
              day: "numeric",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
        </View>

        {request.repeatRecurring ? (
          <Chip
            label={t("activity.recurringIfAccepted")}
            tone="info"
            icon="repeat-outline"
          />
        ) : null}

        {isPending && requestTrip && !isTripActionable(requestTrip) ? (
          <Chip
            label={
              requestTrip.status === "cancelled"
                ? t("tripDetails.statusCancelled")
                : t("tripDetails.statusCompleted")
            }
            tone={requestTrip.status === "cancelled" ? "danger" : "success"}
          />
        ) : null}

        {canRespond && (
          <View style={styles.buttonContainer}>
            <Button
              label={t("inbox.acceptButton")}
              icon="checkmark"
              onPress={() => handleAccept(request)}
              variant="primary"
              size="md"
              loading={respondToRequestMutation.isPending}
            />
            <Button
              label={t("inbox.rejectButton")}
              icon="close"
              onPress={() => handleReject(request)}
              variant="destructive"
              size="md"
              loading={respondToRequestMutation.isPending}
            />
          </View>
        )}
        {canCancel ? (
          <Button
            label={t("tripDetails.cancelRequest")}
            icon="close-circle-outline"
            onPress={() => handleCancel(request)}
            variant="secondary"
            size="md"
            loading={cancelSeatRequestMutation.isPending}
          />
        ) : null}
      </Pressable>
    );
  };

  const renderHistoryItem = (item: ActivityHistoryTrip) => (
    <Pressable
      key={item.id}
      style={({ pressed }) => [
        styles.requestCard,
        pressed && styles.requestCardPressed,
      ]}
      onPress={() => {
        openTripDetails(item.trip.id);
      }}
      accessibilityRole="button"
    >
      <View style={styles.requestHeader}>
        <Text style={styles.requestName} numberOfLines={1}>
          {item.trip.origin} {"->"} {item.trip.destination}
        </Text>
        <Chip label={t("activity.historyCompleted")} tone="success" />
      </View>
      <View style={styles.routeRow}>
        <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
        <Text style={styles.requestDate}>
          {new Date(item.occurrenceDate).toLocaleDateString(i18n.language, {
            day: "numeric",
            month: "long",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </Text>
      </View>
      <View style={styles.routeRow}>
        <Ionicons name="person-outline" size={14} color={colors.textMuted} />
        <Text style={styles.requestRoute}>
          {item.role === "driver"
            ? t("activity.historyRoleDriver")
            : t("activity.historyRolePassenger")}
        </Text>
      </View>
      {item.trip.vehicle ? (
        <View style={styles.routeRow}>
          <Ionicons name="car-outline" size={14} color={colors.textMuted} />
          <Text style={styles.requestRoute} numberOfLines={1}>
            {[item.trip.vehicle.model, item.trip.vehicle.color]
              .filter(Boolean)
              .join(" - ")}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>{t("inbox.title")}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {requestsLoading ? (
          <View style={styles.section}>
            <View style={styles.emptySection}>
              <Text style={styles.emptyText}>{t("activity.loading")}</Text>
            </View>
          </View>
        ) : null}

        {requestsError ? (
          <View style={styles.section}>
            <View style={styles.emptySection}>
              <Ionicons
                name="warning-outline"
                size={22}
                color={colors.textMuted}
              />
              <Text style={styles.emptyText}>{t("activity.loadError")}</Text>
            </View>
          </View>
        ) : null}

        {/* Active recurring bookings */}
        {usesRealActivity || activeRecurringItems.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {t("activity.recurringBookingsSection")}
            </Text>
            {usesRealActivity && recurringBookingsQuery.loading ? (
              <View style={styles.emptySection}>
                <Text style={styles.emptyText}>{t("activity.loading")}</Text>
              </View>
            ) : activeRecurringItems.length === 0 ? (
              <View style={styles.emptySection}>
                <Ionicons
                  name="repeat-outline"
                  size={22}
                  color={colors.textMuted}
                />
                <Text style={styles.emptyText}>
                  {t("activity.emptyRecurringBookings")}
                </Text>
              </View>
            ) : (
              activeRecurringItems.map((item) => {
                const trip = item.trip;
                const nextOccurrenceLabel = getNextOccurrenceLabel(trip);
                const vehicleText = getVehicleText(trip);
                return (
                  <Pressable
                    key={item.id}
                    style={({ pressed }) => [
                      styles.requestCard,
                      pressed && styles.requestCardPressed,
                    ]}
                    onPress={() => trip && openTripDetails(trip.id)}
                    accessibilityRole="button"
                  >
                    <View style={styles.requestHeader}>
                      <Text style={styles.requestName} numberOfLines={1}>
                        {trip
                          ? `${trip.origin} → ${trip.destination}`
                          : t("inbox.tripNotFound")}
                      </Text>
                      <RecurringBadge days={item.days} />
                    </View>
                    <View style={styles.routeRow}>
                      <Ionicons
                        name="person-outline"
                        size={14}
                        color={colors.textMuted}
                      />
                      <Text style={styles.requestRoute} numberOfLines={1}>
                        {item.kind === "driver-trip"
                          ? t("activity.recurringTripOwner")
                          : trip
                            ? t("activity.recurringBookingDriver", {
                                name: trip.driverName,
                              })
                            : t("inbox.tripNotFound")}
                      </Text>
                    </View>
                    <View style={styles.routeRow}>
                      <Ionicons
                        name="repeat-outline"
                        size={14}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.requestRoute}>
                        {t("activity.recurringBookingSummary", {
                          days: getRecurringDaysLabel(t, item.days),
                        })}
                      </Text>
                    </View>
                    {nextOccurrenceLabel ? (
                      <View style={styles.routeRow}>
                        <Ionicons
                          name="calendar-outline"
                          size={14}
                          color={colors.textMuted}
                        />
                        <Text style={styles.requestDate}>
                          {t("activity.nextOccurrence", {
                            date: nextOccurrenceLabel,
                          })}
                        </Text>
                      </View>
                    ) : null}
                    {vehicleText ? (
                      <View style={styles.routeRow}>
                        <Ionicons
                          name="car-outline"
                          size={14}
                          color={colors.textMuted}
                        />
                        <Text style={styles.requestRoute} numberOfLines={1}>
                          {vehicleText}
                        </Text>
                      </View>
                    ) : null}
                    <Button
                      label={t("activity.cancelRecurringBooking")}
                      icon="close-circle-outline"
                      onPress={() => handleCancelRecurringItem(item)}
                      variant="secondary"
                      size="md"
                      loading={
                        item.kind === "driver-trip"
                          ? cancelRecurringTripMutation.isPending
                          : cancelRecurringBookingMutation.isPending
                      }
                    />
                  </Pressable>
                );
              })
            )}
          </View>
        ) : null}

        {/* Incoming Requests */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("inbox.receivedSection")}</Text>
          {incomingRequests.length === 0 ? (
            <View style={styles.emptySection}>
              <Ionicons
                name="mail-open-outline"
                size={22}
                color={colors.textMuted}
              />
              <Text style={styles.emptyText}>{t("inbox.emptyReceived")}</Text>
            </View>
          ) : (
            incomingRequests.map((request) => renderRequest(request, true))
          )}
        </View>

        {/* Outgoing Requests */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("inbox.sentSection")}</Text>
          {outgoingRequests.length === 0 ? (
            <View style={styles.emptySection}>
              <Ionicons
                name="paper-plane-outline"
                size={22}
                color={colors.textMuted}
              />
              <Text style={styles.emptyText}>{t("inbox.emptySent")}</Text>
            </View>
          ) : (
            outgoingRequests.map((request) => renderRequest(request, false))
          )}
        </View>

        {/* Mis viajes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("profile.myTripsSection")}</Text>
          {myTrips.length === 0 ? (
            <View style={styles.emptySection}>
              <Ionicons
                name="car-outline"
                size={22}
                color={colors.textMuted}
              />
              <Text style={styles.emptyText}>{t("profile.emptyTrips")}</Text>
            </View>
          ) : (
            myTrips.map((trip) => {
              const primaryDateTime = getTripPrimaryDateTime(trip);
              const tripRecurring = isRecurringTrip(trip);

              return (
                <Pressable
                  key={trip.id}
                  style={({ pressed }) => [
                    styles.requestCard,
                    pressed && styles.requestCardPressed,
                  ]}
                  onPress={() => openTripDetails(trip.id)}
                  accessibilityRole="button"
                >
                    <View style={styles.requestHeader}>
                      <Text style={styles.requestName} numberOfLines={1}>
                        {trip.origin} → {trip.destination}
                      </Text>
                      <Chip
                        label={getTripStatusLabel(trip)}
                        tone={getTripStatusTone(trip)}
                      />
                    </View>
                    {tripRecurring ? (
                      <RecurringBadge days={trip.recurringDays} />
                    ) : null}
                    <View style={styles.routeRow}>
                      <Ionicons
                        name="calendar-outline"
                        size={14}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.requestRoute}>
                        {new Date(primaryDateTime).toLocaleDateString(
                          i18n.language,
                          {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          },
                        )}
                      </Text>
                    </View>
                    <View style={styles.routeRow}>
                      <Ionicons
                        name="time-outline"
                        size={14}
                        color={colors.textMuted}
                      />
                      <Text style={styles.requestDate}>
                        {new Date(primaryDateTime).toLocaleTimeString(
                          i18n.language,
                          {
                            hour: "2-digit",
                            minute: "2-digit",
                          },
                        )}
                        {"  •  "}
                        {t("profile.seat", { count: trip.seatsAvailable })}
                      </Text>
                    </View>
                    {trip.cancelledOccurrenceDates?.length ? (
                      <View style={styles.routeRow}>
                        <Ionicons
                          name="calendar-clear-outline"
                          size={14}
                          color={colors.accentDark}
                        />
                        <Text style={styles.requestDate}>
                          {t("activity.cancelledOccurrences", {
                            count: trip.cancelledOccurrenceDates.length,
                          })}
                        </Text>
                      </View>
                    ) : null}
                </Pressable>
              );
            })
          )}
        </View>

        {usesRealActivity ? (
          <View style={styles.section}>
            <Pressable
              style={({ pressed }) => [
                styles.historyHeader,
                pressed && styles.requestCardPressed,
              ]}
              onPress={() => setHistoryExpanded((expanded) => !expanded)}
              accessibilityRole="button"
            >
              <View style={styles.historyTitleBlock}>
                <Text style={styles.sectionTitle}>{t("activity.history")}</Text>
                <Text style={styles.historyHint}>
                  {t("activity.historyHint")}
                </Text>
              </View>
              <Ionicons
                name={historyExpanded ? "chevron-down" : "chevron-forward"}
                size={18}
                color={colors.textSecondary}
              />
            </Pressable>
            {historyExpanded ? (
              activityHistoryQuery.loading ? (
                <View style={styles.emptySection}>
                  <Text style={styles.emptyText}>
                    {t("activity.historyLoading")}
                  </Text>
                </View>
              ) : activityHistoryQuery.error ? (
                <View style={styles.emptySection}>
                  <Ionicons
                    name="warning-outline"
                    size={22}
                    color={colors.textMuted}
                  />
                  <Text style={styles.emptyText}>
                    {t("activity.historyError")}
                  </Text>
                </View>
              ) : activityHistoryQuery.trips.length === 0 ? (
                <View style={styles.emptySection}>
                  <Ionicons
                    name="time-outline"
                    size={22}
                    color={colors.textMuted}
                  />
                  <Text style={styles.emptyText}>
                    {t("activity.historyEmpty")}
                  </Text>
                </View>
              ) : (
                activityHistoryQuery.trips.map(renderHistoryItem)
              )
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      {activePendingRating && (
        <RatingModal
          key={`${activePendingRating.tripId}-${activePendingRating.occurrenceDate ?? "single"}-${activePendingRating.rateeId}`} // Para asegurar que se reinicie el estado interno del modal al cambiar de rating pendiente
          visible
          tripId={activePendingRating.tripId}
          occurrenceDate={activePendingRating.occurrenceDate}
          rateeId={activePendingRating.rateeId}
          rateeName={activePendingRating.rateeName}
          rateeRole={activePendingRating.rateeRole}
          origin={activePendingRating.origin}
          destination={activePendingRating.destination}
          endTime={activePendingRating.endTime}
          submitting={addTripRatingMutation.isPending}
          onSubmit={async (score) => {
            try {
              await addTripRatingMutation.mutateAsync({
                tripId: activePendingRating.tripId,
                occurrenceDate: activePendingRating.occurrenceDate,
                rateeId: activePendingRating.rateeId,
                score,
              });
              await refetchPendingRatings();
              alert.toast.success(t("rating.successToast"));
              setQueueIndex(0);
            } catch {
              alert.toast.error(t("rating.errorToast"));
            }
          }}
          onDismiss={() => setQueueIndex((index) => index + 1)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    ...typography.headlineMd,
    color: colors.text,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  section: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.screen,
  },
  sectionTitle: {
    ...typography.labelMd,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    textTransform: "uppercase",
  },
  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  historyTitleBlock: {
    gap: 2,
    flex: 1,
  },
  historyHint: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  requestCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: 6,
    ...shadows.e1,
  },
  requestCardPressed: {
    opacity: 0.85,
  },
  requestHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: 2,
  },
  requestName: {
    ...typography.bodyLg,
    color: colors.text,
    fontWeight: "600",
    flex: 1,
  },
  routeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  requestRoute: {
    ...typography.bodyMd,
    color: colors.textSecondary,
    flex: 1,
  },
  requestDate: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  buttonContainer: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  emptySection: {
    backgroundColor: colors.surfaceAlt,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: radii.xl,
    alignItems: "center",
    gap: spacing.xs,
  },
  emptyText: {
    ...typography.bodyMd,
    color: colors.textMuted,
    textAlign: "center",
  },
});
