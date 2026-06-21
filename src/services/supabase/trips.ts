import { supabase } from "./client";
import type { Database, Json } from "../../types/supabase";
import type { Profile } from "../../store/AuthContext";
import type { Days } from "../../types/recurring";
import type { Trip, TripDirection, TripVehicle } from "../../types/trip";

export type TripRow = Database["public"]["Tables"]["trips"]["Row"];
export type TripInsert = Database["public"]["Tables"]["trips"]["Insert"];

export type CreateTripInput = {
  origin: string;
  destination: string;
  originShareLink?: string;
  destinationShareLink?: string;
  departureTime: string;
  endTime: string;
  direction: TripDirection;
  price: number;
  totalSeats: number;
  requestWindowMinutes: number;
  preferences: {
    music: boolean;
    smoking: boolean;
    pets: boolean;
  };
  jamLink?: string;
  recurring: boolean;
  recurringDays?: Days[];
  cancelledOccurrenceDates?: string[];
  campusId?: string | null;
  vehicle?: TripVehicle;
};

type CampusTripsParams = {
  universityId: string;
  campusId: string;
};

function isTripVehicle(value: Json | null): value is {
  model: string;
  color?: string;
  plate?: string;
  isEcoFriendly?: boolean;
} {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    typeof value.model === "string"
  );
}

function toNullableText(value?: string) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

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

export function mapTripRowToTrip(row: TripRow): Trip {
  return {
    id: row.id,
    driverId: row.driver_id,
    driverName: row.driver_name,
    driverRating: row.driver_rating,
    origin: row.origin,
    destination: row.destination,
    originShareLink: row.origin_share_link ?? undefined,
    destinationShareLink: row.destination_share_link ?? undefined,
    departureTime: row.departure_time,
    endTime: row.end_time,
    direction: row.direction,
    price: row.price,
    status: row.status,
    totalSeats: row.total_seats,
    seatsAvailable: row.seats_available,
    requestWindowMinutes: row.request_window_minutes,
    preferences: {
      music: row.music,
      smoking: row.smoking,
      pets: row.pets,
    },
    jamLink: row.jam_link ?? undefined,
    recurring: row.recurring,
    recurringDays: row.recurring_days as Days[],
    cancelledOccurrenceDates: row.cancelled_occurrence_dates,
    universityId: row.university_id ?? undefined,
    campusId: row.campus_id ?? undefined,
    vehicle: isTripVehicle(row.vehicle)
      ? {
          model: row.vehicle.model,
          color: row.vehicle.color,
          plate: row.vehicle.plate,
          isEcoFriendly: row.vehicle.isEcoFriendly,
        }
      : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapCreateTripInputToInsert(
  input: CreateTripInput,
  profile: Profile,
): TripInsert {
  if (!profile.university_id || !profile.campus_id) {
    throw new Error("Profile must have university and campus before creating trips.");
  }

  const vehicle = input.vehicle
    ? ({
        model: input.vehicle.model,
        color: input.vehicle.color,
        plate: input.vehicle.plate,
        isEcoFriendly: input.vehicle.isEcoFriendly ?? false,
      } satisfies Json)
    : null;

  return {
    driver_id: profile.id,
    driver_name: profile.display_name,
    driver_rating: profile.rating,
    origin: input.origin,
    destination: input.destination,
    origin_share_link: toNullableText(input.originShareLink),
    destination_share_link: toNullableText(input.destinationShareLink),
    departure_time: input.departureTime,
    end_time: input.endTime,
    direction: input.direction,
    price: input.price,
    status: "active",
    total_seats: input.totalSeats,
    seats_available: input.totalSeats,
    request_window_minutes: input.requestWindowMinutes,
    music: input.preferences.music,
    smoking: input.preferences.smoking,
    pets: input.preferences.pets,
    jam_link: toNullableText(input.jamLink),
    recurring: input.recurring,
    recurring_days: input.recurring ? (input.recurringDays ?? []) : [],
    cancelled_occurrence_dates: input.cancelledOccurrenceDates ?? [],
    university_id: profile.university_id,
    campus_id: input.campusId ?? profile.campus_id,
    vehicle,
  };
}

export async function getTripsForCampus(params: CampusTripsParams) {
  await requireCurrentSession();

  const { data, error } = await supabase
    .from("trips")
    .select("*")
    .eq("university_id", params.universityId)
    .eq("campus_id", params.campusId)
    .eq("status", "active")
    .order("departure_time", { ascending: true });

  if (error) {
    throw error;
  }

  return data.map(mapTripRowToTrip);
}

export async function getTripsForDriver(driverId: string) {
  await requireCurrentSession(driverId);

  const { data, error } = await supabase
    .from("trips")
    .select("*")
    .eq("driver_id", driverId)
    .order("departure_time", { ascending: false });

  if (error) {
    throw error;
  }

  return data.map(mapTripRowToTrip);
}

export async function getTripById(tripId: string) {
  await requireCurrentSession();

  const { data, error } = await supabase
    .from("trips")
    .select("*")
    .eq("id", tripId)
    .single();

  if (error) {
    throw error;
  }

  return mapTripRowToTrip(data);
}

export async function cancelTrip(tripId: string) {
  await requireCurrentSession();

  const { data, error } = await supabase.rpc("cancel_trip", {
    p_trip_id: tripId,
  });

  if (error) {
    throw error;
  }

  return mapTripRowToTrip(data);
}

export async function cancelNextTripOccurrence(
  tripId: string,
  occurrenceDate: string,
) {
  await requireCurrentSession();

  const { data, error } = await supabase.rpc("cancel_next_trip_occurrence", {
    p_trip_id: tripId,
    p_occurrence_date: occurrenceDate,
  });

  if (error) {
    throw error;
  }

  return mapTripRowToTrip(data);
}

export async function cancelRecurringTrip(tripId: string) {
  await requireCurrentSession();

  // Separate RPC preserves the UI intent of cancelling a recurring series;
  // the database validates recurrence and delegates shared cancellation rules.
  const { data, error } = await supabase.rpc("cancel_recurring_trip", {
    p_trip_id: tripId,
  });

  if (error) {
    throw error;
  }

  return mapTripRowToTrip(data);
}

export async function createTripForCurrentUser(
  input: CreateTripInput,
  profile: Profile,
) {
  await requireCurrentSession(profile.id);

  const insert = mapCreateTripInputToInsert(input, profile);
  const { data, error } = await supabase
    .from("trips")
    .insert(insert)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return mapTripRowToTrip(data);
}

export async function createTripsForCurrentUser(
  inputs: CreateTripInput[],
  profile: Profile,
) {
  await requireCurrentSession(profile.id);

  const inserts = inputs.map((input) =>
    mapCreateTripInputToInsert(input, profile),
  );
  const { data, error } = await supabase
    .from("trips")
    .insert(inserts)
    .select()
    .order("departure_time", { ascending: true });

  if (error) {
    throw error;
  }

  return data.map(mapTripRowToTrip);
}
