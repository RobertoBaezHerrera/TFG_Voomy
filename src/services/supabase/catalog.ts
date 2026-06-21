import { supabase } from "./client";

function getEmailDomain(email: string) {
  const domain = email.trim().toLowerCase().split("@")[1];
  return domain || null;
}

export async function getUniversities() {
  const { data, error } = await supabase
    .from("universities")
    .select("*")
    .order("name", { ascending: true });

  if (error) {
    throw error;
  }

  return data;
}

export async function findUniversityByEmailDomain(email: string) {
  const domain = getEmailDomain(email);

  if (!domain) {
    return null;
  }

  const { data, error } = await supabase
    .from("universities")
    .select("*")
    .contains("email_domains", [domain])
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function getCampusesByUniversity(universityId: string) {
  const { data, error } = await supabase
    .from("campuses")
    .select("*")
    .eq("university_id", universityId)
    .order("name", { ascending: true });

  if (error) {
    throw error;
  }

  return data;
}
