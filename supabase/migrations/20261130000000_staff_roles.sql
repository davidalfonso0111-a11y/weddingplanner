-- Staff roles 2026-11-30: Catering becomes Service manager ('service'),
-- new role Vendor Manager ('partners') for suppliers & administration.
-- The Wedding coordinator keeps the internal key 'planner' (only the label changed).

alter table public.profiles drop constraint if exists profiles_role_check;

-- Existing catering accounts move to the Service manager role.
update public.profiles set role = 'service' where role = 'catering';

alter table public.profiles add constraint profiles_role_check
  check (role in ('owner','admin','planner','stylist','decoration','service','partners'));

-- New accounts: role from the invitation (set by the invite-staff function).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text;
begin
  r := coalesce(new.raw_app_meta_data->>'bc_role', '');
  if r = 'catering' then r := 'service'; end if;
  if not exists (select 1 from public.profiles where role = 'owner') then
    r := 'owner';
  end if;
  if r not in ('owner','admin','planner','stylist','decoration','service','partners') then
    r := 'planner';
  end if;
  insert into public.profiles (id, name, email, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), coalesce(new.email, ''), r)
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
