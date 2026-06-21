create or replace function public.cancel_trip(p_trip_id uuid)
returns public.trips
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_trip public.trips%rowtype;
begin
  if v_actor_id is null
    or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  then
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

create or replace function public.cancel_recurring_booking(p_booking_id uuid)
returns public.recurring_bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_booking public.recurring_bookings%rowtype;
begin
  if v_actor_id is null
    or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  then
    raise exception 'Authentication required.';
  end if;

  select *
  into v_booking
  from public.recurring_bookings
  where id = p_booking_id
  for update;

  if not found then
    raise exception 'Recurring booking not found.';
  end if;

  if v_booking.user_id <> v_actor_id then
    raise exception 'Only the passenger can cancel this recurring booking.';
  end if;

  if not v_booking.active then
    return v_booking;
  end if;

  update public.recurring_bookings
  set active = false
  where id = v_booking.id
  returning * into v_booking;

  return v_booking;
end;
$$;

create or replace function public.cancel_next_trip_occurrence(
  p_trip_id uuid,
  p_occurrence_date date
)
returns public.trips
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_trip public.trips%rowtype;
  v_cancelled_accepted_count integer := 0;
begin
  if v_actor_id is null
    or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  then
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

  if not (
    case extract(isodow from p_occurrence_date)::integer
      when 1 then 'Monday'::public.weekday
      when 2 then 'Tuesday'::public.weekday
      when 3 then 'Wednesday'::public.weekday
      when 4 then 'Thursday'::public.weekday
      when 5 then 'Friday'::public.weekday
      when 6 then 'Saturday'::public.weekday
      else 'Sunday'::public.weekday
    end = any(v_trip.recurring_days)
  ) then
    raise exception 'Occurrence date does not match the recurring trip days.';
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
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_trip public.trips%rowtype;
begin
  if v_actor_id is null
    or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  then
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

  update public.trips
  set status = 'cancelled'
  where id = v_trip.id
  returning * into v_trip;

  update public.seat_requests
  set status = 'cancelled'
  where trip_id = v_trip.id
    and status in ('pending', 'accepted');

  update public.recurring_bookings
  set active = false
  where trip_id = v_trip.id
    and active = true;

  return v_trip;
end;
$$;

create or replace function public.respond_to_request(
  p_request_id uuid,
  p_status public.request_status
)
returns public.seat_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_request public.seat_requests%rowtype;
  v_trip public.trips%rowtype;
  v_booking_id uuid;
begin
  if v_actor_id is null
    or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  then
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
      update public.recurring_bookings
      set days = v_trip.recurring_days,
          active = true,
          updated_at = now()
      where id = (
        select rb.id
        from public.recurring_bookings rb
        where rb.trip_id = v_trip.id
          and rb.user_id = v_request.requester_id
        order by rb.active desc, rb.updated_at desc
        limit 1
      )
      returning id into v_booking_id;

      if v_booking_id is null then
        insert into public.recurring_bookings (trip_id, user_id, days, active)
        values (v_trip.id, v_request.requester_id, v_trip.recurring_days, true);
      end if;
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
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_request public.seat_requests%rowtype;
  v_trip public.trips%rowtype;
begin
  if v_actor_id is null
    or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  then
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

revoke all on function public.cancel_trip(uuid) from public, anon;
revoke all on function public.cancel_recurring_booking(uuid) from public, anon;
revoke all on function public.cancel_next_trip_occurrence(uuid, date) from public, anon;
revoke all on function public.cancel_recurring_trip(uuid) from public, anon;
revoke all on function public.respond_to_request(uuid, public.request_status) from public, anon;
revoke all on function public.cancel_request(uuid) from public, anon;

grant execute on function public.cancel_trip(uuid) to authenticated;
grant execute on function public.cancel_recurring_booking(uuid) to authenticated;
grant execute on function public.cancel_next_trip_occurrence(uuid, date) to authenticated;
grant execute on function public.cancel_recurring_trip(uuid) to authenticated;
grant execute on function public.respond_to_request(uuid, public.request_status) to authenticated;
grant execute on function public.cancel_request(uuid) to authenticated;
