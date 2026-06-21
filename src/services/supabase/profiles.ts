import { supabase } from "./client";
import type { Database } from "../../types/supabase";

type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];
export type EditableProfileFields = Pick<
  ProfileUpdate,
  "display_name" | "bio" | "music_preferences" | "travel_preferences"
>;

export async function getProfileById(userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function updateProfile(
  userId: string,
  fields: EditableProfileFields,
) {
  const { data, error } = await supabase
    .from("profiles")
    .update(fields)
    .eq("id", userId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function verifyCurrentUserUniversityEmail() {
  const { data, error } = await supabase.rpc(
    "verify_current_user_university_email",
  );

  if (error) {
    throw error;
  }

  return data;
}

export async function updateCurrentUserUniversitySelection(
  universityId: string,
  campusId: string,
) {
  const { data, error } = await supabase.rpc(
    "update_current_user_university_selection",
    {
      selected_university_id: universityId,
      selected_campus_id: campusId,
    },
  );

  if (error) {
    throw error;
  }

  return data;
}
