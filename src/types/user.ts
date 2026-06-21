import type { UserVehicle } from "./trip";

export interface User {
  id: string;
  displayName: string;
  email: string;
  verified: boolean;
  bio?: string;
  musicPreferences: string[];
  travelPreferences: string[];
  universityId?: string;
  universityName?: string;
  campusId?: string;
  campusName?: string;
  // Stats — fallback se calcula en runtime si no están definidos
  tripsCompleted?: number;
  rating?: number;                // 0..5
  // Vehículos guardados para selección rápida al crear un viaje.
  vehicles?: UserVehicle[];
}
