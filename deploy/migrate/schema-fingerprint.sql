-- PROJ-31: Fingerabdruck des App-Schemas, eine Zeile pro Objekt.
-- Läuft gegen Supabase Cloud und gegen die neue Produktion; migrate-from-cloud.sh vergleicht beide.
-- Hinweis: Bei unterschiedlichen Postgres-Hauptversionen können sich die Hashes von Sichten und
-- Policy-Bedingungen allein durch die Formatierung unterscheiden → dann von Hand ansehen.
-- Leerer Suchpfad: Sonst schreibt Postgres z. B. `uid()` statt `auth.uid()`, je nachdem, mit welchem
-- Benutzer man verbunden ist, und die Hashes unterscheiden sich ohne echten Unterschied.
\set QUIET 1
set search_path = '';
select line from (
  select 'table public.' || tablename || ' rls=' || rowsecurity as line
    from pg_tables where schemaname = 'public'
  union all
  select 'policy ' || schemaname || '.' || tablename || '.' || policyname || ' ' || cmd || ' '
         || array_to_string(roles, ',') || ' ' || md5(coalesce(qual, '') || '|' || coalesce(with_check, ''))
    from pg_policies where schemaname in ('public', 'storage')
  union all
  select 'function public.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') secdef='
         || p.prosecdef || ' ' || md5(p.prosrc)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
  union all
  select 'execute public.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') '
         || case when a.grantee = 0 then 'PUBLIC' else r.rolname end
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    left join pg_roles r on r.oid = a.grantee
   where n.nspname = 'public'
     and (a.grantee = 0 or r.rolname in ('anon', 'authenticated', 'service_role'))
  union all
  select 'grant public.' || c.relname || ' ' || r.rolname || ' ' || a.privilege_type
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   cross join lateral aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
    join pg_roles r on r.oid = a.grantee
   where n.nspname = 'public' and c.relkind in ('r', 'v', 'm')
     and r.rolname in ('anon', 'authenticated', 'service_role')
  union all
  select 'view public.' || viewname || ' ' || md5(definition)
    from pg_views where schemaname = 'public'
  union all
  select 'trigger ' || n.nspname || '.' || c.relname || '.' || t.tgname
    from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
   where not t.tgisinternal and n.nspname = 'public'
      or (not t.tgisinternal and n.nspname = 'auth' and c.relname = 'users' and t.tgname not like 'supabase%')
  union all
  select 'publication supabase_realtime ' || schemaname || '.' || tablename
    from pg_publication_tables where pubname = 'supabase_realtime'
  union all
  select 'bucket ' || id || ' public=' || public || ' limit=' || coalesce(file_size_limit::text, '-')
         || ' mime=' || coalesce(array_to_string(allowed_mime_types, ','), '-')
    from storage.buckets
) s
order by line;
