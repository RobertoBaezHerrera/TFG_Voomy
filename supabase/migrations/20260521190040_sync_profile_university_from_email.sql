-- Fase 4B.3: keep profile university verification synced with email domain.
-- The domain is the source of truth for verified university identity.

create or replace function private.sync_university_from_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  matched_university public.universities;
begin
  select *
  into matched_university
  from private.find_university_by_email_domain(new.email);

  if matched_university.id is null then
    new.university_id := null;
    new.university_name := null;
    new.campus_id := null;
    new.campus_name := null;
    new.verified := false;
  else
    new.university_id := matched_university.id;
    new.university_name := matched_university.name;
    new.verified := true;

    if new.campus_id is not null and not exists (
      select 1
      from public.campuses c
      where c.university_id = matched_university.id
        and c.id = new.campus_id
    ) then
      new.campus_id := null;
      new.campus_name := null;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_sync_university on public.profiles;

create trigger profiles_sync_university
before insert or update of email, university_id
on public.profiles
for each row
execute function private.sync_university_from_email();

revoke all on function private.sync_university_from_email() from public, anon, authenticated;
