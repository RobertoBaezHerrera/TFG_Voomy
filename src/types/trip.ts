import type { Days } from "./recurring";

export type TripDirection = 'ida' | 'vuelta';
export type TripStatus = 'active' | 'completed' | 'cancelled';

export interface TripVehicle {
  model: string;                  // e.g. "Toyota Corolla"
  color?: string;                 // e.g. "Dark Blue"
  plate?: string;                 // partial/masked plate, e.g. "4**2 KML"
  isEcoFriendly?: boolean;        // hybrid/electric
}

// Vehículo persistido en el perfil del user (con id para selección rápida).
// El snapshot que se copia al Trip es TripVehicle (sin id).
export interface UserVehicle extends TripVehicle {
  id: string;                     // vehicle_<uuid>
}

export interface Trip {
  id: string;
  driverId: string;
  driverName: string;
  driverRating: number;
  origin: string;
  destination: string;
  originShareLink?: string;       // Enlace opcional a Google/Apple Maps (origen)
  destinationShareLink?: string;  // Enlace opcional a Google/Apple Maps (destino)
  departureTime: string;          // ISO datetime — maps to Supabase timestamptz
  endTime: string;                // ISO datetime — anchor principal de viaje finalizado
  direction: TripDirection;
  price: number;                  // EUR, 0 = free
  status: TripStatus;
  totalSeats: number;
  seatsAvailable: number;
  requestWindowMinutes: number;   // Ventana mínima en min para aceptar solicitudes antes de la salida
  preferences: {
    music: boolean;
    smoking: boolean;
    pets: boolean;
  };
  jamLink?: string;
  recurring: boolean;
  recurringDays?: Days[];
  cancelledOccurrenceDates?: string[]; // YYYY-MM-DD dates skipped for virtual recurring occurrences
  universityId?: string;
  campusId?: string;
  vehicle?: TripVehicle;          // Información del vehículo del conductor (opcional)
  createdAt: string;              // ISO timestamp — Supabase ready
  updatedAt: string;              // ISO timestamp — Supabase ready
}
