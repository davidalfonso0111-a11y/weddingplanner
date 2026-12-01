-- Atelier (maquettes + AI Studio): the admin may use it too, next to the Architect (owner).
-- All maquette policies and the ai-maquette function check is_real_owner(),
-- so widening this one function is enough. Safe to run more than once.
create or replace function public.is_real_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('owner','admin'), false)
$$;
revoke execute on function public.is_real_owner() from public, anon;
grant execute on function public.is_real_owner() to authenticated;
