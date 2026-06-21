import type { Trip } from "../types/trip";
import dayjs from "dayjs";
import { getNextTripOccurrence, isRecurringTrip } from "./recurring";

export const getTripPrimaryDateTime = (trip: Trip) => {
  const basePrimary = trip.direction === "ida" ? trip.endTime : trip.departureTime;
  if (!isRecurringTrip(trip)) return basePrimary;

  const nextOccurrence = getNextTripOccurrence(trip);
  if (!nextOccurrence) return basePrimary;

  const primaryTime = dayjs(basePrimary);
  return nextOccurrence
    .hour(primaryTime.hour())
    .minute(primaryTime.minute())
    .second(primaryTime.second())
    .millisecond(primaryTime.millisecond())
    .toISOString();
};
