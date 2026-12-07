-- PROJ-31: Zeilen pro Tabelle (App-Tabellen + übernommene Auth-Tabellen), eine Zeile pro Tabelle.
select schemaname || '.' || tablename || ' '
       || (xpath('/row/c/text()',
                 query_to_xml(format('select count(*) as c from %I.%I', schemaname, tablename),
                              false, true, '')))[1]::text
  from pg_tables
 where schemaname = 'public'
    or (schemaname = 'auth' and tablename in ('users', 'identities'))
 order by 1;
