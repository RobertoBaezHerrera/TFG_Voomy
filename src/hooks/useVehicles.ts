import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthContext } from "../store/useAuthContext";
import { useAppContext } from "../store/useAppContext";
import { queryKeys } from "../services/queryKeys";
import {
  createVehicleForCurrentUser,
  deleteVehicle,
  getVehiclesForCurrentUser,
  type CreateVehicleInput,
  type UserVehicleRow,
} from "../services/supabase/vehicles";
import type { UserVehicle } from "../types/trip";

type VehicleInput = Omit<UserVehicle, "id">;

function rowToVehicle(row: UserVehicleRow): UserVehicle {
  return {
    id: row.id,
    model: row.model,
    color: row.color ?? undefined,
    plate: row.plate ?? undefined,
    isEcoFriendly: row.is_eco_friendly,
  };
}

function toCreateInput(vehicle: VehicleInput): CreateVehicleInput {
  return {
    model: vehicle.model,
    color: vehicle.color ?? null,
    plate: vehicle.plate ?? null,
    is_eco_friendly: vehicle.isEcoFriendly ?? false,
  };
}

export function useVehicles() {
  const queryClient = useQueryClient();
  const { session, profile } = useAuthContext();
  const { isGuest } = useAppContext();
  const userId = profile?.id;
  const disabledForGuest = isGuest || !session || !userId;
  const queryKey = userId
    ? queryKeys.vehicles.byUser(userId)
    : queryKeys.vehicles;

  const vehiclesQuery = useQuery({
    queryKey,
    queryFn: () => getVehiclesForCurrentUser(userId!),
    enabled: !disabledForGuest,
    select: (rows) => rows.map(rowToVehicle),
  });

  const createMutation = useMutation({
    mutationFn: (vehicle: VehicleInput) => {
      if (disabledForGuest || !userId) {
        throw new Error("Vehicles are only available for authenticated users.");
      }

      return createVehicleForCurrentUser(userId, toCreateInput(vehicle)).then(
        rowToVehicle,
      );
    },
    onSuccess: async () => {
      if (userId) {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.vehicles.byUser(userId),
        });
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (vehicleId: string) => {
      if (disabledForGuest) {
        throw new Error("Vehicles are only available for authenticated users.");
      }

      return deleteVehicle(vehicleId);
    },
    onSuccess: async () => {
      if (userId) {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.vehicles.byUser(userId),
        });
      }
    },
  });

  const vehicles = vehiclesQuery.data ?? [];

  return {
    vehicles,
    loading: vehiclesQuery.isLoading,
    error: vehiclesQuery.error,
    empty: !vehiclesQuery.isLoading && vehicles.length === 0,
    submitting: createMutation.isPending || deleteMutation.isPending,
    disabledForGuest,
    createVehicle: createMutation.mutateAsync,
    deleteVehicle: deleteMutation.mutateAsync,
  };
}
