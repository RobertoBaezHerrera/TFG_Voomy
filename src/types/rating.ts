export type TripRatingRole = "driver" | "passenger";

export interface TripRating {
  id: string;
  tripId: string;
  occurrenceDate?: string | null;
  raterId: string;
  rateeId: string;
  rateeRole: TripRatingRole;
  score: number;
  createdAt: string;
}
