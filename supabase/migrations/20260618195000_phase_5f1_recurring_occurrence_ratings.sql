alter table public.trip_ratings
  add column if not exists occurrence_date date;

alter table public.trip_ratings
  drop constraint if exists trip_ratings_unique_counterpart;

drop index if exists public.trip_ratings_unique_non_recurring_counterpart_idx;
drop index if exists public.trip_ratings_unique_recurring_counterpart_idx;

create unique index trip_ratings_unique_non_recurring_counterpart_idx
  on public.trip_ratings (trip_id, rater_id, ratee_id)
  where occurrence_date is null;

create unique index trip_ratings_unique_recurring_counterpart_idx
  on public.trip_ratings (trip_id, occurrence_date, rater_id, ratee_id)
  where occurrence_date is not null;

create index if not exists trip_ratings_rater_trip_occurrence_idx
  on public.trip_ratings (rater_id, trip_id, occurrence_date);

create index if not exists seat_requests_trip_occurrence_status_idx
  on public.seat_requests (trip_id, occurrence_date, status);

drop function if exists public.add_trip_rating(uuid, uuid, integer);

create or replace function public.add_trip_rating(
  p_trip_id uuid,
  p_ratee_id uuid,
  p_score integer,
  p_occurrence_date date default null
)
returns public.trip_ratings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_trip public.trips%rowtype;
  v_rating public.trip_ratings%rowtype;
  v_actor_is_driver boolean := false;
  v_actor_is_accepted_passenger boolean := false;
  v_ratee_is_accepted_passenger boolean := false;
  v_ratee_role public.trip_rating_role;
  v_new_rating numeric;
  v_occurrence_end_at timestamptz;
begin
  if v_actor_id is null
    or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  then
    raise exception 'Authentication required.';
  end if;

  if p_score < 1 or p_score > 5 then
    raise exception 'Rating score must be between 1 and 5.';
  end if;

  select *
  into v_trip
  from public.trips
  where id = p_trip_id;

  if not found then
    raise exception 'Trip not found.';
  end if;

  if v_trip.status = 'cancelled' then
    raise exception 'Cancelled trips cannot be rated.';
  end if;

  if v_actor_id = p_ratee_id then
    raise exception 'Self-rating is not allowed.';
  end if;

  v_actor_is_driver := v_trip.driver_id = v_actor_id;

  if v_trip.recurring then
    if p_occurrence_date is null then
      raise exception 'Occurrence date is required for recurring trip ratings.';
    end if;

    if v_trip.status <> 'active' then
      raise exception 'Trip is not active.';
    end if;

    if p_occurrence_date = any(v_trip.cancelled_occurrence_dates) then
      raise exception 'Cancelled occurrences cannot be rated.';
    end if;

    v_occurrence_end_at := (p_occurrence_date + v_trip.end_time::time)::timestamptz;

    if v_occurrence_end_at + interval '15 minutes' > now() then
      raise exception 'Trip occurrence is not completed.';
    end if;

    select exists (
      select 1
      from public.seat_requests sr
      where sr.trip_id = p_trip_id
        and sr.occurrence_date::date = p_occurrence_date
        and sr.requester_id = v_actor_id
        and sr.driver_id = v_trip.driver_id
        and sr.status = 'accepted'
    )
    into v_actor_is_accepted_passenger;

    select exists (
      select 1
      from public.seat_requests sr
      where sr.trip_id = p_trip_id
        and sr.occurrence_date::date = p_occurrence_date
        and sr.requester_id = p_ratee_id
        and sr.driver_id = v_trip.driver_id
        and sr.status = 'accepted'
    )
    into v_ratee_is_accepted_passenger;
  else
    if p_occurrence_date is not null then
      raise exception 'Occurrence date is only allowed for recurring trip ratings.';
    end if;

    if v_trip.status <> 'completed'
      and v_trip.end_time + interval '15 minutes' > now()
    then
      raise exception 'Trip is not completed.';
    end if;

    select exists (
      select 1
      from public.seat_requests sr
      where sr.trip_id = p_trip_id
        and sr.requester_id = v_actor_id
        and sr.driver_id = v_trip.driver_id
        and sr.status = 'accepted'
    )
    into v_actor_is_accepted_passenger;

    select exists (
      select 1
      from public.seat_requests sr
      where sr.trip_id = p_trip_id
        and sr.requester_id = p_ratee_id
        and sr.driver_id = v_trip.driver_id
        and sr.status = 'accepted'
    )
    into v_ratee_is_accepted_passenger;
  end if;

  if v_actor_is_driver then
    if not v_ratee_is_accepted_passenger then
      raise exception 'Drivers can only rate accepted passengers.';
    end if;

    v_ratee_role := 'passenger';
  elsif v_actor_is_accepted_passenger then
    if p_ratee_id <> v_trip.driver_id then
      raise exception 'Passengers can only rate the driver.';
    end if;

    v_ratee_role := 'driver';
  else
    raise exception 'Only trip participants can rate this trip.';
  end if;

  insert into public.trip_ratings (
    trip_id,
    occurrence_date,
    rater_id,
    ratee_id,
    ratee_role,
    score
  )
  values (
    p_trip_id,
    p_occurrence_date,
    v_actor_id,
    p_ratee_id,
    v_ratee_role,
    p_score
  )
  returning * into v_rating;

  select round(avg(score)::numeric, 2)
  into v_new_rating
  from public.trip_ratings
  where ratee_id = p_ratee_id;

  update public.profiles
  set rating = v_new_rating
  where id = p_ratee_id;

  if v_ratee_role = 'driver' then
    update public.trips
    set driver_rating = v_new_rating
    where driver_id = p_ratee_id
      and status <> 'cancelled';
  end if;

  return v_rating;
