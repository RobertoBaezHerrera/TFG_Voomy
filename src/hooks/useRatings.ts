import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../services/queryKeys";
import {
  addTripRating,
  getPendingTripRatingsForCurrentUser,
} from "../services/supabase/ratings";
import { supabase } from "../services/supabase/client";
import { useAppContext } from "../store/useAppContext";
import { useAuthContext } from "../store/useAuthContext";

function useRealProfile() {
  const { session, profile } = useAuthContext();
  const { isGuest } = useAppContext();
  const enabled = !!session && !!profile && !isGuest;

  return { profile, enabled };
}

export function usePendingRatings() {
  const { profile, enabled } = useRealProfile();

  const query = useQuery({
    queryKey: profile
      ? queryKeys.ratings.pending(profile.id)
      : queryKeys.ratings.pending(""),
    queryFn: getPendingTripRatingsForCurrentUser,
    enabled,
  });

  return {
    ratings: query.data ?? [],
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.error,
    enabled,
    refetch: query.refetch,
  };
}

export function useAddTripRating() {
  const queryClient = useQueryClient();
  const { profile, refreshProfile } = useAuthContext();

  return useMutation({
    mutationFn: addTripRating,
    onSuccess: async (rating) => {
      const invalidations = [
        queryClient.invalidateQueries({ queryKey: queryKeys.ratings }),
        queryClient.invalidateQueries({ queryKey: queryKeys.activity }),
        queryClient.invalidateQueries({ queryKey: queryKeys.trips }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.trips.detail(rating.tripId),
        }),
      ];

      if (profile?.id) {
        invalidations.push(
          queryClient.invalidateQueries({
            queryKey: queryKeys.ratings.pending(profile.id),
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.activity.history(profile.id),
          }),
        );
      }

      await Promise.all(invalidations);
      await refreshProfile();
    },
  });
}

function invalidateRatingParticipantQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  userId: string,
) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.ratings }),
    queryClient.invalidateQueries({ queryKey: queryKeys.trips }),
    queryClient.invalidateQueries({ queryKey: queryKeys.activity }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.ratings.pending(userId),
    }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.activity.history(userId),
    }),
  ]);
}

export function useRatingsRealtime() {
  const queryClient = useQueryClient();
  const { profile, enabled } = useRealProfile();
  const { refreshProfile } = useAuthContext();
  const userId = profile?.id;

  useEffect(() => {
    if (!enabled || !userId) return undefined;

    const handleRaterChange = () => {
      void invalidateRatingParticipantQueries(queryClient, userId);
    };

    const handleRateeChange = () => {
      void Promise.all([
        invalidateRatingParticipantQueries(queryClient, userId),
        refreshProfile(),
      ]);
    };

    const channel = supabase
      .channel(`trip-ratings:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trip_ratings",
          filter: `rater_id=eq.${userId}`,
        },
        handleRaterChange,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trip_ratings",
          filter: `ratee_id=eq.${userId}`,
        },
        handleRateeChange,
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, queryClient, refreshProfile, userId]);
}
