-- Fase 4B.2: university email domains and expanded university catalog.
-- Domain lists are initial prototype data and must be verified with each university
-- before production use.

alter table public.universities
add column if not exists email_domains text[] not null default '{}'::text[];

create index if not exists universities_email_domains_gin_idx
on public.universities using gin (email_domains);

insert into public.universities (id, name, email_domains)
values
  ('uam', U&'Universidad Aut\00F3noma de Madrid', array['uam.es', 'estudiante.uam.es']),
  ('uc3m', 'Universidad Carlos III de Madrid', array['uc3m.es', 'alumnos.uc3m.es']),
  ('ucm', 'Universidad Complutense de Madrid', array['ucm.es']),
  ('upm', U&'Universidad Polit\00E9cnica de Madrid', array['upm.es', 'alumnos.upm.es']),
  ('urjc', 'Universidad Rey Juan Carlos', array['urjc.es', 'alumnos.urjc.es']),
  ('ull', 'Universidad de La Laguna', array['ull.es', 'ull.edu.es']),
  ('ulpgc', 'Universidad de Las Palmas de Gran Canaria', array['ulpgc.es'])
on conflict (id) do update
set
  name = excluded.name,
  email_domains = excluded.email_domains;

delete from public.campuses c
where c.id in ('upm_sur', 'urjc_vicalvaro')
  and not exists (
    select 1
    from public.profiles p
    where p.campus_id = c.id
  )
  and not exists (
    select 1
    from public.trips t
    where t.campus_id = c.id
  );

insert into public.campuses (id, university_id, name)
values
  ('uam_cantoblanco', 'uam', 'Cantoblanco'),
  ('uam_medicina', 'uam', 'Medicina (La Paz)'),
  ('uc3m_getafe', 'uc3m', 'Getafe'),
  ('uc3m_leganes', 'uc3m', U&'Legan\00E9s'),
  ('uc3m_colmenarejo', 'uc3m', 'Colmenarejo'),
  ('uc3m_puertadetoledo', 'uc3m', 'Madrid-Puerta de Toledo'),
  ('ucm_moncloa', 'ucm', 'Moncloa'),
  ('ucm_somosaguas', 'ucm', 'Somosaguas'),
  ('ucm_centro', 'ucm', 'Madrid-Centro'),
  ('upm_moncloa', 'upm', 'Moncloa (Ciudad Universitaria)'),
  ('upm_montegancedo', 'upm', 'Montegancedo'),
  ('upm_campussur', 'upm', 'Campus Sur (Vallecas)'),
  ('upm_madridciudad', 'upm', 'Madrid Ciudad'),
  ('urjc_mostoles', 'urjc', U&'M\00F3stoles'),
  ('urjc_alcorcon', 'urjc', U&'Alcorc\00F3n'),
  ('urjc_fuenlabrada', 'urjc', 'Fuenlabrada'),
  ('urjc_madrid', 'urjc', U&'Madrid (Vic\00E1lvaro / Quintana)'),
  ('urjc_aranjuez', 'urjc', 'Aranjuez'),
  ('ull_central', 'ull', 'Central'),
  ('ull_anchieta', 'ull', 'Anchieta'),
  ('ull_guajara', 'ull', 'Guajara'),
  ('ull_ofra', 'ull', 'Ofra'),
  ('ull_santacruz', 'ull', 'Santa Cruz'),
  ('ull_campussur', 'ull', 'Campus del Sur'),
  ('ulpgc_tafira', 'ulpgc', 'Tafira'),
  ('ulpgc_obelisco', 'ulpgc', 'Obelisco'),
  ('ulpgc_sancristobal', 'ulpgc', U&'San Crist\00F3bal (Ciencias de la Salud)'),
  ('ulpgc_montanacardones', 'ulpgc', U&'Monta\00F1a Cardones (Arucas)'),
  ('ulpgc_sanroque', 'ulpgc', 'San Roque'),
  ('ulpgc_lanzarote', 'ulpgc', 'Lanzarote'),
  ('ulpgc_fuerteventura', 'ulpgc', 'Fuerteventura')
on conflict (id) do update
set
  university_id = excluded.university_id,
  name = excluded.name;

create or replace function private.email_domain_from_email(email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(lower(split_part(trim(email), '@', 2)), '');
$$;

create or replace function private.find_university_by_email_domain(email text)
returns public.universities
language sql
stable
set search_path = ''
as $$
  select u
  from public.universities u
  where u.email_domains @> array[private.email_domain_from_email(email)]
  order by u.name
  limit 1;
$$;

create or replace function public.verify_current_user_university_email()
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  matched_university public.universities;
  updated_profile public.profiles;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select *
  into matched_university
  from private.find_university_by_email_domain((
    select p.email
    from public.profiles p
    where p.id = current_user_id
  ));

  if matched_university.id is null then
    update public.profiles
    set verified = false
    where id = current_user_id
    returning * into updated_profile;
  else
    update public.profiles
    set
      university_id = matched_university.id,
      university_name = matched_university.name,
      verified = true
    where id = current_user_id
    returning * into updated_profile;
  end if;

  return updated_profile;
end;
$$;

revoke all on function private.email_domain_from_email(text) from public, anon, authenticated;
revoke all on function private.find_university_by_email_domain(text) from public, anon, authenticated;
revoke all on function public.verify_current_user_university_email() from public, anon;
grant execute on function public.verify_current_user_university_email() to authenticated;

create or replace function private.handle_new_user()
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

  insert into public.profiles (
    id,
    display_name,
    email,
    verified,
    university_id,
    university_name
  )
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Usuario'
    ),
    coalesce(new.email, ''),
    matched_university.id is not null,
    matched_university.id,
    matched_university.name
  );

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;
