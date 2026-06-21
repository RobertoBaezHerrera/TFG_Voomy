do $$
begin
  alter publication supabase_realtime add table public.seat_requests;
exception
  when duplicate_object then null;
end;
$$;
