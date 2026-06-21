-- Fase 3A: initial Supabase schema for Voomy.
-- UI connection and AppContext migration are intentionally out of scope.

create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.trip_direction as enum ('ida', 'vuelta');
create type public.trip_status as enum ('active', 'completed', 'cancelled');
create type public.request_status as enum (
  'pending',
  'accepted',
  'rejected',
  'cancelled'
);
create type public.trip_rating_role as enum ('driver', 'passenger');
create type public.weekday as enum (
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday'
);

create table public.universities (
  id text primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.campuses (
  id text primary key,
  university_id text not null references public.universities(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  constraint campuses_university_id_id_key unique (university_id, id)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  email text not null,
  role text not null default 'user',
  verified boolean not null default false,
  bio text,
  music_preferences text[] not null default '{}'::text[],
  travel_preferences text[] not null default '{}'::text[],
  university_id text references public.universities(id),
  university_name text,
  campus_id text,
  campus_name text,
  trips_completed integer not null default 0,
  rating numeric(3,2) not null default 5.00,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_campus_requires_university_chk check (
    campus_id is null or university_id is not null
  ),
  constraint profiles_campus_university_fk foreign key (university_id, campus_id)
    references public.campuses(university_id, id),
  constraint profiles_role_chk check (role in ('user', 'admin')),
  constraint profiles_trips_completed_chk check (trips_completed >= 0),
  constraint profiles_rating_chk check (rating >= 0 and rating <= 5)
);

create table public.user_vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  model text not null,
  color text,
  plate text,
  is_eco_friendly boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id),
  driver_name text not null,
  driver_rating numeric(3,2) not null default 5.00,
  origin text not null,
  destination text not null,
  origin_share_link text,
  destination_share_link text,
  departure_time timestamptz not null,
  end_time timestamptz not null,
  direction public.trip_direction not null,
  price numeric(8,2) not null default 0,
  status public.trip_status not null default 'active',
  total_seats integer not null,
  seats_available integer not null,
  request_window_minutes integer not null default 30,
  music boolean not null default false,
  smoking boolean not null default false,
  pets boolean not null default false,
  jam_link text,
  recurring boolean not null default false,
  recurring_days public.weekday[] not null default '{}'::public.weekday[],
  cancelled_occurrence_dates date[] not null default '{}'::date[],
  university_id text references public.universities(id),
  campus_id text,
  vehicle jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_campus_requires_university_chk check (
    campus_id is null or university_id is not null
  ),
  constraint trips_campus_university_fk foreign key (university_id, campus_id)
    references public.campuses(university_id, id),
  constraint trips_driver_rating_chk check (
    driver_rating >= 0 and driver_rating <= 5
  ),
  constraint trips_price_chk check (price >= 0),
  constraint trips_request_window_minutes_chk check (
    request_window_minutes between 5 and 240
  ),
  constraint trips_seats_total_chk check (total_seats between 1 and 6),
  constraint trips_seats_available_chk check (
    seats_available >= 0 and seats_available <= total_seats
  ),
  constraint trips_time_order_chk check (end_time > departure_time),
  constraint trips_recurring_days_chk check (
    recurring = false or cardinality(recurring_days) > 0
  ),
  constraint trips_vehicle_object_chk check (
    vehicle is null or jsonb_typeof(vehicle) = 'object'
  )
);

create table public.seat_requests (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  occurrence_date timestamptz not null,
  requester_id uuid not null references public.profiles(id),
  requester_name text not null,
  driver_id uuid not null references public.profiles(id),
  status public.request_status not null default 'pending',
  repeat_recurring boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint seat_requests_no_self_request_chk check (requester_id <> driver_id)
);

create table public.recurring_bookings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  days public.weekday[] not null default '{}'::public.weekday[],
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recurring_bookings_days_chk check (cardinality(days) > 0)
);

create table public.trip_ratings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  rater_id uuid not null references public.profiles(id) on delete cascade,
  ratee_id uuid not null references public.profiles(id) on delete cascade,
  ratee_role public.trip_rating_role not null,
  score smallint not null,
  created_at timestamptz not null default now(),
  constraint trip_ratings_score_chk check (score between 1 and 5),
  constraint trip_ratings_no_self_rating_chk check (rater_id <> ratee_id),
  constraint trip_ratings_unique_counterpart unique (trip_id, rater_id, ratee_id)
);

create index campuses_university_id_idx
  on public.campuses (university_id);

create index profiles_university_campus_idx
  on public.profiles (university_id, campus_id);

create index user_vehicles_user_id_idx
  on public.user_vehicles (user_id, created_at desc);

