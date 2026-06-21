export enum Days {
  Monday = "Monday",
  Tuesday = "Tuesday",
  Wednesday = "Wednesday",
  Thursday = "Thursday",
  Friday = "Friday",
  Saturday = "Saturday",
  Sunday = "Sunday",
}

export type Weekday = Days;

export interface RecurringBooking {
  id: string;
  tripId: string;
  userId: string;
  days: Days[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}
