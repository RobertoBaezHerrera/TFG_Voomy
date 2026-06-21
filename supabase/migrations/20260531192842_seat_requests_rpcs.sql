create or replace function public.request_seat(
  p_trip_id uuid,
  p_repeat_recurring boolean default false
)
returns public.seat_requests
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_trip public.trips%rowtype;
  v_profile public.profiles%rowtype;
  v_request public.seat_requests%rowtype;
  v_occurrence_date timestamptz;
begin
  if v_actor_id is null then
    raise exception 'Authentication required.';
  end if;

  select *
  into v_profile
  from public.profiles
  where id = v_actor_id;

  if not found then
    raise exception 'Profile not found.';
  end if;

  select *
  into v_trip
  from public.trips
  where id = p_trip_id
  for update;

  if not found then
    raise exception 'Trip not found.';
  end if;

  if v_trip.status <> 'active' then
    raise exception 'Trip is not active.';
  end if;

  if v_trip.end_time + interval '15 minutes' <= now() then
    raise exception 'Trip is already completed.';
  end if;

  if v_trip.driver_id = v_actor_id then
    raise exception 'Drivers cannot request their own trips.';
  end if;

  if v_trip.seats_available <= 0 then
    raise exception 'No seats available.';
  end if;

  if exists (
    select 1
    from public.seat_requests
    where trip_id = p_trip_id
      and requester_id = v_actor_id
      and status in ('pending', 'accepted')
  ) then
    raise exception 'An active request already exists for this trip.';
  end if;

  -- Fase 5C mantiene recurrencias virtuales: la primera version liga la request
  -- recurrente al departure_time de la plantilla hasta migrar ocurrencias reales.
  v_occurrence_date := v_trip.departure_time;

  insert into public.seat_requests (
    trip_id,
    occurrence_date,
    requester_id,
    requester_name,
    driver_id,
    status,
    repeat_recurring
  )
  values (
    v_trip.id,
    v_occurrence_date,
    v_actor_id,
    v_profile.display_name,
    v_trip.driver_id,
    'pending',
    p_repeat_recurring and v_trip.recurring
  )
  returning * into v_request;

  return v_request;
end;
$$;

create or replace function public.respond_to_request(
  p_request_id uuid,
  p_status public.request_status
)
returns public.seat_requests
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_request public.seat_requests%rowtype;
  v_trip public.trips%rowtype;
begin
  if v_actor_id is null then
    raise exception 'Authentication required.';
  end if;

  if p_status not in ('accepted', 'rejected') then
    raise exception 'Request can only be accepted or rejected.';
  end if;

  select *
  into v_request
  from public.seat_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Request not found.';
  end if;

  if v_request.status <> 'pending' then
    raise exception 'Only pending requests can be answered.';
  end if;

  if v_request.driver_id <> v_actor_id then
    raise exception 'Only the driver can answer this request.';
  end if;

  if p_status = 'accepted' then
    select *
    into v_trip
    from public.trips
    where id = v_request.trip_id
    for update;

    if not found then
      raise exception 'Trip not found.';
    end if;

    if v_trip.status <> 'active' then
      raise exception 'Trip is not active.';
    end if;

    if v_trip.seats_available <= 0 then
      raise exception 'No seats available.';
    end if;

    update public.trips
    set seats_available = seats_available - 1
    where id = v_trip.id;

    if v_request.repeat_recurring and v_trip.recurring then
      insert into public.recurring_bookings (trip_id, user_id, days, active)
      values (v_trip.id, v_request.requester_id, v_trip.recurring_days, true)
      on conflict (trip_id, user_id) where active = true
      do update
      set days = excluded.days,
          active = true,
          updated_at = now();
    end if;
  end if;

  update public.seat_requests
  set status = p_status
  where id = v_request.id
  returning * into v_request;

  return v_request;
end;
$$;

create or replace function public.cancel_request(p_request_id uuid)
returns public.seat_requests
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_request public.seat_requests%rowtype;
  v_trip public.trips%rowtype;
begin
  if v_actor_id is null then
    raise exception 'Authentication required.';
  end if;

  select *
  into v_request
  from public.seat_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Request not found.';
  end if;

  if v_request.requester_id <> v_actor_id then
    raise exception 'Only the requester can cancel this request.';
  end if;

  if v_request.status not in ('pending', 'accepted') then
    raise exception 'Only pending or accepted requests can be cancelled.';
  end if;

  if v_request.status = 'accepted' then
    select *
    into v_trip
    from public.trips
    where id = v_request.trip_id
    for update;

    if found
      and v_trip.status <> 'cancelled'
      and v_trip.end_time + interval '15 minutes' > now()
    then
      update public.trips
      set seats_available = least(seats_available + 1, total_seats)
      where id = v_trip.id;
    end if;

    update public.recurring_bookings
    set active = false,
        updated_at = now()
    where trip_id = v_request.trip_id
      and user_id = v_request.requester_id
      and active = true;
  end if;

  update public.seat_requests
  set status = 'cancelled'
  where id = v_request.id
  returning * into v_request;

  return v_request;
end;
$$;

revoke all on function public.request_seat(uuid, boolean) from public, anon;
revoke all on function public.respond_to_request(uuid, public.request_status) from public, anon;
revoke all on function public.cancel_request(uuid) from public, anon;

grant execute on function public.request_seat(uuid, boolean) to authenticated;
grant execute on function public.respond_to_request(uuid, public.request_status) to authenticated;
grant execute on function public.cancel_request(uuid) to authenticated;
