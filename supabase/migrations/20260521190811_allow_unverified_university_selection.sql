-- Fase 4B.4: allow choosing a different university while deriving verification.
-- A profile is verified only when the selected university matches the email domain.

create or replace function private.sync_university_from_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  matched_university public.universities;
  selected_university public.universities;
begin
  select *
  into matched_university
  from private.find_university_by_email_domain(new.email);

  if new.university_id is null then
    new.university_name := null;
    new.campus_id := null;
    new.campus_name := null;
    new.verified := false;
    return new;
  end if;

  select *
  into selected_university
  from public.universities u
  where u.id = new.university_id;

  if selected_university.id is null then
    new.university_name := null;
    new.campus_id := null;
    new.campus_name := null;
    new.verified := false;
    return new;
  end if;

  new.university_name := selected_university.name;
  new.verified := matched_university.id is not null
    and selected_university.id = matched_university.id;

  if new.campus_id is not null and not exists (
    select 1
    from public.campuses c
    where c.university_id = selected_university.id
      and c.id = new.campus_id
  ) then
    new.campus_id := null;
    new.campus_name := null;
  end if;

  return new;
end;
$$;

revoke all on function private.sync_university_from_email() from public, anon, authenticated;
