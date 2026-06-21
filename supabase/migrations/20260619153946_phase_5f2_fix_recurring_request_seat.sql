create or replace function public.request_seat(
  p_trip_id uuid,
  p_repeat_recurring boolean default false
)
returns public.seat_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_trip public.trips%rowtype;
  v_profile public.profiles%rowtype;
  v_request public.seat_requests%rowtype;
  v_occurrence_date timestamptz;
  v_now timestamptz := now();
  v_candidate timestamptz;
  v_candidate_day public.weekday;
  v_offset integer;
begin
  if v_actor_id is null
    or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  then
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

  if v_trip.driver_id = v_actor_id then
    raise exception 'Drivers cannot request their own trips.';
  end if;

  if v_trip.seats_available <= 0 then
    raise exception 'No seats available.';
  end if;

  if v_trip.recurring then
    -- Recurring rows are templates; completion is evaluated per virtual occurrence.
    for v_offset in 0..370 loop
      v_candidate :=
        (v_now::date + v_offset + v_trip.departure_time::time)::timestamptz;

      if v_candidate < v_trip.departure_time then
        continue;
      end if;

      v_candidate_day := case extract(dow from v_candidate)::integer
        when 0 then 'Sunday'::public.weekday
        when 1 then 'Monday'::public.weekday
        when 2 then 'Tuesday'::public.weekday
        when 3 then 'Wednesday'::public.weekday
        when 4 then 'Thursday'::public.weekday
        when 5 then 'Friday'::public.weekday
        else 'Saturday'::public.weekday
      end;

      if v_candidate_day = any(v_trip.recurring_days)
        and not (v_candidate::date = any(v_trip.cancelled_occurrence_dates))
        and v_now < (
          v_candidate - make_interval(mins => v_trip.request_window_minutes)
        )
      then
        v_occurrence_date := v_candidate;
        exit;
      end if;
    end loop;
  else
    if v_trip.end_time + interval '15 minutes' <= v_now then
      raise exception 'Trip is already completed.';
    end if;

    if v_now < (
      v_trip.departure_time - make_interval(mins => v_trip.request_window_minutes)
    ) then
      v_occurrence_date := v_trip.departure_time;
    end if;
  end if;

  if v_occurrence_date is null then
    raise exception 'Request window is closed.';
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
exception
  when unique_violation then
    raise exception 'An active request already exists for this trip.';
end;
$$;

revoke all on function public.request_seat(uuid, boolean) from public, anon;
grant execute on function public.request_seat(uuid, boolean) to authenticated;
