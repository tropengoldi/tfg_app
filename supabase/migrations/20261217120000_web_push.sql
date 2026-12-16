-- PROJ-17 · Web-Push-Benachrichtigungen
--
--   Tabellen
--     push_subscriptions  eine Zeile pro Gerät mit eingeschaltetem Push: Person, Zustelladresse
--                         (endpoint, eindeutig) + die zwei Schlüssel des Geräts, grobe Gerätebezeichnung
--     push_test_log       reiner Zähler für das Test-Push-Limit (wer + wann, kein Inhalt)
--
--   Lesen: eigene Geräte-Anmeldungen direkt per RLS; fremde nie. Den Versand übernimmt der Server mit dem
--   Verwaltungszugang (Service Role), Zustelladressen gelangen nie in fremde Browser.
--   Schreiben: nur über die SECURITY-DEFINER-Funktionen unten; Direktrechte entzogen.
--
--   Regeln
--     - save_push_subscription: aktives Mitglied; meldet das Gerät für die aufrufende Person an.
--       Gehört die Zustelladresse schon einer anderen Person (geteiltes Gerät), wechselt sie.
--     - delete_push_subscription: jede angemeldete Person, nur eigene Geräte (auch deaktiviert,
--       damit das Abmelden immer aufräumen kann)
--     - register_push_test: aktives Mitglied, max. 5 Test-Pushes pro Person und Stunde (Advisory-Lock)
--     - Deaktivierung (profiles.is_active → false) löscht alle Geräte-Anmeldungen der Person (Trigger)
--     - Konto gelöscht → Kaskade
--
--   Nachrichten (PROJ-16): Leseregel erweitert. Bisher las nur der Absender seine Nachricht, jetzt auch
--   ihre (aktiven) Empfänger — Ziel der neuen Leseseite. Die Empfängerliste (message_recipients) bleibt
--   nur für den Absender lesbar; der Admin bekommt keinen Sonderzugriff.
--
--   Neue Fehlercodes (TS043 war der letzte; PT-Klasse tabu):
--     TS044 Test-Push-Limit erreicht
--     TS045 ungültige Geräte-Anmeldung

begin;

-- ===========================================================================
-- 1 · Geräte-Anmeldungen
-- ===========================================================================
create table public.push_subscriptions (
  id           uuid        primary key default gen_random_uuid(),
  profile_id   uuid        not null references public.profiles (id) on delete cascade,
  endpoint     text        not null unique
                           check (char_length(endpoint) between 12 and 2048 and endpoint like 'https://%'),
  p256dh       text        not null check (char_length(p256dh) between 20 and 200),
  auth         text        not null check (char_length(auth) between 8 and 100),
  device_label text        check (device_label is null or char_length(device_label) <= 60),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);

comment on table public.push_subscriptions is
  'PROJ-17: Web-Push-Zustelladressen je Gerät. Lesen nur eigene Zeilen; Versand serverseitig mit Service Role.';

