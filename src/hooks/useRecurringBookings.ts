import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../services/queryKeys";
import {
  cancelRecurringBooking,
  getMyRecurringBookings,
} from "../services/supabase/recurring";
import { useAppContext } from "../store/useAppContext";
import { useAuthContext } from "../store/useAuthContext";

function useRealProfile() {
  const { session, profile } = useAuthContext();
  const { isGuest } = useAppContext();
  const enabled = !!session && !!profile && !isGuest;

  return { profile, enabled };
}

export function useRecurringBookings() {
  const { profile, enabled } = useRealProfile();
  const userId = profile?.id ?? "";

  const query = useQuery({
    queryKey: profile
      ? queryKeys.recurring.bookings(profile.id)
      : queryKeys.recurring.bookings(""),
    queryFn: () => getMyRecurringBookings(userId),
    enabled: enabled && !!userId,
  });

  return {
    bookings: query.data ?? [],
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.error,
    enabled,
    refetch: query.refetch,
  };
}

export function useCancelRecurringBooking() {
  const queryClient = useQueryClient();
  const { profile } = useAuthContext();

  return useMutation({
    mutationFn: cancelRecurringBooking,
    onSuccess: async (booking) => {
      const invalidations = [
        queryClient.invalidateQueries({ queryKey: queryKeys.recurring }),
        queryClient.invalidateQueries({ queryKey: queryKeys.activity }),
        queryClient.invalidateQueries({ queryKey: queryKeys.requests }),
        queryClient.invalidateQueries({ queryKey: queryKeys.trips }),
      ];

      if (profile?.id) {
        invalidations.push(
          queryClient.invalidateQueries({
            queryKey: queryKeys.recurring.bookings(profile.id),
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.requests.outgoing(profile.id),
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.activity.history(profile.id),
          }),
        );
      }

      if (booking?.tripId) {
        invalidations.push(
          queryClient.invalidateQueries({
            queryKey: queryKeys.trips.detail(booking.tripId),
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.requests.byTrip(booking.tripId),
          }),
        );
      }

      await Promise.all(invalidations);
    },
  });
}
