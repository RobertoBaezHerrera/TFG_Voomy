do $$
begin
  alter publication supabase_realtime add table public.trip_ratings;
exception
  when duplicate_object then null;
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
  v_new_rating numeric;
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

revoke all on function public.add_trip_rating(uuid, uuid, integer) from public, anon;
grant execute on function public.add_trip_rating(uuid, uuid, integer) to authenticated;
