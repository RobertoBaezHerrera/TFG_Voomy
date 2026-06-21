do $$
begin
  alter publication supabase_realtime add table public.trips;
exception
  when duplicate_object then null;
end;
$$;
