// Centraliza los queryKey de TanStack Query: arrays estables para cache, deduplicacion e invalidacion consistente por recurso y parametros.

const vehiclesKey = ["vehicles"] as const;
const tripsKey = ["trips"] as const;
const requestsKey = ["requests"] as const;
const activityKey = ["activity"] as const;
const ratingsKey = ["ratings"] as const;
const recurringKey = ["recurring"] as const;

type TripsFeedParams = {
  universityId?: string | null;
  campusId?: string | null;
};

export const queryKeys = {
  vehicles: Object.assign(vehiclesKey, {
    byUser: (userId: string) => ["vehicles", "by-user", userId] as const,
  }),
  trips: Object.assign(tripsKey, {
    feed: (
      { universityId, campusId }: TripsFeedParams, // Se usa cuando se muestra viajes segun universidad y campus
    ) => ["trips", "feed", universityId ?? null, campusId ?? null] as const,
    detail: (tripId: string) => ["trips", "detail", tripId] as const, // Se usa para mostrar detalles de un viaje específico
    byDriver: (driverId: string) => ["trips", "by-driver", driverId] as const, // Se usa para mostrar mis viajes como conductor
  }),
  requests: Object.assign(requestsKey, {
    incoming: (userId: string) => ["requests", "incoming", userId] as const,
    outgoing: (userId: string) => ["requests", "outgoing", userId] as const,
    byTrip: (tripId: string) => ["requests", "by-trip", tripId] as const,
  }),
  activity: Object.assign(activityKey, {
    history: (userId: string) => ["activity", "history", userId] as const,
  }),
  ratings: Object.assign(ratingsKey, {
    pending: (userId: string) => ["ratings", "pending", userId] as const,
  }),
  recurring: Object.assign(recurringKey, {
    bookings: (userId: string) =>
      ["recurring", "bookings", userId] as const,
  }),
};
