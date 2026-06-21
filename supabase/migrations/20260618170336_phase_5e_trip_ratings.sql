do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'trip_ratings_unique_counterpart'
      and conrelid = 'public.trip_ratings'::regclass
  ) then
    alter table public.trip_ratings
      add constraint trip_ratings_unique_counterpart
      unique (trip_id, rater_id, ratee_id);
  end if;
end;
$$;

create or replace function public.add_trip_rating(
  p_trip_id uuid,
  p_ratee_id uuid,
  p_score integer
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

  if v_trip.status <> 'completed' then
    raise exception 'Trip is not completed.';
  end if;

  if v_trip.recurring then
    raise exception 'Recurring trip ratings are not supported yet.';
  end if;

  if v_actor_id = p_ratee_id then
    raise exception 'Self-rating is not allowed.';
  end if;

  v_actor_is_driver := v_trip.driver_id = v_actor_id;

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
    rater_id,
    ratee_id,
    ratee_role,
    score
  )
  values (
    p_trip_id,
    v_actor_id,
    p_ratee_id,
    v_ratee_role,
    p_score
  )
  returning * into v_rating;

  update public.profiles
  set rating = (
    select round(avg(score)::numeric, 2)
    from public.trip_ratings
    where ratee_id = p_ratee_id
  )
  where id = p_ratee_id;

  return v_rating;
exception
  when unique_violation then
    raise exception 'Trip rating already exists.';
end;
$$;

create or replace function public.get_pending_trip_ratings_for_current_user()
returns table (
  trip_id uuid,
  ratee_id uuid,
  ratee_name text,
  ratee_role public.trip_rating_role,
  origin text,
  destination text,
  departure_time timestamptz,
  end_time timestamptz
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
      sr.requester_id,
      sr.requester_name,
      sr.driver_id
    from public.seat_requests sr
    where sr.status = 'accepted'
  ),
  passenger_pending as (
    select
      t.id as trip_id,
      t.driver_id as ratee_id,
      t.driver_name as ratee_name,
      'driver'::public.trip_rating_role as ratee_role,
      t.origin,
      t.destination,
      t.departure_time,
      t.end_time
    from accepted_requests ar
    join public.trips t on t.id = ar.trip_id
    where ar.requester_id = v_actor_id
      and t.status = 'completed'
      and t.status <> 'cancelled'
      and t.recurring = false
      and not exists (
        select 1
        from public.trip_ratings tr
        where tr.trip_id = t.id
          and tr.rater_id = v_actor_id
          and tr.ratee_id = t.driver_id
      )
  ),
  driver_pending as (
    select
      t.id as trip_id,
      ar.requester_id as ratee_id,
      ar.requester_name as ratee_name,
      'passenger'::public.trip_rating_role as ratee_role,
      t.origin,
      t.destination,
      t.departure_time,
      t.end_time
    from public.trips t
    join accepted_requests ar on ar.trip_id = t.id
    where t.driver_id = v_actor_id
      and t.status = 'completed'
      and t.status <> 'cancelled'
      and t.recurring = false
      and ar.requester_id <> v_actor_id
      and not exists (
        select 1
        from public.trip_ratings tr
        where tr.trip_id = t.id
          and tr.rater_id = v_actor_id
          and tr.ratee_id = ar.requester_id
      )
  )
  select *
  from passenger_pending
  union all
  select *
  from driver_pending
  order by 8 asc;
end;
$$;

revoke all on function public.add_trip_rating(uuid, uuid, integer) from public, anon;
revoke all on function public.get_pending_trip_ratings_for_current_user() from public, anon;

grant execute on function public.add_trip_rating(uuid, uuid, integer) to authenticated;
grant execute on function public.get_pending_trip_ratings_for_current_user() to authenticated;
