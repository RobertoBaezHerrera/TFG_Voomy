import dayjs, { type Dayjs } from "dayjs";
import type { Trip } from "../types/trip";
import {
  getDayFromDate,
  isRecurringTrip,
  isTripOccurrenceCancelled,
} from "./recurring";

const MAX_REQUESTABLE_LOOKAHEAD_DAYS = 370;

export const getTripRequestDeadline = (
  trip: Pick<Trip, "requestWindowMinutes">,
  occurrenceDate: string | Date | Dayjs,
) => dayjs(occurrenceDate).subtract(trip.requestWindowMinutes, "minute");

export const getNextRequestableTripOccurrence = (
  trip: Trip,
  now = dayjs(),
) => {
  if (!isRecurringTrip(trip)) {
    const departure = dayjs(trip.departureTime);
    return now.isBefore(getTripRequestDeadline(trip, departure))
      ? departure
      : null;
  }

  const days = trip.recurringDays?.length
    ? trip.recurringDays
    : [getDayFromDate(trip.departureTime)];
  const baseTime = dayjs(trip.departureTime);

  for (let offset = 0; offset < MAX_REQUESTABLE_LOOKAHEAD_DAYS; offset += 1) {
    const candidate = now
      .add(offset, "day")
      .hour(baseTime.hour())
      .minute(baseTime.minute())
      .second(baseTime.second())
      .millisecond(baseTime.millisecond());

    if (!days.includes(getDayFromDate(candidate.toDate()))) continue;
    if (isTripOccurrenceCancelled(trip, candidate.toDate())) continue;
    if (!now.isBefore(getTripRequestDeadline(trip, candidate))) continue;

    return candidate;
  }

  return null;
};

export const isTripRequestWindowOpen = (trip: Trip, now = dayjs()) =>
  !!getNextRequestableTripOccurrence(trip, now);

export const isTripCompleted = (trip: Trip, now = dayjs()) =>
  trip.status === "completed" ||
  (!trip.recurring &&
    trip.status !== "cancelled" &&
    !dayjs(trip.endTime).add(15, "minute").isAfter(now));

export const isTripActionable = (trip: Trip, now = dayjs()) =>
  trip.status === "active" && !isTripCompleted(trip, now);