create index trips_feed_idx
  on public.trips (university_id, campus_id, status, departure_time);

create index trips_driver_status_idx
  on public.trips (driver_id, status, departure_time desc);

create index trips_end_time_idx
  on public.trips (end_time)
  where status <> 'cancelled';

create index trips_recurring_idx
  on public.trips (recurring)
  where recurring = true and status = 'active';

create unique index seat_requests_one_active_per_trip_user_idx
  on public.seat_requests (trip_id, requester_id)
  where status in ('pending', 'accepted');

create index seat_requests_driver_status_idx
  on public.seat_requests (driver_id, status, created_at desc);

create index seat_requests_requester_status_idx
  on public.seat_requests (requester_id, status, created_at desc);

create index seat_requests_trip_occurrence_idx
  on public.seat_requests (trip_id, occurrence_date, status);

create unique index recurring_bookings_one_active_per_trip_user_idx
  on public.recurring_bookings (trip_id, user_id)
  where active = true;

create index recurring_bookings_user_active_idx
  on public.recurring_bookings (user_id, active, updated_at desc);

create index trip_ratings_ratee_idx
  on public.trip_ratings (ratee_id, created_at desc);

create index trip_ratings_rater_idx
  on public.trip_ratings (rater_id, created_at desc);

create index trip_ratings_trip_idx
  on public.trip_ratings (trip_id);

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

create trigger user_vehicles_set_updated_at
before update on public.user_vehicles
for each row execute function private.set_updated_at();

create trigger trips_set_updated_at
before update on public.trips
for each row execute function private.set_updated_at();

create trigger seat_requests_set_updated_at
before update on public.seat_requests
for each row execute function private.set_updated_at();

create trigger recurring_bookings_set_updated_at
before update on public.recurring_bookings
for each row execute function private.set_updated_at();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, email, verified)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Usuario'
    ),
    coalesce(new.email, ''),
    false
  );

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

revoke all on function private.handle_new_user() from public, anon, authenticated;
revoke all on function private.set_updated_at() from public, anon, authenticated;

grant usage on schema public to anon, authenticated;
grant usage on type public.trip_direction to authenticated;
grant usage on type public.trip_status to authenticated;
grant usage on type public.request_status to authenticated;
grant usage on type public.trip_rating_role to authenticated;
grant usage on type public.weekday to authenticated;

grant select on table public.universities to anon, authenticated;
grant select on table public.campuses to anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (
  display_name,
  bio,
  music_preferences,
  travel_preferences,
  university_id,
  university_name,
  campus_id,
  campus_name
) on table public.profiles to authenticated;
grant select, insert, update, delete on table public.user_vehicles to authenticated;
grant select, insert on table public.trips to authenticated;
grant select on table public.seat_requests to authenticated;
grant select, update on table public.recurring_bookings to authenticated;
grant select on table public.trip_ratings to authenticated;

alter table public.universities enable row level security;
alter table public.campuses enable row level security;
alter table public.profiles enable row level security;
alter table public.user_vehicles enable row level security;
alter table public.trips enable row level security;
alter table public.seat_requests enable row level security;
alter table public.recurring_bookings enable row level security;
alter table public.trip_ratings enable row level security;

create policy "universities are readable"
on public.universities
for select
to anon, authenticated
using (true);

create policy "campuses are readable"
on public.campuses
for select
to anon, authenticated
using (true);

create policy "profiles are readable by authenticated users"
on public.profiles
for select
to authenticated
using (true);

create policy "users update own profile"
on public.profiles
for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "users read own vehicles"
on public.user_vehicles
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "users insert own vehicles"
on public.user_vehicles
for insert
to authenticated
with check (user_id = (select auth.uid()));

create policy "users update own vehicles"
on public.user_vehicles
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "users delete own vehicles"
on public.user_vehicles
for delete
to authenticated
using (user_id = (select auth.uid()));

create policy "authenticated users read trips"
on public.trips
for select
to authenticated
using (true);

create policy "drivers insert own active trips"
on public.trips
for insert
to authenticated
with check (
  driver_id = (select auth.uid())
  and status = 'active'
  and seats_available = total_seats
);

create policy "users read own related requests"
on public.seat_requests
for select
to authenticated
using (
  requester_id = (select auth.uid())
  or driver_id = (select auth.uid())
);

create policy "users read own recurring bookings"
on public.recurring_bookings
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "users update own recurring bookings"
on public.recurring_bookings
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "users read ratings related to them"
on public.trip_ratings
for select
to authenticated
using (
  rater_id = (select auth.uid())
  or ratee_id = (select auth.uid())
);
