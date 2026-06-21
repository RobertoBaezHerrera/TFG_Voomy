create extension if not exists pg_cron;

create index if not exists trips_active_non_recurring_completion_idx
on public.trips (end_time)
where status = 'active' and recurring = false;

create or replace function private.complete_expired_non_recurring_trips()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_completed_count integer := 0;
  v_cancelled_request_count integer := 0;
begin
  with completed_trips as (
    update public.trips
    set status = 'completed'
    where status = 'active'
      and recurring = false
      and end_time + interval '15 minutes' <= now()
    returning id
  ),
  cancelled_requests as (
    update public.seat_requests
    set status = 'cancelled'
    where status = 'pending'
      and trip_id in (select id from completed_trips)
    returning id
  )
  select
    (select count(*) from completed_trips),
    (select count(*) from cancelled_requests)
  into v_completed_count, v_cancelled_request_count;

  return jsonb_build_object(
    'completed_trips',
    v_completed_count,
    'cancelled_pending_requests',
    v_cancelled_request_count
  );
end;
$$;

revoke all on function private.complete_expired_non_recurring_trips() from public, anon, authenticated;

select cron.schedule(
  'complete-expired-non-recurring-trips',
  '*/5 * * * *',
  $$select private.complete_expired_non_recurring_trips();$$
);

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

  if not v_trip.recurring
    and v_trip.end_time + interval '15 minutes' <= now()
  then
    raise exception 'Trip is already completed.';
  end if;

  if p_status = 'accepted' then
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

  if not v_trip.recurring
    and v_trip.end_time + interval '15 minutes' <= now()
  then
    raise exception 'Trip is already completed.';
  end if;

  if v_request.status = 'accepted' then
    update public.trips
    set seats_available = least(seats_available + 1, total_seats)
    where id = v_trip.id;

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

revoke all on function public.respond_to_request(uuid, public.request_status) from public, anon;
revoke all on function public.cancel_request(uuid) from public, anon;

grant execute on function public.respond_to_request(uuid, public.request_status) to authenticated;
grant execute on function public.cancel_request(uuid) to authenticated;
