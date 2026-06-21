import { supabase } from "./client";
import type { Database } from "../../types/supabase";
import type { RequestStatus, SeatRequest } from "../../types/request";
import type { Trip } from "../../types/trip";
import { mapTripRowToTrip, type TripRow } from "./trips";

export type SeatRequestRow =
  Database["public"]["Tables"]["seat_requests"]["Row"];

export type SeatRequestWithTrip = SeatRequest & {
  trip?: Trip;
};

export type ActivityHistoryTrip = {
  id: string;
  trip: Trip;
  role: "driver" | "passenger";
  occurrenceDate: string;
  requestStatus?: RequestStatus;
};

type RequestTripJoinRow = SeatRequestRow & {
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

function firstTrip(value: RequestTripJoinRow["trips"]) {
  return Array.isArray(value) ? value[0] : value;
}

export function mapSeatRequestRowToSeatRequest(
  row: SeatRequestRow,
): SeatRequest {
  return {
    id: row.id,
    tripId: row.trip_id,
    occurrenceDate: row.occurrence_date,
    requesterId: row.requester_id,
    requesterName: row.requester_name,
    driverId: row.driver_id,
    status: row.status,
    repeatRecurring: row.repeat_recurring,
    createdAt: row.created_at,
  };
}

function mapRequestTripJoin(row: RequestTripJoinRow): SeatRequestWithTrip {
  const trip = firstTrip(row.trips);
  return {
    ...mapSeatRequestRowToSeatRequest(row),
    trip: trip ? mapTripRowToTrip(trip) : undefined,
  };
}

export async function getIncomingRequests(userId: string) {
  await requireCurrentSession(userId);

  const { data, error } = await supabase
    .from("seat_requests")
    .select("*, trips(*)")
    .eq("driver_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data as RequestTripJoinRow[]).map(mapRequestTripJoin);
}

export async function getOutgoingRequests(userId: string) {
  await requireCurrentSession(userId);

  const { data, error } = await supabase
    .from("seat_requests")
    .select("*, trips(*)")
    .eq("requester_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data as RequestTripJoinRow[]).map(mapRequestTripJoin);
}

export async function getRequestsForTrip(tripId: string) {
  await requireCurrentSession();

  const { data, error } = await supabase
    .from("seat_requests")
    .select("*, trips(*)")
    .eq("trip_id", tripId)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data as RequestTripJoinRow[]).map(mapRequestTripJoin);
}

export async function requestSeat(
  tripId: string,
  repeatRecurring: boolean = false,
) {
  await requireCurrentSession();

  const { data, error } = await supabase.rpc("request_seat", {
    p_trip_id: tripId,
    p_repeat_recurring: repeatRecurring,
  });

  if (error) {
    throw error;
  }

  return mapSeatRequestRowToSeatRequest(data);
}

export async function respondToRequest(
  requestId: string,
  status: Extract<RequestStatus, "accepted" | "rejected">,
) {
  await requireCurrentSession();

  const { data, error } = await supabase.rpc("respond_to_request", {
    p_request_id: requestId,
    p_status: status,
  });

  if (error) {
    throw error;
  }

  return mapSeatRequestRowToSeatRequest(data);
}

export async function cancelRequest(requestId: string) {
  await requireCurrentSession();

  const { data, error } = await supabase.rpc("cancel_request", {
    p_request_id: requestId,
  });

  if (error) {
    throw error;
  }

  return mapSeatRequestRowToSeatRequest(data);
}

export async function getCompletedActivityTrips(userId: string) {
  await requireCurrentSession(userId);

  const completedBefore = new Date(Date.now() - 15 * 60 * 1000).toISOString();

  const [driverResult, passengerResult] = await Promise.all([
    supabase
      .from("trips")
      .select("*")
      .eq("driver_id", userId)
      .neq("status", "cancelled")
      .lte("end_time", completedBefore)
      .order("end_time", { ascending: false }),
    supabase
      .from("seat_requests")
      .select("*, trips!inner(*)")
      .eq("requester_id", userId)
      .eq("status", "accepted")
      .neq("trips.status", "cancelled")
      .lte("trips.end_time", completedBefore)
      .order("occurrence_date", { ascending: false }),
  ]);

  if (driverResult.error) {
    throw driverResult.error;
  }

  if (passengerResult.error) {
    throw passengerResult.error;
  }

  const driverHistory: ActivityHistoryTrip[] = (
    driverResult.data as TripRow[]
  ).map((row) => ({
    id: `driver-${row.id}`,
    trip: mapTripRowToTrip(row),
    role: "driver",
    occurrenceDate: row.departure_time,
  }));

  const passengerHistory: ActivityHistoryTrip[] = (
    passengerResult.data as RequestTripJoinRow[]
  )
    .map((row): ActivityHistoryTrip | null => {
      const trip = firstTrip(row.trips);
      if (!trip) return null;

      return {
        id: `passenger-${row.id}`,
        trip: mapTripRowToTrip(trip),
        role: "passenger" as const,
        occurrenceDate: row.occurrence_date,
        requestStatus: row.status,
      };
    })
    .filter((item): item is ActivityHistoryTrip => item !== null);

  return [...driverHistory, ...passengerHistory].sort(
    (a, b) =>
      new Date(b.trip.endTime).getTime() - new Date(a.trip.endTime).getTime(),
  );
}
