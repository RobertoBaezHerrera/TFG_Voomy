import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../services/queryKeys";
import {
  cancelRequest,
  getCompletedActivityTrips,
  getIncomingRequests,
  getOutgoingRequests,
  getRequestsForTrip,
  requestSeat,
  respondToRequest,
  type SeatRequestRow,
} from "../services/supabase/requests";
import type { RequestStatus } from "../types/request";
import { useAppContext } from "../store/useAppContext";
import { useAuthContext } from "../store/useAuthContext";
import { supabase } from "../services/supabase/client";

function useRealProfile() {
  const { session, profile } = useAuthContext();
  const { isGuest } = useAppContext();
  const enabled = !!session && !!profile && !isGuest;

  return { profile, enabled };
}

function invalidateRequestQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  userId?: string,
  tripId?: string,
) {
  const invalidations = [
    queryClient.invalidateQueries({ queryKey: queryKeys.requests }),
    queryClient.invalidateQueries({ queryKey: queryKeys.trips }),
  ];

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

  if (tripId) {
    invalidations.push(
      queryClient.invalidateQueries({
        queryKey: queryKeys.requests.byTrip(tripId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.trips.detail(tripId),
      }),
    );
  }

  return Promise.all(invalidations);
}

function invalidateRealtimeRequestQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  userId: string,
  row?: Partial<SeatRequestRow> | null,
) {
  const invalidations = [
    queryClient.invalidateQueries({ queryKey: queryKeys.requests }),
    queryClient.invalidateQueries({ queryKey: queryKeys.trips }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.requests.incoming(userId),
    }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.requests.outgoing(userId),
    }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.activity.history(userId),
    }),
  ];

  if (row?.trip_id) {
    invalidations.push(
      queryClient.invalidateQueries({
        queryKey: queryKeys.requests.byTrip(row.trip_id),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.trips.detail(row.trip_id),
      }),
    );
  }

  return Promise.all(invalidations);
}

type SeatRequestsRealtimeOptions = {
  onPassengerDecision?: (requestId: string) => void;
};

export function useSeatRequestsRealtime(options?: SeatRequestsRealtimeOptions) {
  const queryClient = useQueryClient();
  const { profile, enabled } = useRealProfile();
  const userId = profile?.id;
  const onPassengerDecision = options?.onPassengerDecision;

  useEffect(() => {
    if (!enabled || !userId) return undefined;

    const handleChange = (payload: {
      eventType?: string;
      new: Partial<SeatRequestRow>;
      old: Partial<SeatRequestRow>;
    }) => {
      const row = payload.new?.id ? payload.new : payload.old;
      if (
        payload.eventType === "UPDATE" &&
        payload.new.requester_id === userId &&
        payload.new.id &&
        (payload.new.status === "accepted" || payload.new.status === "rejected")
      ) {
        onPassengerDecision?.(payload.new.id);
      }

      void invalidateRealtimeRequestQueries(queryClient, userId, row);
    };

    const channel = supabase
      .channel(`seat-requests:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "seat_requests",
          filter: `driver_id=eq.${userId}`,
        },
        handleChange,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "seat_requests",
          filter: `requester_id=eq.${userId}`,
        },
        handleChange,
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, onPassengerDecision, queryClient, userId]);
}

export function useIncomingRequests() {
  const { profile, enabled } = useRealProfile();

  const query = useQuery({
    queryKey: profile
      ? queryKeys.requests.incoming(profile.id)
      : queryKeys.requests.incoming(""),
    queryFn: () => getIncomingRequests(profile!.id),
    enabled,
  });

  return {
    requests: query.data ?? [],
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.error,
    enabled,
    refetch: query.refetch,
  };
}

export function useOutgoingRequests() {
  const { profile, enabled } = useRealProfile();

  const query = useQuery({
    queryKey: profile
      ? queryKeys.requests.outgoing(profile.id)
      : queryKeys.requests.outgoing(""),
    queryFn: () => getOutgoingRequests(profile!.id),
    enabled,
  });

  return {
    requests: query.data ?? [],
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.error,
    enabled,
    refetch: query.refetch,
  };
}

export function useTripRequests(tripId?: string) {
  const { enabled: hasRealProfile } = useRealProfile();
  const enabled = hasRealProfile && !!tripId;

  const query = useQuery({
    queryKey: tripId
      ? queryKeys.requests.byTrip(tripId)
      : queryKeys.requests.byTrip(""),
    queryFn: () => getRequestsForTrip(tripId!),
    enabled,
  });

  return {
    requests: query.data ?? [],
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.error,
    enabled,
    refetch: query.refetch,
  };
}

export function useRequestSeat() {
  const queryClient = useQueryClient();
  const { profile } = useAuthContext();

  return useMutation({
    mutationFn: ({
      tripId,
      repeatRecurring,
    }: {
      tripId: string;
      repeatRecurring?: boolean;
    }) => requestSeat(tripId, repeatRecurring),
    onSuccess: (request) =>
      invalidateRequestQueries(queryClient, profile?.id, request.tripId),
  });
}

export function useRespondToRequest() {
  const queryClient = useQueryClient();
  const { profile } = useAuthContext();

  return useMutation({
    mutationFn: ({
      requestId,
      status,
    }: {
      requestId: string;
      status: Extract<RequestStatus, "accepted" | "rejected">;
    }) => respondToRequest(requestId, status),
    onSuccess: (request) =>
      invalidateRequestQueries(queryClient, profile?.id, request.tripId),
  });
}

export function useCancelSeatRequest() {
  const queryClient = useQueryClient();
  const { profile } = useAuthContext();

  return useMutation({
    mutationFn: (requestId: string) => cancelRequest(requestId),
    onSuccess: (request) =>
      invalidateRequestQueries(queryClient, profile?.id, request.tripId),
  });
}

export function useActivityHistory() {
  const { profile, enabled } = useRealProfile();

  const query = useQuery({
    queryKey: profile
      ? queryKeys.activity.history(profile.id)
      : queryKeys.activity.history(""),
    queryFn: () => getCompletedActivityTrips(profile!.id),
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
