create or replace function public.cancel_trip(p_trip_id uuid)
returns public.trips
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_trip public.trips%rowtype;
begin
  if v_actor_id is null then
    raise exception 'Authentication required.';
  end if;

  select *
  into v_trip
  from public.trips
  where id = p_trip_id
  for update;

  if not found then
    raise exception 'Trip not found.';
  end if;

  if v_trip.driver_id <> v_actor_id then
    raise exception 'Only the driver can cancel this trip.';
  end if;

  if v_trip.status <> 'active' then
    raise exception 'Only active trips can be cancelled.';
  end if;

  if v_trip.end_time + interval '15 minutes' <= now() then
    raise exception 'Completed trips cannot be cancelled.';
  end if;

  update public.trips
  set status = 'cancelled'
  where id = v_trip.id
  returning * into v_trip;

  update public.seat_requests
  set status = 'cancelled'
  where trip_id = v_trip.id
    and status in ('pending', 'accepted');

  update public.recurring_bookings
  set active = false,
      updated_at = now()
  where trip_id = v_trip.id
    and active = true;

  return v_trip;
end;
$$;

create or replace function public.cancel_next_trip_occurrence(
  p_trip_id uuid,
  p_occurrence_date date
)
returns public.trips
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_trip public.trips%rowtype;
  v_cancelled_accepted_count integer := 0;
begin
  if v_actor_id is null then
    raise exception 'Authentication required.';
  end if;

  if p_occurrence_date is null then
    raise exception 'Occurrence date is required.';
  end if;

  select *
  into v_trip
  from public.trips
  where id = p_trip_id
  for update;

  if not found then
    raise exception 'Trip not found.';
  end if;

  if v_trip.driver_id <> v_actor_id then
    raise exception 'Only the driver can cancel this occurrence.';
  end if;

  if v_trip.status <> 'active' then
    raise exception 'Only active trips can be cancelled.';
  end if;

  if not v_trip.recurring then
    raise exception 'Trip is not recurring.';
  end if;

  if p_occurrence_date < current_date then
    raise exception 'Past occurrences cannot be cancelled.';
  end if;

  if p_occurrence_date = any(v_trip.cancelled_occurrence_dates) then
    raise exception 'Occurrence is already cancelled.';
  end if;

  select count(*)
  into v_cancelled_accepted_count
  from public.seat_requests
  where trip_id = v_trip.id
    and occurrence_date::date = p_occurrence_date
    and status = 'accepted';

  update public.trips
  set cancelled_occurrence_dates = cancelled_occurrence_dates || p_occurrence_date,
      seats_available = least(total_seats, seats_available + v_cancelled_accepted_count)
  where id = v_trip.id
  returning * into v_trip;

  update public.seat_requests
  set status = 'cancelled'
  where trip_id = v_trip.id
    and occurrence_date::date = p_occurrence_date
    and status in ('pending', 'accepted');

  return v_trip;
end;
$$;

create or replace function public.cancel_recurring_trip(p_trip_id uuid)
returns public.trips
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_trip public.trips%rowtype;
begin
  if v_actor_id is null then
    raise exception 'Authentication required.';
  end if;

  select *
  into v_trip
  from public.trips
  where id = p_trip_id
  for update;

  if not found then
    raise exception 'Trip not found.';
  end if;

  if v_trip.driver_id <> v_actor_id then
    raise exception 'Only the driver can cancel this recurring trip.';
  end if;

  if v_trip.status <> 'active' then
    raise exception 'Only active trips can be cancelled.';
  end if;

  if not v_trip.recurring then
    raise exception 'Trip is not recurring.';
  end if;

  -- Public RPC kept for the "cancel series" UI intent. The complete-trip
  -- cancellation rules stay centralized in cancel_trip.
  return public.cancel_trip(p_trip_id);
end;
$$;

revoke all on function public.cancel_trip(uuid) from public, anon;
revoke all on function public.cancel_next_trip_occurrence(uuid, date) from public, anon;
revoke all on function public.cancel_recurring_trip(uuid) from public, anon;

grant execute on function public.cancel_trip(uuid) to authenticated;
grant execute on function public.cancel_next_trip_occurrence(uuid, date) to authenticated;
grant execute on function public.cancel_recurring_trip(uuid) to authenticated;
