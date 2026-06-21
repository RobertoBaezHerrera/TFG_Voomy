import { supabase } from "./client";
import type { Database } from "../../types/supabase";

export type UserVehicleRow =
  Database["public"]["Tables"]["user_vehicles"]["Row"];
type UserVehicleInsert =
  Database["public"]["Tables"]["user_vehicles"]["Insert"];

export type CreateVehicleInput = Pick<
  UserVehicleInsert,
  "model" | "color" | "plate" | "is_eco_friendly"
>;

async function requireCurrentSession(userId?: string) {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  const sessionUserId = data.session?.user.id;
  const isAnonymousUser = data.session?.user.is_anonymous === true;
  if (
    !sessionUserId ||
    isAnonymousUser ||
    (userId && sessionUserId !== userId)
  ) {
    throw new Error("A real Supabase session is required.");
  }

  return sessionUserId;
}

export async function getVehiclesForCurrentUser(userId: string) {
  await requireCurrentSession(userId);

  const { data, error } = await supabase
    .from("user_vehicles")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return data;
}

export async function createVehicleForCurrentUser(
  userId: string,
  input: CreateVehicleInput,
) {
  await requireCurrentSession(userId);

  const { data, error } = await supabase
    .from("user_vehicles")
    .insert({
      user_id: userId,
      model: input.model,
      color: input.color ?? null,
      plate: input.plate ?? null,
      is_eco_friendly: input.is_eco_friendly ?? false,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function deleteVehicle(vehicleId: string) {
  await requireCurrentSession();

  const { error } = await supabase
    .from("user_vehicles")
    .delete()
    .eq("id", vehicleId);

  if (error) {
    throw error;
  }
}
