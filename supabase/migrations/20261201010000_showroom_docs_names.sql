-- Belles Creators · 1 december 2026
-- 1) Documenten: de Operations manager (rol 'partners') mag documenten zoeken, openen en toevoegen, net als de Architect en de admin.
-- 2) Showroom en AI Studio: de styliste ('stylist') en Decoration ('decoration') mogen eigen ontwerpen (maquettes) maken.
--    Zij zien alleen hun EIGEN ontwerpen. De Architect en de admin zien alles, zoals voordien.
-- 3) Namen van het team juist zetten (bv. "tynakatende" wordt "Tyna Katende").
-- Veilig om meer dan eens te draaien.

-- ---------- 1) documenten ----------
create or replace function public.can_use_docs() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('owner','admin','partners'), false)
$$;
revoke execute on function public.can_use_docs() from public, anon;
grant execute on function public.can_use_docs() to authenticated;

drop policy if exists documents_owner on public.documents;
create policy documents_owner on public.documents for all to authenticated
  using (public.can_use_docs()) with check (public.can_use_docs());

drop policy if exists documents_owner_read on storage.objects;
create policy documents_owner_read on storage.objects for select to authenticated using (bucket_id = 'documents' and public.can_use_docs());
drop policy if exists documents_owner_insert on storage.objects;
create policy documents_owner_insert on storage.objects for insert to authenticated with check (bucket_id = 'documents' and public.can_use_docs());
drop policy if exists documents_owner_update on storage.objects;
create policy documents_owner_update on storage.objects for update to authenticated using (bucket_id = 'documents' and public.can_use_docs());
drop policy if exists documents_owner_delete on storage.objects;
create policy documents_owner_delete on storage.objects for delete to authenticated using (bucket_id = 'documents' and public.can_use_docs());

-- ---------- 2) Showroom / AI Studio ----------
create or replace function public.can_use_studio() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('owner','admin','stylist','decoration'), false)
$$;
revoke execute on function public.can_use_studio() from public, anon;
grant execute on function public.can_use_studio() to authenticated;

-- Is this maquette mine (or am I the Architect/admin)?
create or replace function public.can_edit_maquette(mid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_real_owner()
      or (public.can_use_studio() and exists (select 1 from public.maquettes m where m.id = mid and m.created_by = auth.uid()))
$$;
revoke execute on function public.can_edit_maquette(uuid) from public, anon;
grant execute on function public.can_edit_maquette(uuid) to authenticated;

-- Storage paths are "<maquette id>/<file>": turn the first folder into a uuid safely.
create or replace function public.maquette_of(path text) returns uuid
language plpgsql immutable as $$
begin
  return split_part(path, '/', 1)::uuid;
exception when others then
  return null;
end $$;

drop policy if exists maquettes_owner on public.maquettes;
drop policy if exists maquettes_select on public.maquettes;
drop policy if exists maquettes_insert on public.maquettes;
drop policy if exists maquettes_update on public.maquettes;
drop policy if exists maquettes_delete on public.maquettes;
create policy maquettes_select on public.maquettes for select to authenticated
  using (public.is_real_owner() or (public.can_use_studio() and created_by = auth.uid()));
create policy maquettes_insert on public.maquettes for insert to authenticated
  with check (public.can_use_studio() and created_by = auth.uid());
create policy maquettes_update on public.maquettes for update to authenticated
  using (public.is_real_owner() or (public.can_use_studio() and created_by = auth.uid()))
  with check (public.is_real_owner() or (public.can_use_studio() and created_by = auth.uid()));
create policy maquettes_delete on public.maquettes for delete to authenticated
  using (public.is_real_owner() or (public.can_use_studio() and created_by = auth.uid()));

drop policy if exists maquettes_owner_read on storage.objects;
create policy maquettes_owner_read on storage.objects for select to authenticated
  using (bucket_id = 'maquettes' and public.can_edit_maquette(public.maquette_of(name)));
drop policy if exists maquettes_owner_insert on storage.objects;
create policy maquettes_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'maquettes' and public.can_edit_maquette(public.maquette_of(name)));
drop policy if exists maquettes_owner_update on storage.objects;
create policy maquettes_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'maquettes' and public.can_edit_maquette(public.maquette_of(name)));
drop policy if exists maquettes_owner_delete on storage.objects;
create policy maquettes_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'maquettes' and public.can_edit_maquette(public.maquette_of(name)));

-- ---------- 3) namen van het team ----------
-- Alleen als er precies één actief account met die rol is, zodat er nooit een verkeerde persoon hernoemd wordt.
do $$
declare
  r record;
begin
  for r in select * from (values
    ('owner','Tyna Katende'),
    ('planner','Grace Katende'),
    ('stylist','Eunice Katende'),
    ('decoration','Yayyi'),
    ('service','Jennifer'),
    ('partners','Abigael')
  ) as t(role, name) loop
    if (select count(*) from public.profiles where role = r.role and active) = 1 then
      update public.profiles set name = r.name where role = r.role and active;
    end if;
  end loop;
end $$;

select role, name, active from public.profiles order by role;