create index idx_push_subscriptions_profile on public.push_subscriptions (profile_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon;
revoke insert, update, delete on public.push_subscriptions from authenticated;

create policy push_subscriptions_select_own on public.push_subscriptions
  for select to authenticated
  using (profile_id = (select auth.uid()));

-- ===========================================================================
-- 2 · Zähler für Test-Pushes (Muster PROJ-30)
-- ===========================================================================
create table public.push_test_log (
  id          bigint generated always as identity primary key,
  profile_id  uuid        not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);

comment on table public.push_test_log is
  'PROJ-17: Zähler für das Test-Push-Limit (nur wer + wann). Einträge > 1 Tag löscht register_push_test().';

create index idx_push_test_log_profile_time on public.push_test_log (profile_id, created_at);

alter table public.push_test_log enable row level security;
-- Bewusst KEINE Policy: Direktzugriff für anon/authenticated komplett gesperrt.
revoke all on public.push_test_log from anon, authenticated;

-- ===========================================================================
-- 3 · Funktionen
-- ===========================================================================
create or replace function public.save_push_subscription(
  p_endpoint     text,
  p_p256dh       text,
  p_auth         text,
  p_device_label text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_label text := nullif(left(trim(coalesce(p_device_label, '')), 60), '');
begin
  if v_uid is null or not public.is_active_member() then
    raise exception 'Dazu fehlt dir die Berechtigung.' using errcode = 'TS004';
  end if;

  if p_endpoint is null or p_endpoint not like 'https://%'
     or char_length(p_endpoint) not between 12 and 2048
     or p_p256dh is null or char_length(p_p256dh) not between 20 and 200
     or p_auth is null or char_length(p_auth) not between 8 and 100 then
    raise exception 'Die Geräte-Anmeldung für Benachrichtigungen ist ungültig.' using errcode = 'TS045';
  end if;

  insert into public.push_subscriptions (profile_id, endpoint, p256dh, auth, device_label)
  values (v_uid, p_endpoint, p_p256dh, p_auth, v_label)
  on conflict (endpoint) do update
    set profile_id   = excluded.profile_id,
        p256dh       = excluded.p256dh,
        auth         = excluded.auth,
        device_label = excluded.device_label,
        created_at   = case when public.push_subscriptions.profile_id = excluded.profile_id
                            then public.push_subscriptions.created_at else now() end,
        last_used_at = null;
end;
$$;

comment on function public.save_push_subscription(text, text, text, text) is
  'PROJ-17: meldet dieses Gerät für Push an (geteiltes Gerät wechselt zur aufrufenden Person).';

revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
grant  execute on function public.save_push_subscription(text, text, text, text) to authenticated;

create or replace function public.delete_push_subscription(p_endpoint text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Dazu fehlt dir die Berechtigung.' using errcode = 'TS004';
  end if;

  delete from public.push_subscriptions
  where endpoint = p_endpoint
    and profile_id = v_uid;
end;
$$;

comment on function public.delete_push_subscription(text) is
  'PROJ-17: meldet ein eigenes Gerät von Push ab (fremde Geräte bleiben unberührt).';

revoke execute on function public.delete_push_subscription(text) from public, anon;
grant  execute on function public.delete_push_subscription(text) to authenticated;

create or replace function public.register_push_test()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_count integer;
begin
  if v_uid is null or not public.is_active_member() then
    raise exception 'Dazu fehlt dir die Berechtigung.' using errcode = 'TS004';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('push-test:' || v_uid::text, 0));

  delete from public.push_test_log
  where created_at < now() - interval '1 day';

  select count(*) into v_count
  from public.push_test_log
  where profile_id = v_uid
    and created_at > now() - interval '1 hour';

  if v_count >= 5 then
    raise exception 'Bitte warte kurz mit der nächsten Testbenachrichtigung.' using errcode = 'TS044';
  end if;

  insert into public.push_test_log (profile_id) values (v_uid);
end;
$$;

comment on function public.register_push_test() is
  'PROJ-17: reserviert einen Test-Push (max. 5 pro Person und Stunde, sonst TS044).';

revoke execute on function public.register_push_test() from public, anon;
grant  execute on function public.register_push_test() to authenticated;

-- ===========================================================================
-- 4 · Deaktivierung räumt Geräte-Anmeldungen auf
-- ===========================================================================
create or replace function public.push_subscriptions_on_deactivate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.push_subscriptions where profile_id = new.id;
  return new;
end;
$$;

revoke execute on function public.push_subscriptions_on_deactivate() from public, anon, authenticated;

create trigger profiles_push_cleanup_on_deactivate
  after update of is_active on public.profiles
  for each row
  when (old.is_active is distinct from new.is_active and new.is_active = false)
  execute function public.push_subscriptions_on_deactivate();

-- ===========================================================================
-- 5 · Nachrichten: Empfänger dürfen die Nachricht lesen (Leseseite)
-- ===========================================================================
create or replace function public.is_message_recipient(p_message uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active_member()
     and exists (
       select 1 from public.message_recipients
       where message_id = p_message and profile_id = (select auth.uid())
     );
$$;

revoke execute on function public.is_message_recipient(uuid) from public, anon;
grant  execute on function public.is_message_recipient(uuid) to authenticated;

create policy messages_select_recipient on public.messages
  for select to authenticated
  using ((select public.is_message_recipient(id)));

commit;
