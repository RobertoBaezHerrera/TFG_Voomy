import React, { createContext, useState, ReactNode, useCallback } from "react";
import dayjs from "dayjs";
import uuid from "react-native-uuid";
import { Trip, UserVehicle } from "../types/trip";
import { User } from "../types/user";
import { SeatRequest, RequestStatus } from "../types/request";
import { TripRating, TripRatingRole } from "../types/rating";
import type { RecurringBooking } from "../types/recurring";
import { mockTrips } from "../mock/trips";
import { createMockUser } from "../utils/createMockUser";
import {
  getNextTripOccurrence,
  isRecurringTrip,
  toDateKey,
} from "../utils/recurring";
import {
  getNextRequestableTripOccurrence,
  isTripRequestWindowOpen,
} from "../utils/tripAvailability";

export interface PendingRating {
  tripId: string;
  trip: Trip;
  rateeId: string;
  rateeName: string;
  rateeRole: TripRatingRole;
}

interface AppState {
  currentUser: User | null;
  isGuest: boolean;
  trips: Trip[];
  requests: SeatRequest[];
  ratings: TripRating[];
  recurringBookings: RecurringBooking[];
  login: (user: User, isGuest?: boolean) => void;
  loginAsGuest: (displayName?: string) => void;
  logout: () => void;
  addTrip: (trip: Trip) => void;
  addTrips: (trips: Trip[]) => void;
  requestSeat: (
    tripId: string,
    options?: { repeatRecurring?: boolean },
  ) => void;
  cancelRequest: (requestId: string) => void;
  cancelTrip: (tripId: string) => void;
  cancelNextTripOccurrence: (tripId: string) => void;
  cancelRecurringTrip: (tripId: string) => void;
  respondToRequest: (
    requestId: string,
    decision: "accepted" | "rejected",
  ) => void;
  addRating: (input: Omit<TripRating, "id" | "createdAt">) => void;
  getPendingRatingsFor: (userId: string) => PendingRating[];
  getRecurringBookingsForUser: (userId: string) => RecurringBooking[];
  getRecurringBookingForTrip: (
    userId: string,
    tripId: string,
  ) => RecurringBooking | undefined;
  cancelRecurringBooking: (id: string) => void;
  getRequestsForDriver: (driverId: string) => SeatRequest[];
  getRequestsForUser: (userId: string) => SeatRequest[];
  setUserUniversity: (
    universityId: string,
    universityName: string,
    campusId: string,
    campusName: string,
  ) => void;
  updateProfile: (fields: Partial<User>) => void;
  addVehicle: (vehicle: Omit<UserVehicle, "id">) => UserVehicle;
  removeVehicle: (id: string) => void;
}

// Estado inicial con funciones vacías para evitar errores de tipo
const defaultAppState: AppState = {
  currentUser: null,
  isGuest: false,
  trips: [],
  requests: [],
  ratings: [],
  recurringBookings: [],
  login: () => {
    throw new Error("AppContext: login must be called within AppProvider");
  },
  loginAsGuest: () => {
    throw new Error(
      "AppContext: loginAsGuest must be called within AppProvider",
    );
  },
  logout: () => {
    throw new Error("AppContext: logout must be called within AppProvider");
  },
  addTrip: () => {
    throw new Error("AppContext: addTrip must be called within AppProvider");
  },
  addTrips: () => {
    throw new Error("AppContext: addTrips must be called within AppProvider");
  },
  requestSeat: () => {
    throw new Error(
      "AppContext: requestSeat must be called within AppProvider",
    );
  },
  cancelRequest: () => {
    throw new Error(
      "AppContext: cancelRequest must be called within AppProvider",
    );
  },
  cancelTrip: () => {
    throw new Error("AppContext: cancelTrip must be called within AppProvider");
  },
  cancelNextTripOccurrence: () => {
    throw new Error(
      "AppContext: cancelNextTripOccurrence must be called within AppProvider",
    );
  },
  cancelRecurringTrip: () => {
    throw new Error(
      "AppContext: cancelRecurringTrip must be called within AppProvider",
    );
  },
  respondToRequest: () => {
    throw new Error(
      "AppContext: respondToRequest must be called within AppProvider",
    );
  },
  addRating: () => {
    throw new Error("AppContext: addRating must be called within AppProvider");
  },
  getPendingRatingsFor: () => {
    throw new Error(
      "AppContext: getPendingRatingsFor must be called within AppProvider",
    );
  },
  getRecurringBookingsForUser: () => {
    throw new Error(
      "AppContext: getRecurringBookingsForUser must be called within AppProvider",
    );
  },
  getRecurringBookingForTrip: () => {
    throw new Error(
      "AppContext: getRecurringBookingForTrip must be called within AppProvider",
    );
  },
  cancelRecurringBooking: () => {
    throw new Error(
      "AppContext: cancelRecurringBooking must be called within AppProvider",
    );
  },
  getRequestsForDriver: () => {
    throw new Error(
      "AppContext: getRequestsForDriver must be called within AppProvider",
    );
  },
  getRequestsForUser: () => {
    throw new Error(
      "AppContext: getRequestsForUser must be called within AppProvider",
    );
  },
  setUserUniversity: () => {
    throw new Error(
      "AppContext: setUserUniversity must be called within AppProvider",
    );
  },
  updateProfile: () => {
    throw new Error(
      "AppContext: updateProfile must be called within AppProvider",
    );
  },
  addVehicle: () => {
    throw new Error("AppContext: addVehicle must be called within AppProvider");
  },
  removeVehicle: () => {
    throw new Error(
      "AppContext: removeVehicle must be called within AppProvider",
    );
  },
};

