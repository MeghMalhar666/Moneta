-- 0002_rls.sql
do $$
declare t text;
begin
  foreach t in array array[
    'entries','entry_photos','tags','entry_tags','palaces',
    'palace_nodes','palace_edges','node_entry_links','user_settings'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy own_rows on %I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
