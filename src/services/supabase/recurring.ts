import { supabase } from "./client";
import type { Database } from "../../types/supabase";
import type { Days, RecurringBooking } from "../../types/recurring";
import type { Trip } from "../../types/trip";
import { mapTripRowToTrip, type TripRow } from "./trips";

export type RecurringBookingRow =
  Database["public"]["Tables"]["recurring_bookings"]["Row"];

export type RecurringBookingWithTrip = RecurringBooking & {
  trip?: Trip;
};

type RecurringBookingTripJoinRow = RecurringBookingRow & {
  trips?: TripRow | TripRow[] | null;
};

async function requireCurrentSession(userId?: string) {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  const sessionUserId = data.session?.user.id;
  const isAnonymousUser = data.session?.user.is_anonymous === true;
  if (
    !sessionUserId ||
    isAnonymousUser ||
    (userId && sessionUserId !== userId)
  ) {
    throw new Error("A real Supabase session is required.");
  }

  return sessionUserId;
}

function firstTrip(value: RecurringBookingTripJoinRow["trips"]) {
  return Array.isArray(value) ? value[0] : value;
}

function mapRecurringBookingRow(
  row: RecurringBookingTripJoinRow,
): RecurringBookingWithTrip {
  const trip = firstTrip(row.trips);

  return {
    id: row.id,
    tripId: row.trip_id,
    userId: row.user_id,
    days: row.days as Days[],
    active: row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    trip: trip ? mapTripRowToTrip(trip) : undefined,
  };
}

export async function getMyRecurringBookings(userId: string) {
  await requireCurrentSession(userId);

  const { data, error } = await supabase
    .from("recurring_bookings")
    .select("*, trips(*)")
    .eq("user_id", userId)
    .eq("active", true)
    .order("updated_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data as RecurringBookingTripJoinRow[]).map(mapRecurringBookingRow);
}

async function cancelRecurringBookingWithRpc(bookingId: string) {
  const { data, error } = await supabase.rpc("cancel_recurring_booking", {
    p_booking_id: bookingId,
  });

  if (error) {
    throw error;
  }

  return data;
}

function isMissingRpcError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "PGRST202"
  );
}

export async function cancelRecurringBooking(bookingId: string) {
  await requireCurrentSession();

  try {
    const rpcRow = await cancelRecurringBookingWithRpc(bookingId);
    if (rpcRow) {
      return mapRecurringBookingRow(rpcRow);
    }
  } catch (error) {
    if (!isMissingRpcError(error)) {
      throw error;
    }
  }

  const { data, error } = await supabase
    .from("recurring_bookings")
    .update({ active: false })
    .eq("id", bookingId)
    .select("*, trips(*)")
    .single();

  if (error) {
    throw error;
  }

  return mapRecurringBookingRow(data as RecurringBookingTripJoinRow);
}
