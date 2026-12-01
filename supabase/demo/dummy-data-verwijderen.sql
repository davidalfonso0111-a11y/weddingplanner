-- Belles Creators · DUMMY DATA VERWIJDEREN
-- Haalt alles weg waarvan de id (of de wedding) begint met "dm_". Je echte gegevens blijven staan.
-- Daarna het atelier herladen (F5).

do $do$
declare
  cur jsonb;
  k text;
begin
  select data into cur from public.atelier_state where id = 1 for update;
  if cur is null then return; end if;
  for k in select key from jsonb_each(cur) where jsonb_typeof(value) = 'array' loop
    cur := jsonb_set(cur, array[k],
      coalesce((select jsonb_agg(e) from jsonb_array_elements(cur->k) e where coalesce(e->>'id','') not like 'dm\_%' and coalesce(e->>'wedding','') not like 'dm\_%'), '[]'::jsonb));
  end loop;
  update public.atelier_state set data = cur, version = version + 1, updated_at = now() where id = 1;
end
$do$;

select 'Dummy data verwijderd' as resultaat, jsonb_array_length(data->'weddings') as weddings from public.atelier_state where id = 1;
