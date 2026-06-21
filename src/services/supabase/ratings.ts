import { supabase } from "./client";
import type { Database } from "../../types/supabase";
import type { TripRating, TripRatingRole } from "../../types/rating";

export type TripRatingRow =
  Database["public"]["Tables"]["trip_ratings"]["Row"];

export type PendingTripRatingRow =
  Database["public"]["Functions"]["get_pending_trip_ratings_for_current_user"]["Returns"][number];

export type PendingTripRating = {
  tripId: string;
  occurrenceDate: string | null;
  rateeId: string;
  rateeName: string;
  rateeRole: TripRatingRole;
  origin: string;
  destination: string;
  departureTime: string;
  endTime: string;
  recurring: boolean;
};

async function requireCurrentSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  const sessionUserId = data.session?.user.id;
  const isAnonymousUser = data.session?.user.is_anonymous === true;
  if (!sessionUserId || isAnonymousUser) {
    throw new Error("A real Supabase session is required.");
  }

  return sessionUserId;
}

function mapTripRatingRow(row: TripRatingRow): TripRating {
  return {
    id: row.id,
    tripId: row.trip_id,
    occurrenceDate: row.occurrence_date,
    raterId: row.rater_id,
    rateeId: row.ratee_id,
    rateeRole: row.ratee_role,
    score: row.score,
    createdAt: row.created_at,
  };
}

function mapPendingTripRatingRow(
  row: PendingTripRatingRow,
): PendingTripRating {
  return {
    tripId: row.trip_id,
    occurrenceDate: row.occurrence_date,
    rateeId: row.ratee_id,
    rateeName: row.ratee_name,
    rateeRole: row.ratee_role,
    origin: row.origin,
    destination: row.destination,
    departureTime: row.occurrence_departure_at,
    endTime: row.occurrence_end_at,
    recurring: row.recurring,
  };
}

export async function getPendingTripRatingsForCurrentUser() {
  await requireCurrentSession();

  const { data, error } = await supabase.rpc(
    "get_pending_trip_ratings_for_current_user",
  );

  if (error) {
    throw error;
  }

  return data.map(mapPendingTripRatingRow);
}

export async function addTripRating({
  tripId,
  occurrenceDate,
  rateeId,
  score,
}: {
  tripId: string;
  occurrenceDate?: string | null;
  rateeId: string;
  score: number;
}) {
  await requireCurrentSession();

  const { data, error } = await supabase.rpc("add_trip_rating", {
    p_trip_id: tripId,
    p_occurrence_date: occurrenceDate ?? null,
    p_ratee_id: rateeId,
    p_score: score,
  });

  if (error) {
    throw error;
  }

  return mapTripRatingRow(data);
}
