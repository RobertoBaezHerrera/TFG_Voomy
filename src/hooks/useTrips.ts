import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthContext } from "../store/useAuthContext";
import { useAppContext } from "../store/useAppContext";
import { queryKeys } from "../services/queryKeys";
import { supabase } from "../services/supabase/client";
import { isTripRequestWindowOpen } from "../utils/tripAvailability";
import {
  cancelNextTripOccurrence,
  cancelRecurringTrip,
  cancelTrip,
  createTripForCurrentUser,
  createTripsForCurrentUser,
  getTripById,
  getTripsForDriver,
  getTripsForCampus,
  type CreateTripInput,
  type TripRow,
} from "../services/supabase/trips";
import type { Trip } from "../types/trip";

// Adaptador temporal: distingue IDs reales de Supabase frente a mock/local
// mientras AppContext sigue sosteniendo viajes de guest y demo.
// Quitar cuando TripDetails solo reciba viajes persistidos.
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isSupabaseTripId(tripId?: string | null) {
  return !!tripId && UUID_PATTERN.test(tripId);
}

export function useCampusTrips() {
  const { session, profile } = useAuthContext();
  const { isGuest } = useAppContext();
  const universityId = profile?.university_id ?? null;
  const campusId = profile?.campus_id ?? null;
  const enabled = !!session && !isGuest && !!universityId && !!campusId;

  const query = useQuery({
    queryKey: queryKeys.trips.feed({ universityId, campusId }),
    queryFn: () =>
      getTripsForCampus({
        universityId: universityId!,
        campusId: campusId!,
      }),
    enabled,
    select: (trips) =>
      trips.filter(
        (trip) =>
          trip.status === "active" &&
          trip.seatsAvailable > 0 &&
          isTripRequestWindowOpen(trip),
      ),
  });

  return {
    trips: query.data ?? [],
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.error,
    enabled,
    empty: enabled && !query.isLoading && (query.data?.length ?? 0) === 0,
  };
}

export function useTripDetails(tripId?: string) {
  const { session, profile } = useAuthContext();
  const { isGuest } = useAppContext();
  const enabled =
    !!session && !isGuest && !!profile && isSupabaseTripId(tripId);

  const query = useQuery({
    queryKey: tripId ? queryKeys.trips.detail(tripId) : queryKeys.trips.detail(""),
    queryFn: () => getTripById(tripId!),
    enabled,
  });

  return {
    trip: query.data ?? null,
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.error,
    enabled,
  };
}

export function useDriverTrips() {
  const { session, profile } = useAuthContext();
  const { isGuest } = useAppContext();
  const enabled = !!session && !isGuest && !!profile;

  const query = useQuery({
    queryKey: profile
      ? queryKeys.trips.byDriver(profile.id)
      : queryKeys.trips.byDriver(""),
    queryFn: () => getTripsForDriver(profile!.id),
    enabled,
  });

  return {
    trips: query.data ?? [],
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.error,
    enabled,
    refetch: query.refetch,
  };
}

export function useCreateTrip() {
  const queryClient = useQueryClient();
  const { profile } = useAuthContext();

  return useMutation({
    mutationFn: (input: CreateTripInput | CreateTripInput[]) => {
      if (!profile) {
        throw new Error("A real Supabase profile is required.");
      }

      return Array.isArray(input)
        ? createTripsForCurrentUser(input, profile)
        : createTripForCurrentUser(input, profile).then((trip) => [trip]);
    },
    onSuccess: async () => {
      if (!profile?.university_id || !profile.campus_id) return;

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.trips.feed({
            universityId: profile.university_id,
            campusId: profile.campus_id,
          }),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.trips.byDriver(profile.id),
        }),
      ]);
    },
  });
}

function invalidateRealtimeTripQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  row: Partial<TripRow> | null | undefined,
  universityId: string,
  campusId: string,
  userId?: string,
) {
  const invalidations = [
    queryClient.invalidateQueries({ queryKey: queryKeys.trips }),
    queryClient.invalidateQueries({ queryKey: queryKeys.ratings }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.trips.feed({ universityId, campusId }),
    }),
  ];

  if (userId) {
    invalidations.push(
      queryClient.invalidateQueries({
        queryKey: queryKeys.ratings.pending(userId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.activity.history(userId),
      }),
    );
  }

  if (row?.id) {
    invalidations.push(
      queryClient.invalidateQueries({
        queryKey: queryKeys.trips.detail(row.id),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.requests.byTrip(row.id),
      }),
    );
  }

  if (row?.driver_id) {
    invalidations.push(
      queryClient.invalidateQueries({
        queryKey: queryKeys.trips.byDriver(row.driver_id),
      }),
    );
  }

  return Promise.all(invalidations);
}

export function useTripsRealtime() {
  const queryClient = useQueryClient();
  const { session, profile } = useAuthContext();
  const { isGuest } = useAppContext();
  const universityId = profile?.university_id ?? null;
  const campusId = profile?.campus_id ?? null;
  const userId = profile?.id ?? null;
  const enabled = !!session && !!profile && !isGuest && !!universityId && !!campusId;

  useEffect(() => {
    if (!enabled || !universityId || !campusId) return undefined;

    const handleChange = (payload: {
      new: Partial<TripRow>;
      old: Partial<TripRow>;
    }) => {
      const row = payload.new?.id ? payload.new : payload.old;

      if (row?.university_id && row.university_id !== universityId) {
        return;
      }

      void invalidateRealtimeTripQueries(
        queryClient,
        row,
        universityId,
        campusId,
        userId ?? undefined,
      );
    };

    const channel = supabase
      .channel(`trips:${universityId}:${campusId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trips",
          filter: `campus_id=eq.${campusId}`,
        },
        handleChange,
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [campusId, enabled, queryClient, universityId, userId]);
}

function invalidateTripCancellationQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  trip: Trip,
  userId?: string,
) {
  const invalidations = [
    queryClient.invalidateQueries({ queryKey: queryKeys.trips }),
    queryClient.invalidateQueries({ queryKey: queryKeys.requests }),
    queryClient.invalidateQueries({ queryKey: queryKeys.activity }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.trips.detail(trip.id),
    }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.trips.byDriver(trip.driverId),
    }),
  ];

  if (trip.universityId && trip.campusId) {
    invalidations.push(
      queryClient.invalidateQueries({
        queryKey: queryKeys.trips.feed({
          universityId: trip.universityId,
          campusId: trip.campusId,
        }),
      }),
    );
  }

  if (userId) {
    invalidations.push(
      queryClient.invalidateQueries({
        queryKey: queryKeys.requests.incoming(userId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.requests.outgoing(userId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.activity.history(userId),
      }),
    );
  }

  invalidations.push(
    queryClient.invalidateQueries({
      queryKey: queryKeys.requests.byTrip(trip.id),
    }),
  );

  return Promise.all(invalidations);
}

export function useCancelTrip() {
  const queryClient = useQueryClient();
  const { profile } = useAuthContext();

  return useMutation({
    mutationFn: (tripId: string) => cancelTrip(tripId),
    onSuccess: (trip) =>
      invalidateTripCancellationQueries(queryClient, trip, profile?.id),
  });
}

export function useCancelNextTripOccurrence() {
  const queryClient = useQueryClient();
  const { profile } = useAuthContext();

  return useMutation({
    mutationFn: ({
      tripId,
      occurrenceDate,
    }: {
      tripId: string;
      occurrenceDate: string;
    }) => cancelNextTripOccurrence(tripId, occurrenceDate),
    onSuccess: (trip) =>
      invalidateTripCancellationQueries(queryClient, trip, profile?.id),
  });
}

export function useCancelRecurringTrip() {
  const queryClient = useQueryClient();
  const { profile } = useAuthContext();

  return useMutation({
    mutationFn: (tripId: string) => cancelRecurringTrip(tripId),
    onSuccess: (trip) =>
      invalidateTripCancellationQueries(queryClient, trip, profile?.id),
  });
}