exception
  when unique_violation then
    raise exception 'Trip rating already exists.';
end;
$$;

drop function if exists public.get_pending_trip_ratings_for_current_user();

create or replace function public.get_pending_trip_ratings_for_current_user()
returns table (
  trip_id uuid,
  occurrence_date date,
  ratee_id uuid,
  ratee_name text,
  ratee_role public.trip_rating_role,
  origin text,
  destination text,
  occurrence_departure_at timestamptz,
  occurrence_end_at timestamptz,
  recurring boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := (select auth.uid());
begin
  if v_actor_id is null
    or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false)
  then
    raise exception 'Authentication required.';
  end if;

  return query
  with accepted_requests as (
    select
      sr.trip_id,
      sr.occurrence_date::date as occurrence_date,
      sr.requester_id,
      sr.requester_name,
      sr.driver_id
    from public.seat_requests sr
    where sr.status = 'accepted'
  ),
  passenger_non_recurring_pending as (
    select
      t.id as trip_id,
      null::date as occurrence_date,
      t.driver_id as ratee_id,
      t.driver_name as ratee_name,
      'driver'::public.trip_rating_role as ratee_role,
      t.origin,
      t.destination,
      t.departure_time as occurrence_departure_at,
      t.end_time as occurrence_end_at,
      false as recurring
    from accepted_requests ar
    join public.trips t on t.id = ar.trip_id
    where ar.requester_id = v_actor_id
      and t.status <> 'cancelled'
      and t.recurring = false
      and (
        t.status = 'completed'
        or t.end_time + interval '15 minutes' <= now()
      )
      and not exists (
        select 1
        from public.trip_ratings tr
        where tr.trip_id = t.id
          and tr.occurrence_date is null
          and tr.rater_id = v_actor_id
          and tr.ratee_id = t.driver_id
      )
  ),
  driver_non_recurring_pending as (
    select
      t.id as trip_id,
      null::date as occurrence_date,
      ar.requester_id as ratee_id,
      ar.requester_name as ratee_name,
      'passenger'::public.trip_rating_role as ratee_role,
      t.origin,
      t.destination,
      t.departure_time as occurrence_departure_at,
      t.end_time as occurrence_end_at,
      false as recurring
    from public.trips t
    join accepted_requests ar on ar.trip_id = t.id
    where t.driver_id = v_actor_id
      and t.status <> 'cancelled'
      and t.recurring = false
      and ar.requester_id <> v_actor_id
      and (
        t.status = 'completed'
        or t.end_time + interval '15 minutes' <= now()
      )
      and not exists (
        select 1
        from public.trip_ratings tr
        where tr.trip_id = t.id
          and tr.occurrence_date is null
          and tr.rater_id = v_actor_id
          and tr.ratee_id = ar.requester_id
      )
  ),
  passenger_recurring_pending as (
    select
      t.id as trip_id,
      ar.occurrence_date,
      t.driver_id as ratee_id,
      t.driver_name as ratee_name,
      'driver'::public.trip_rating_role as ratee_role,
      t.origin,
      t.destination,
      (ar.occurrence_date + t.departure_time::time)::timestamptz as occurrence_departure_at,
      (ar.occurrence_date + t.end_time::time)::timestamptz as occurrence_end_at,
      true as recurring
    from accepted_requests ar
    join public.trips t on t.id = ar.trip_id
    where ar.requester_id = v_actor_id
      and t.status = 'active'
      and t.recurring = true
      and not (ar.occurrence_date = any(t.cancelled_occurrence_dates))
      and (ar.occurrence_date + t.end_time::time)::timestamptz
        + interval '15 minutes' <= now()
      and not exists (
        select 1
        from public.trip_ratings tr
        where tr.trip_id = t.id
          and tr.occurrence_date = ar.occurrence_date
          and tr.rater_id = v_actor_id
          and tr.ratee_id = t.driver_id
      )
  ),
  driver_recurring_pending as (
    select
      t.id as trip_id,
      ar.occurrence_date,
      ar.requester_id as ratee_id,
      ar.requester_name as ratee_name,
      'passenger'::public.trip_rating_role as ratee_role,
      t.origin,
      t.destination,
      (ar.occurrence_date + t.departure_time::time)::timestamptz as occurrence_departure_at,
      (ar.occurrence_date + t.end_time::time)::timestamptz as occurrence_end_at,
      true as recurring
    from public.trips t
    join accepted_requests ar on ar.trip_id = t.id
    where t.driver_id = v_actor_id
      and t.status = 'active'
      and t.recurring = true
      and ar.requester_id <> v_actor_id
      and not (ar.occurrence_date = any(t.cancelled_occurrence_dates))
      and (ar.occurrence_date + t.end_time::time)::timestamptz
        + interval '15 minutes' <= now()
      and not exists (
        select 1
        from public.trip_ratings tr
        where tr.trip_id = t.id
          and tr.occurrence_date = ar.occurrence_date
          and tr.rater_id = v_actor_id
          and tr.ratee_id = ar.requester_id
      )
  )
  select *
  from (
    select *
    from passenger_non_recurring_pending
    union all
    select *
    from driver_non_recurring_pending
    union all
    select *
    from passenger_recurring_pending
    union all
    select *
    from driver_recurring_pending
  ) pending_ratings
  order by pending_ratings.occurrence_end_at asc;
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
  v_booking_id uuid;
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

revoke all on function public.add_trip_rating(uuid, uuid, integer, date) from public, anon;
revoke all on function public.get_pending_trip_ratings_for_current_user() from public, anon;
revoke all on function public.respond_to_request(uuid, public.request_status) from public, anon;

grant execute on function public.add_trip_rating(uuid, uuid, integer, date) to authenticated;
grant execute on function public.get_pending_trip_ratings_for_current_user() to authenticated;
grant execute on function public.respond_to_request(uuid, public.request_status) to authenticated;
