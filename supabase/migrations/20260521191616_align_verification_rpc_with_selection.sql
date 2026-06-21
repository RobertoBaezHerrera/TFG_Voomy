-- Fase 4B.5: keep manual university selection when re-verifying at login.
-- Verification is true only when the selected university matches the email domain.

create or replace function public.verify_current_user_university_email()
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  current_profile public.profiles;
  matched_university public.universities;
  selected_university public.universities;
  updated_profile public.profiles;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select *
  into current_profile
  from public.profiles p
  where p.id = current_user_id;

  if current_profile.id is null then
    raise exception 'Profile not found';
  end if;

  select *
  into matched_university
  from private.find_university_by_email_domain(current_profile.email);

  if current_profile.university_id is null then
    update public.profiles
    set
      university_name = null,
      campus_id = null,
      campus_name = null,
      verified = false
    where id = current_user_id
    returning * into updated_profile;

    return updated_profile;
  end if;

  select *
  into selected_university
  from public.universities u
  where u.id = current_profile.university_id;

  if selected_university.id is null then
    update public.profiles
    set
      university_name = null,
      campus_id = null,
      campus_name = null,
      verified = false
    where id = current_user_id
    returning * into updated_profile;

    return updated_profile;
  end if;

  update public.profiles
  set
    university_name = selected_university.name,
    campus_id = case
      when campus_id is not null and exists (
        select 1
        from public.campuses c
        where c.university_id = selected_university.id
          and c.id = campus_id
      ) then campus_id
      else null
    end,
    campus_name = case
      when campus_id is not null and exists (
        select 1
        from public.campuses c
        where c.university_id = selected_university.id
          and c.id = campus_id
      ) then campus_name
      else null
    end,
    verified = matched_university.id is not null
      and selected_university.id = matched_university.id
  where id = current_user_id
  returning * into updated_profile;

  return updated_profile;
end;
$$;

revoke all on function public.verify_current_user_university_email() from public, anon;
grant execute on function public.verify_current_user_university_email() to authenticated;