export const AppContext = createContext<AppState>(defaultAppState);

const getRequestOccurrenceDate = (request: SeatRequest, trip?: Trip) =>
  request.occurrenceDate ?? trip?.departureTime;

const isSameOccurrenceDay = (request: SeatRequest, occurrenceDate: string) =>
  toDateKey(request.occurrenceDate) === occurrenceDate;

export function AppProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [trips, setTrips] = useState<Trip[]>(mockTrips);
  const [requests, setRequests] = useState<SeatRequest[]>([]);
  const [ratings, setRatings] = useState<TripRating[]>([]);
  const [recurringBookings, setRecurringBookings] = useState<
    RecurringBooking[]
  >([]);

  const seedRatingDemo = useCallback(
    (user: User) => {
      const hasUserRatingState =
        ratings.some(
          (rating) => rating.raterId === user.id || rating.rateeId === user.id,
        ) ||
        requests.some(
          (request) =>
            request.requesterId === user.id || request.driverId === user.id,
        );

      if (hasUserRatingState) return;

      const passengerTemplate = mockTrips.find(
        (trip) => trip.id === "seed_rating_passenger",
      );
      const driverTemplate = mockTrips.find(
        (trip) => trip.id === "seed_rating_driver",
      );
      if (!passengerTemplate || !driverTemplate) return;

      const createdAt = dayjs().subtract(1, "day").toISOString();
      const passengerTripId = `seed_rating_passenger_${user.id}`;
      const driverTripId = `seed_rating_driver_${user.id}`;

      const seedTrips: Trip[] = [
        {
          ...passengerTemplate,
          id: passengerTripId,
          destination: user.campusName ?? passengerTemplate.destination,
          universityId: user.universityId,
          campusId: user.campusId,
          createdAt,
          updatedAt: createdAt,
        },
        {
          ...driverTemplate,
          id: driverTripId,
          driverId: user.id,
          driverName: user.displayName,
          driverRating: user.rating ?? driverTemplate.driverRating,
          origin: user.campusName ?? driverTemplate.origin,
          universityId: user.universityId,
          campusId: user.campusId,
          createdAt,
          updatedAt: createdAt,
        },
      ];

      const seedRequests: SeatRequest[] = [
        {
          id: `seed_request_passenger_${user.id}`,
          tripId: passengerTripId,
          occurrenceDate: passengerTemplate.departureTime,
          requesterId: user.id,
          requesterName: user.displayName,
          driverId: passengerTemplate.driverId,
          status: "accepted",
          createdAt,
        },
        {
          id: `seed_request_driver_${user.id}`,
          tripId: driverTripId,
          occurrenceDate: driverTemplate.departureTime,
          requesterId: "mock_user_2",
          requesterName: "Carlos Perez",
          driverId: user.id,
          status: "accepted",
          createdAt,
        },
      ];

      setTrips((prev) =>
        prev.some(
          (trip) => trip.id === passengerTripId || trip.id === driverTripId,
        )
          ? prev
          : [...seedTrips, ...prev],
      );
      setRequests((prev) =>
        prev.some(
          (request) =>
            request.id === seedRequests[0].id ||
            request.id === seedRequests[1].id,
        )
          ? prev
          : [...seedRequests, ...prev],
      );
    },
    [ratings, requests],
  );

  const login = useCallback(
    (user: User, isGuest: boolean = false) => {
      setCurrentUser(user);
      setIsGuest(isGuest);
      if (!isGuest && user.universityId && user.campusId) {
        seedRatingDemo(user);
      }
    },
    [seedRatingDemo],
  );

  const loginAsGuest = useCallback(
    (displayName?: string) => {
      const guestUser = createMockUser(displayName + "@guest.local");
      login(guestUser, true);
    },
    [login],
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    setIsGuest(false);
    setTrips(mockTrips);
    setRequests([]);
    setRatings([]);
    setRecurringBookings([]);
  }, []);

  const addTrip = useCallback((trip: Trip) => {
    setTrips((prev) => [trip, ...prev]);
  }, []);

  const addTrips = useCallback((newTrips: Trip[]) => {
    setTrips((prev) => [...newTrips, ...prev]);
  }, []);

  const requestSeat = useCallback(
    (tripId: string, options?: { repeatRecurring?: boolean }) => {
      if (!currentUser) return;

      const trip = trips.find((t) => t.id === tripId);
      if (
        !trip ||
        trip.driverId === currentUser.id ||
        trip.status !== "active" ||
        trip.seatsAvailable <= 0 ||
        !isTripRequestWindowOpen(trip)
      )
        return;

      const existingRequest = requests.find(
        (r) =>
          r.tripId === tripId &&
          r.requesterId === currentUser.id &&
          (r.status === "pending" || r.status === "accepted"),
      );
      if (existingRequest) return;

      const nextOccurrence = getNextRequestableTripOccurrence(trip);
      const occurrenceDate = (
        nextOccurrence?.toDate() ?? new Date(trip.departureTime)
      ).toISOString();

      const newRequest: SeatRequest = {
        id: `request_${uuid.v4()}`,
        tripId,
        occurrenceDate,
        requesterId: currentUser.id,
        requesterName: currentUser.displayName,
        driverId: trip.driverId,
        status: "pending",
        repeatRecurring: options?.repeatRecurring && isRecurringTrip(trip),
        createdAt: new Date().toISOString(),
      };

      setRequests((prev) => [...prev, newRequest]);
    },
    [currentUser, requests, trips],
  );

  const cancelRequest = useCallback(
    (requestId: string) => {
      if (!currentUser) return;
      const request = requests.find((r) => r.id === requestId);
      if (!request) return;
      if (request.requesterId !== currentUser.id) return;
      if (request.status !== "pending" && request.status !== "accepted") return;
      const trip = trips.find((t) => t.id === request.tripId);
      if (!trip || trip.status !== "active") return;

      const occurrenceDate = getRequestOccurrenceDate(request, trip);
      const canReturnSeat =
        request.status === "accepted" &&
        !!occurrenceDate &&
        !dayjs(occurrenceDate).isBefore(dayjs());

      // Si estaba aceptada y no corresponde a una ocurrencia pasada, devuelve la plaza.
      if (canReturnSeat) {
        setTrips((prev) =>
          prev.map((t) =>
            t.id === request.tripId
              ? { ...t, seatsAvailable: t.seatsAvailable + 1 }
              : t,
          ),
        );
      }

      setRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? { ...r, status: "cancelled" as RequestStatus }
            : r,
        ),
      );
      setRecurringBookings((prev) =>
        prev.map((booking) =>
          booking.tripId === request.tripId &&
          booking.userId === request.requesterId
            ? {
                ...booking,
                active: false,
                updatedAt: new Date().toISOString(),
              }
            : booking,
        ),
      );
    },
    [currentUser, requests, trips],
  );

  const cancelTrip = useCallback(
    (tripId: string) => {
      if (!currentUser) return;
      setTrips((prev) =>
        prev.map((trip) =>
          trip.id === tripId &&
          trip.driverId === currentUser.id &&
          trip.status === "active"
            ? {
                ...trip,
                status: "cancelled" as const,
                updatedAt: new Date().toISOString(),
              }
            : trip,
        ),
      );
      setRequests((prev) =>
        prev.map((request) =>
          request.tripId === tripId &&
          (request.status === "pending" || request.status === "accepted")
            ? { ...request, status: "cancelled" as RequestStatus }
            : request,
        ),
      );
    },
    [currentUser],
  );

  const cancelNextTripOccurrence = useCallback(
    (tripId: string) => {
      if (!currentUser) return;
      const trip = trips.find((candidate) => candidate.id === tripId);
      if (
        !trip ||
        trip.driverId !== currentUser.id ||
        trip.status !== "active"
      ) {
        return;
      }
      const nextOccurrence = getNextTripOccurrence(trip);
      if (!nextOccurrence) return;
      const occurrenceDate = toDateKey(nextOccurrence.toDate());
      const cancelledAt = new Date().toISOString();
      const acceptedRequestsForOccurrence = requests.filter(
        (request) =>
          request.tripId === tripId &&
          request.status === "accepted" &&
          isSameOccurrenceDay(request, occurrenceDate),
      );

      setTrips((prev) =>
        prev.map((currentTrip) => {
          if (currentTrip.id !== tripId) return currentTrip;
          const cancelledOccurrenceDates = Array.from(
            new Set([
              ...(currentTrip.cancelledOccurrenceDates ?? []),
              occurrenceDate,
            ]),
          );
          return {
            ...currentTrip,
            cancelledOccurrenceDates,
            seatsAvailable:
              currentTrip.seatsAvailable + acceptedRequestsForOccurrence.length,
            updatedAt: cancelledAt,
          };
        }),
      );
      setRequests((prev) =>
        prev.map((request) =>
          request.tripId === tripId &&
          request.status === "accepted" &&
          isSameOccurrenceDay(request, occurrenceDate)
            ? { ...request, status: "cancelled" as RequestStatus }
            : request,
        ),
      );
    },
    [currentUser, requests, trips],
  );

  const cancelRecurringTrip = useCallback(
    (tripId: string) => {
      if (!currentUser) return;
      setTrips((prev) =>
        prev.map((trip) =>
          trip.id === tripId &&
          trip.driverId === currentUser.id &&
          trip.status === "active"
            ? {
                ...trip,
                status: "cancelled" as const,
                updatedAt: new Date().toISOString(),
              }
            : trip,
        ),
      );
      setRequests((prev) =>
        prev.map((request) =>
          request.tripId === tripId &&
          (request.status === "pending" || request.status === "accepted")
            ? { ...request, status: "cancelled" as RequestStatus }
            : request,
        ),
      );
      setRecurringBookings((prev) =>
        prev.map((booking) =>
          booking.tripId === tripId
            ? {
                ...booking,
                active: false,
                updatedAt: new Date().toISOString(),
              }
            : booking,
        ),
      );
    },
    [currentUser],
  );

  const respondToRequest = useCallback(
    (requestId: string, decision: "accepted" | "rejected") => {
      if (!currentUser) return;
      const request = requests.find((r) => r.id === requestId);
      if (!request) return;
      if (request.driverId !== currentUser.id) return;
      if (request.status !== "pending") return;

      if (decision === "accepted") {
        const trip = trips.find((t) => t.id === request.tripId);
        if (!trip || trip.status !== "active" || trip.seatsAvailable <= 0)
          return;

        setTrips((prev) =>
          prev.map((t) =>
            t.id === request.tripId
              ? { ...t, seatsAvailable: t.seatsAvailable - 1 }
              : t,
          ),
        );

        if (request.repeatRecurring && isRecurringTrip(trip)) {
          const now = new Date().toISOString();
          setRecurringBookings((prev) => {
            const existing = prev.find(
              (booking) =>
                booking.tripId === trip.id &&
                booking.userId === request.requesterId,
            );
            if (existing) {
              return prev.map((booking) =>
                booking.id === existing.id
                  ? {
                      ...booking,
                      days: trip.recurringDays ?? [],
                      active: true,
                      updatedAt: now,
                    }
                  : booking,
              );
            }
            return [
              {
                id: `recurring_booking_${uuid.v4()}`,
                tripId: trip.id,
                userId: request.requesterId,
                days: trip.recurringDays ?? [],
                active: true,
                createdAt: now,
                updatedAt: now,
              },
              ...prev,
            ];
          });
        }
      }

      setRequests((prev) =>
        prev.map((req) =>
          req.id === requestId
            ? { ...req, status: decision as RequestStatus }
            : req,
        ),
      );
    },
    [currentUser, requests, trips],
  );

  const getRecurringBookingsForUser = useCallback(
    (userId: string) => {
      return recurringBookings.filter(
        (booking) => booking.userId === userId && booking.active,
      );
    },
    [recurringBookings],
  );

  const getRecurringBookingForTrip = useCallback(
    (userId: string, tripId: string) => {
      return recurringBookings.find(
        (booking) =>
          booking.userId === userId &&
          booking.tripId === tripId &&
          booking.active,
      );
    },
    [recurringBookings],
  );

  const cancelRecurringBooking = useCallback(
    (id: string) => {
      if (!currentUser) return;
      setRecurringBookings((prev) =>
        prev.map((booking) =>
          booking.id === id && booking.userId === currentUser.id
            ? {
                ...booking,
                active: false,
                updatedAt: new Date().toISOString(),
              }
            : booking,
        ),
      );
    },
    [currentUser],
  );

  const addRating = useCallback(
    (input: Omit<TripRating, "id" | "createdAt">) => {
      const newRating: TripRating = {
        ...input,
        id: `rating_${uuid.v4()}`,
        createdAt: new Date().toISOString(),
      };

      setRatings((prev) => {
        const next = [...prev, newRating];

        setCurrentUser((user) => {
          if (!user || user.id !== newRating.rateeId) return user;

          const userRatings = next.filter(
            (rating) => rating.rateeId === user.id,
          );
          const average =
            userRatings.reduce((sum, rating) => sum + rating.score, 0) /
            userRatings.length;

          return { ...user, rating: Math.round(average * 100) / 100 };
        });

        return next;
      });
    },
    [],
  );

  const getPendingRatingsFor = useCallback(
    (userId: string): PendingRating[] => {
      const now = dayjs();
      const isCompleted = (trip: Trip) =>
        trip.status !== "cancelled" &&
        !dayjs(trip.endTime).add(15, "minute").isAfter(now);

      const hasRating = (tripId: string, rateeId: string) =>
        ratings.some(
          (rating) =>
            rating.tripId === tripId &&
            rating.raterId === userId &&
            rating.rateeId === rateeId,
        );

      const pending: PendingRating[] = [];

      trips.filter(isCompleted).forEach((trip) => {
        const acceptedRequests = requests.filter(
          (request) =>
            request.tripId === trip.id && request.status === "accepted",
        );

        const userAcceptedRequest = acceptedRequests.find(
          (request) => request.requesterId === userId,
        );

        if (userAcceptedRequest && !hasRating(trip.id, trip.driverId)) {
          pending.push({
            tripId: trip.id,
            trip,
            rateeId: trip.driverId,
            rateeName: trip.driverName,
            rateeRole: "driver",
          });
        }

        if (trip.driverId === userId) {
          acceptedRequests.forEach((request) => {
            if (!hasRating(trip.id, request.requesterId)) {
              pending.push({
                tripId: trip.id,
                trip,
                rateeId: request.requesterId,
                rateeName: request.requesterName,
                rateeRole: "passenger",
              });
            }
          });
        }
      });

      return pending.sort(
        (a, b) =>
          new Date(a.trip.endTime).getTime() -
          new Date(b.trip.endTime).getTime(),
      );
    },
    [ratings, requests, trips],
  );

  const getRequestsForDriver = useCallback(
    (driverId: string) => {
      return requests.filter((r) => r.driverId === driverId);
    },
    [requests],
  );

  const getRequestsForUser = useCallback(
    (userId: string) => {
      return requests.filter((r) => r.requesterId === userId);
    },
    [requests],
  );

  const setUserUniversity = useCallback(
    (
      universityId: string,
      universityName: string,
      campusId: string,
      campusName: string,
    ) => {
      setCurrentUser((prev) =>
        prev
          ? { ...prev, universityId, universityName, campusId, campusName }
          : prev,
      );
    },
    [],
  );

  const updateProfile = useCallback((fields: Partial<User>) => {
    setCurrentUser((prev) => (prev ? { ...prev, ...fields } : prev));
  }, []);

  // Compatibilidad temporal para dominio in-memory hasta migrar trips.
  // Profile/CreateTrip ya usan user_vehicles en Supabase para usuarios reales.
  const addVehicle = useCallback(
    (vehicle: Omit<UserVehicle, "id">): UserVehicle => {
      const newVehicle: UserVehicle = {
        ...vehicle,
        id: `vehicle_${uuid.v4()}`,
      };
      setCurrentUser((prev) => {
        if (!prev) return prev;
        const vehicles = [...(prev.vehicles ?? []), newVehicle];
        return { ...prev, vehicles };
      });
      return newVehicle;
    },
    [],
  );

  const removeVehicle = useCallback((id: string) => {
    setCurrentUser((prev) => {
      if (!prev || !prev.vehicles) return prev;
      return { ...prev, vehicles: prev.vehicles.filter((v) => v.id !== id) };
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        currentUser,
        isGuest,
        trips,
        requests,
        ratings,
        recurringBookings,
        login,
        loginAsGuest,
        logout,
        addTrip,
        addTrips,
        requestSeat,
        cancelRequest,
        cancelTrip,
        cancelNextTripOccurrence,
        cancelRecurringTrip,
        respondToRequest,
        addRating,
        getPendingRatingsFor,
        getRecurringBookingsForUser,
        getRecurringBookingForTrip,
        cancelRecurringBooking,
        getRequestsForDriver,
        getRequestsForUser,
        setUserUniversity,
        updateProfile,
        addVehicle,
        removeVehicle,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
