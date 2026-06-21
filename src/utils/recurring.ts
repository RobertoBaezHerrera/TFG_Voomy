import dayjs from "dayjs";
import type { TFunction } from "i18next";
import type { Trip } from "../types/trip";
import { Days } from "../types/recurring";

const MAX_LOOKAHEAD_DAYS = 370; // A bit more than a year to account for edge cases

export const WEEKDAY_ORDER: Days[] = [
  Days.Monday,
  Days.Tuesday,
  Days.Wednesday,
  Days.Thursday,
  Days.Friday,
  Days.Saturday,
  Days.Sunday,
];

export const WEEKDAYS: Days[] = [
  Days.Monday,
  Days.Tuesday,
  Days.Wednesday,
  Days.Thursday,
  Days.Friday,
];

export const DEFAULT_RECURRING_DAYS: Days[] = [
  Days.Monday,
  Days.Tuesday,
  Days.Wednesday,
  Days.Thursday,
];

const dayKeyMap: Record<Days, string> = {
  [Days.Monday]: "monday",
  [Days.Tuesday]: "tuesday",
  [Days.Wednesday]: "wednesday",
  [Days.Thursday]: "thursday",
  [Days.Friday]: "friday",
  [Days.Saturday]: "saturday",
  [Days.Sunday]: "sunday",
};

const dayjsDayToDays: Record<number, Days> = {
  0: Days.Sunday,
  1: Days.Monday,
  2: Days.Tuesday,
  3: Days.Wednesday,
  4: Days.Thursday,
  5: Days.Friday,
  6: Days.Saturday,
};

export const isRecurringTrip = (trip: Pick<Trip, "recurring" | "recurringDays">) =>
  (trip.recurringDays?.length ?? 0) > 0 || trip.recurring;

export const sortDays = (days: Days[]) =>
  [...days].sort(
    (a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b),
  );

export const getDayFromDate = (date: string | Date) =>
  dayjsDayToDays[dayjs(date).day()];

export const getRecurringDefaultDays = (date?: string | null) =>
  date ? [getDayFromDate(date)] : DEFAULT_RECURRING_DAYS;

export const getDayShortLabel = (t: TFunction, day: Days) =>
  t(`recurring.daysShort.${dayKeyMap[day]}` as never) as string;

export const getDayLongLabel = (t: TFunction, day: Days) =>
  t(`recurring.daysLong.${dayKeyMap[day]}` as never) as string;

const sameDaySet = (a: Days[], b: Days[]) => {
  if (a.length !== b.length) return false;
  const sortedA = sortDays(a);
  const sortedB = sortDays(b);
  return sortedA.every((day, index) => day === sortedB[index]);
};

export const getRecurringDaysLabel = (t: TFunction, days: Days[]) => {
  const sortedDays = sortDays(days);
  if (sameDaySet(sortedDays, WEEKDAYS)) return t("recurring.weekdays");
  if (sameDaySet(sortedDays, WEEKDAY_ORDER)) return t("recurring.everyDay");
  return sortedDays.map((day) => getDayShortLabel(t, day)).join(", ");
};

export const toDateKey = (value: string | Date) =>
  dayjs(value).format("YYYY-MM-DD");

export const isTripOccurrenceCancelled = (
  trip: Pick<Trip, "cancelledOccurrenceDates">,
  date: string | Date,
) => (trip.cancelledOccurrenceDates ?? []).includes(toDateKey(date));

// Se puede optimizar
// Funcion para obtener la próxima fecha de ocurrencia de un viaje, teniendo en cuenta si es recurrente o no, y si tiene ocurrencias canceladas
export const getNextTripOccurrence = (trip: Trip, now = dayjs()) => {
  if (!isRecurringTrip(trip)) {
    return dayjs(trip.departureTime).isAfter(now)
      ? dayjs(trip.departureTime)
      : null;
  }

  const days = trip.recurringDays?.length
    ? trip.recurringDays
    : [getDayFromDate(trip.departureTime)];
  const baseTime = dayjs(trip.departureTime);

  for (let offset = 0; offset < MAX_LOOKAHEAD_DAYS; offset += 1) {
    const candidate = now
      .add(offset, "day")
      .hour(baseTime.hour())
      .minute(baseTime.minute())
      .second(baseTime.second())
      .millisecond(baseTime.millisecond());

    // Si la fecha candidata ya ha pasado, seguimos buscando
    if (candidate.isBefore(now)) continue;
    // Si el día de la semana de la fecha candidata no está en los días recurrentes, seguimos buscando
    if (!days.includes(getDayFromDate(candidate.toDate()))) continue;
    // Si la fecha candidata es una ocurrencia cancelada, seguimos buscando
    if (isTripOccurrenceCancelled(trip, candidate.toDate())) continue;
    return candidate;
  }

  return null;
};
