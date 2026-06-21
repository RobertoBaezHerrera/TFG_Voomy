-- Repair UniversitySetup for restored sessions whose public profile is missing
-- or could not be loaded by the client. The client should not decide which
-- profile row to update; the database derives it from auth.uid().

create or replace function public.update_current_user_university_selection(
  selected_university_id text,
  selected_campus_id text
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  current_auth_user auth.users;
  selected_university public.universities;
  selected_campus public.campuses;
  updated_profile public.profiles;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select *
  into current_auth_user
  from auth.users u
  where u.id = current_user_id;

  if current_auth_user.id is null then
    raise exception 'Auth user not found';
  end if;

  select *
  into selected_university
  from public.universities u
  where u.id = selected_university_id;

  if selected_university.id is null then
    raise exception 'Selected university not found';
  end if;

  select *
  into selected_campus
  from public.campuses c
  where c.id = selected_campus_id
    and c.university_id = selected_university_id;

  if selected_campus.id is null then
    raise exception 'Selected campus not found for university';
  end if;

  insert into public.profiles (id, display_name, email, verified)
  values (
    current_user_id,
    coalesce(
      nullif(current_auth_user.raw_user_meta_data ->> 'display_name', ''),
      nullif(split_part(coalesce(current_auth_user.email, ''), '@', 1), ''),
      'Usuario'
    ),
    coalesce(current_auth_user.email, ''),
    false
  )
  on conflict (id) do nothing;

  update public.profiles
  set
    university_id = selected_university.id,
    university_name = selected_university.name,
    campus_id = selected_campus.id,
    campus_name = selected_campus.name
  where id = current_user_id
  returning * into updated_profile;

  if updated_profile.id is null then
    raise exception 'Profile not found';
  end if;

  return updated_profile;
end;
$$;

revoke all on function public.update_current_user_university_selection(text, text)
from public, anon;

grant execute on function public.update_current_user_university_selection(text, text)
to authenticated;
