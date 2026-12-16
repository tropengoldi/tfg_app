-- PROJ-32 · Terminabstimmung (Doodle-artig)
--
--   Tabellen
--     date_polls          Abstimmung: Titel, Frist, gestartet von, Status (open/closed/cancelled),
--                         finaler Termin, is_test (vom startenden Konto übernommen, PROJ-26)
--     date_poll_days      vorgeschlagene Tage (je Abstimmung eindeutig, max. 15)
--     date_poll_invitees  Eingeladene (die startende Person ist immer dabei)
--     date_poll_votes     Antwort je Tag + Person: yes / maybe / no; keine Zeile = keine Angabe
--     date_poll_mail_log  reiner Zähler für das Mail-Limit (wer + wann, kein Inhalt)
--
--   Lesen: direkt per RLS, sichtbar für aktive Eingeladene und den Admin (can_view_date_poll).
--   Schreiben: nur über die SECURITY-DEFINER-Funktionen unten; Direktrechte entzogen.
--
--   Regeln
--     - „heute“ = Datum in Europe/Berlin (date_poll_today)
--     - starten: aktives Mitglied, Titel 1–80, 1–15 Tage ab heute, Frist ab heute,
--       ≥ 1 weitere eingeladene Person; Eingeladene aktiv und mit gleichem is_test wie die Abstimmung
--     - abstimmen: eingeladen + aktiv, Abstimmung offen, Tag gehört dazu und ist nicht vergangen
--     - bearbeiten/festlegen/abbrechen: startende Person oder Admin (beide aktiv), nur solange offen
--     - festlegen: Tag gehört dazu und ist nicht vergangen; erste Aktion gewinnt (Zeilensperre)
--     - löschen: startende Person oder Admin, nur abgeschlossen/abgebrochen
--     - Mail-Limit: starten + einladen zusammen max. 10 pro Person und Stunde
--     - Funktionen, nach denen Mails gehen, liefern die Empfänger (aktiv, ohne die aufrufende
--       Person) gleich mit; beim Festlegen zusätzlich aktive Admins (nicht bei Test-Abstimmungen)
--
--   Fremdschlüssel: alles on delete cascade (auch created_by → eine gelöschte Person nimmt ihre
--   Abstimmungen mit). Antworten hängen per zusammengesetztem Schlüssel an Einladung UND Tag,
--   Ausladen oder Tag entfernen löscht die zugehörigen Antworten automatisch.
--
--   Neue Fehlercodes TS030–TS043 (TS029 war der letzte; PT-Klasse tabu):
--     TS030 Abstimmung gibt es nicht (oder nicht sichtbar)   TS037 startende Person nicht ausladbar
--     TS031 Abstimmung nicht mehr offen                      TS038 offene Abstimmung nicht löschbar
--     TS032 nicht eingeladen                                 TS039 Mail-Limit erreicht
--     TS033 Tag liegt in der Vergangenheit                   TS040 Person nicht einladbar
--     TS034 mehr als 15 Tage                                 TS041 Frist in der Vergangenheit
--     TS035 kein Tag bzw. letzter Tag                        TS042 Titel leer oder zu lang
--     TS036 keine weitere eingeladene Person                 TS043 Tag gehört nicht zur Abstimmung

begin;

-- ===========================================================================
-- 1 · Tabellen
-- ===========================================================================
create table public.date_polls (
  id          uuid        primary key default gen_random_uuid(),
  title       text        not null check (char_length(title) between 1 and 80),
  deadline    date,
  created_by  uuid        not null references public.profiles (id) on delete cascade,
  is_test     boolean     not null default false,
  status      text        not null default 'open' check (status in ('open', 'closed', 'cancelled')),
  final_date  date,
  created_at  timestamptz not null default now(),
  closed_at   timestamptz,
  constraint date_polls_final_date_iff_closed check ((status = 'closed') = (final_date is not null)),
  constraint date_polls_closed_at_iff_not_open check ((status = 'open') = (closed_at is null))
);

comment on table public.date_polls is
  'PROJ-32: Terminabstimmung. is_test wird vom startenden Konto übernommen (PROJ-26).';

create index idx_date_polls_created_by on public.date_polls (created_by, created_at);
create index idx_date_polls_status     on public.date_polls (status, created_at desc);

create table public.date_poll_days (
  id          uuid        primary key default gen_random_uuid(),
  poll_id     uuid        not null references public.date_polls (id) on delete cascade,
  day         date        not null,
  created_at  timestamptz not null default now(),
  constraint date_poll_days_unique_day unique (poll_id, day),
  constraint date_poll_days_id_poll    unique (id, poll_id)
);

create table public.date_poll_invitees (
  poll_id     uuid        not null references public.date_polls (id) on delete cascade,
  profile_id  uuid        not null references public.profiles (id) on delete cascade,
  invited_at  timestamptz not null default now(),
  primary key (poll_id, profile_id)
);

create index idx_date_poll_invitees_profile on public.date_poll_invitees (profile_id);

create table public.date_poll_votes (
  day_id      uuid        not null,
  poll_id     uuid        not null,
  profile_id  uuid        not null,
  answer      text        not null check (answer in ('yes', 'maybe', 'no')),
  updated_at  timestamptz not null default now(),
  primary key (day_id, profile_id),
  foreign key (day_id, poll_id)
    references public.date_poll_days (id, poll_id) on delete cascade,
  foreign key (poll_id, profile_id)
    references public.date_poll_invitees (poll_id, profile_id) on delete cascade
);

create index idx_date_poll_votes_poll_profile on public.date_poll_votes (poll_id, profile_id);

create table public.date_poll_mail_log (
  id          bigint generated always as identity primary key,
  profile_id  uuid        not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);

comment on table public.date_poll_mail_log is
  'PROJ-32: Zähler für das Mail-Limit (starten + einladen, max. 10/Stunde). Einträge > 1 Tag werden gelöscht.';

create index idx_date_poll_mail_log_profile_time on public.date_poll_mail_log (profile_id, created_at);

-- ===========================================================================
-- 2 · Hilfsfunktionen
-- ===========================================================================

-- „Heute“ nach deutscher Zeit — eine Stelle für alle Vergangenheits-Prüfungen.
create or replace function public.date_poll_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Berlin')::date;
$$;

-- Sieht der aktuelle Nutzer die Abstimmung? Aktiv UND (eingeladen ODER Admin).
-- SECURITY DEFINER: liest date_poll_invitees ohne RLS-Zyklus.
create or replace function public.can_view_date_poll(p_poll uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active_member() and (
    public.is_admin()
    or exists (
      select 1 from public.date_poll_invitees i
      where i.poll_id = p_poll and i.profile_id = (select auth.uid())
    )
  );
$$;

revoke execute on function public.date_poll_today()        from public, anon;
revoke execute on function public.can_view_date_poll(uuid) from public, anon;
grant  execute on function public.date_poll_today()        to authenticated;
grant  execute on function public.can_view_date_poll(uuid) to authenticated;

-- Intern: sperrt die Abstimmung (FOR UPDATE) und prüft Sichtbarkeit, Verwaltungsrecht
-- (startende Person oder Admin) und optional „offen“. Nur von den RPCs unten aufrufbar.
create or replace function public.date_poll_lock_managed(p_poll uuid, p_require_open boolean)
returns public.date_polls
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_poll public.date_polls;
begin
  if not public.is_active_member() then
    raise exception 'Dazu fehlt dir die Berechtigung.' using errcode = 'TS004';
  end if;

  select * into v_poll from public.date_polls where id = p_poll for update;
  if not found or not public.can_view_date_poll(p_poll) then
    raise exception 'Diese Terminabstimmung gibt es nicht (mehr).' using errcode = 'TS030';
  end if;

  if not (public.is_admin() or v_poll.created_by = (select auth.uid())) then
    raise exception 'Dazu fehlt dir die Berechtigung.' using errcode = 'TS004';
  end if;

  if p_require_open and v_poll.status <> 'open' then
    raise exception 'Die Terminabstimmung ist bereits abgeschlossen.' using errcode = 'TS031';
  end if;

  return v_poll;
end;
$$;

revoke execute on function public.date_poll_lock_managed(uuid, boolean) from public, anon, authenticated;

-- Intern: Mail-Limit (starten + einladen) — max. 10 pro Person und Stunde, sonst TS039.
create or replace function public.date_poll_register_mail()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('date_poll_mail:' || v_uid::text, 0));

  delete from public.date_poll_mail_log where created_at < now() - interval '1 day';

  select count(*) into v_count
  from public.date_poll_mail_log
  where profile_id = v_uid and created_at > now() - interval '1 hour';

  if v_count >= 10 then
    raise exception 'Du hast gerade viele Abstimmungen gestartet oder Einladungen verschickt – bitte versuch es später noch einmal.'
      using errcode = 'TS039';
  end if;

  insert into public.date_poll_mail_log (profile_id) values (v_uid);
end;
$$;

revoke execute on function public.date_poll_register_mail() from public, anon, authenticated;

-- ===========================================================================
-- 3 · Zugriff: RLS an, nur Lesen direkt
-- ===========================================================================
alter table public.date_polls         enable row level security;
alter table public.date_poll_days     enable row level security;
alter table public.date_poll_invitees enable row level security;
alter table public.date_poll_votes    enable row level security;
alter table public.date_poll_mail_log enable row level security;

revoke all on public.date_polls         from anon, authenticated;
revoke all on public.date_poll_days     from anon, authenticated;
revoke all on public.date_poll_invitees from anon, authenticated;
revoke all on public.date_poll_votes    from anon, authenticated;
revoke all on public.date_poll_mail_log from anon, authenticated;
-- date_poll_mail_log: bewusst KEINE Policy und kein Leserecht.

grant select on public.date_polls         to authenticated;
grant select on public.date_poll_days     to authenticated;
grant select on public.date_poll_invitees to authenticated;
grant select on public.date_poll_votes    to authenticated;

create policy date_polls_select_visible on public.date_polls
  for select to authenticated
  using (public.can_view_date_poll(id));

create policy date_poll_days_select_visible on public.date_poll_days
  for select to authenticated
  using (public.can_view_date_poll(poll_id));

create policy date_poll_invitees_select_visible on public.date_poll_invitees
  for select to authenticated
  using (public.can_view_date_poll(poll_id));

create policy date_poll_votes_select_visible on public.date_poll_votes
  for select to authenticated
  using (public.can_view_date_poll(poll_id));

-- ===========================================================================
-- 4 · Abstimmung starten
-- ===========================================================================
create or replace function public.create_date_poll(
  p_title       text,
  p_deadline    date,
  p_days        date[],
  p_invitee_ids uuid[]
) returns table (
  poll_id         uuid,
  recipient_id    uuid,
  recipient_email text,
  recipient_name  text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid     uuid := (select auth.uid());
  v_today   date := public.date_poll_today();
  v_title   text := btrim(coalesce(p_title, ''));
  v_days    date[];
  v_inv     uuid[];
  v_is_test boolean;
  v_poll    uuid;
begin
  if v_uid is null or not public.is_active_member() then
    raise exception 'Dazu fehlt dir die Berechtigung.' using errcode = 'TS004';
  end if;

  if char_length(v_title) = 0 or char_length(v_title) > 80 then
    raise exception 'Bitte einen Titel mit höchstens 80 Zeichen eingeben.' using errcode = 'TS042';
  end if;

  if p_deadline is not null and p_deadline < v_today then
    raise exception 'Die Frist liegt in der Vergangenheit.' using errcode = 'TS041';
  end if;

  select coalesce(array_agg(distinct d), array[]::date[]) into v_days
  from unnest(coalesce(p_days, array[]::date[])) d
  where d is not null;

  if cardinality(v_days) = 0 then
    raise exception 'Eine Abstimmung braucht mindestens einen Tag.' using errcode = 'TS035';
  end if;
  if exists (select 1 from unnest(v_days) d where d < v_today) then
    raise exception 'Dieser Tag liegt in der Vergangenheit.' using errcode = 'TS033';
  end if;
  if cardinality(v_days) > 15 then
    raise exception 'Höchstens 15 Tage pro Abstimmung.' using errcode = 'TS034';
  end if;

  select coalesce(array_agg(distinct x), array[]::uuid[]) into v_inv
  from unnest(coalesce(p_invitee_ids, array[]::uuid[])) x
  where x is not null and x <> v_uid;

  if cardinality(v_inv) = 0 then
    raise exception 'Lade mindestens eine weitere Person ein.' using errcode = 'TS036';
  end if;

  select p.is_test into v_is_test from public.profiles p where p.id = v_uid;

  if (
    select count(*) from public.profiles p
    where p.id = any (v_inv) and p.is_active and p.is_test = v_is_test
  ) <> cardinality(v_inv) then
    raise exception 'Mindestens eine ausgewählte Person kann nicht eingeladen werden.' using errcode = 'TS040';
  end if;

  perform public.date_poll_register_mail();

  insert into public.date_polls (title, deadline, created_by, is_test)
  values (v_title, p_deadline, v_uid, v_is_test)
  returning id into v_poll;

  insert into public.date_poll_days (poll_id, day)
  select v_poll, d from unnest(v_days) d;

  insert into public.date_poll_invitees (poll_id, profile_id)
  select v_poll, x from unnest(v_inv || v_uid) x;

  return query
  select v_poll, p.id, u.email::text, p.display_name
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.id = any (v_inv);
end;
$$;

comment on function public.create_date_poll(text, date, date[], uuid[]) is
  'PROJ-32: startet eine Terminabstimmung; liefert die neue ID und die Mail-Empfänger (alle Eingeladenen außer der startenden Person).';

revoke execute on function public.create_date_poll(text, date, date[], uuid[]) from public, anon;
grant  execute on function public.create_date_poll(text, date, date[], uuid[]) to authenticated;

-- ===========================================================================
-- 5 · Abstimmen (alle Antworten einer Person in einem Rutsch)
--     p_answers[i] = 'yes' | 'maybe' | 'no' | null (null = Antwort zurücknehmen)
-- ===========================================================================
create or replace function public.save_date_poll_votes(
  p_poll    uuid,
  p_day_ids uuid[],
  p_answers text[]
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_status text;
  v_n      integer := coalesce(cardinality(p_day_ids), 0);
begin
  if v_uid is null or not public.is_active_member() then
    raise exception 'Dazu fehlt dir die Berechtigung.' using errcode = 'TS004';
  end if;

  -- FOR SHARE: wartet auf ein gleichzeitiges Festlegen/Abbrechen (FOR UPDATE).
  select status into v_status from public.date_polls where id = p_poll for share;
  if not found or not public.can_view_date_poll(p_poll) then
    raise exception 'Diese Terminabstimmung gibt es nicht (mehr).' using errcode = 'TS030';
  end if;

  if not exists (
    select 1 from public.date_poll_invitees
    where poll_id = p_poll and profile_id = v_uid
  ) then
    raise exception 'Du bist zu dieser Terminabstimmung nicht eingeladen.' using errcode = 'TS032';
  end if;

  if v_status <> 'open' then
    raise exception 'Die Terminabstimmung ist bereits abgeschlossen.' using errcode = 'TS031';
  end if;

  if v_n <> coalesce(cardinality(p_answers), 0) then
    raise exception 'Ungültige Eingabe.' using errcode = '22023';
  end if;
  if v_n = 0 then
    return;
  end if;

  if (select count(distinct d) from unnest(p_day_ids) d) <> v_n
     or exists (select 1 from unnest(p_day_ids) d where d is null)
     or exists (select 1 from unnest(p_answers) a where a is not null and a not in ('yes', 'maybe', 'no'))
  then
    raise exception 'Ungültige Eingabe.' using errcode = '22023';
  end if;

  if exists (
    select 1 from unnest(p_day_ids) d
    where not exists (select 1 from public.date_poll_days pd where pd.id = d and pd.poll_id = p_poll)
  ) then
    raise exception 'Dieser Tag gehört nicht (mehr) zur Abstimmung.' using errcode = 'TS043';
  end if;

  if exists (
    select 1 from public.date_poll_days pd
    where pd.id = any (p_day_ids) and pd.day < public.date_poll_today()
  ) then
    raise exception 'Dieser Tag liegt in der Vergangenheit.' using errcode = 'TS033';
  end if;

  delete from public.date_poll_votes v
  using unnest(p_day_ids, p_answers) as t(d, a)
  where t.a is null
    and v.day_id = t.d
    and v.profile_id = v_uid;

  insert into public.date_poll_votes (day_id, poll_id, profile_id, answer)
  select t.d, p_poll, v_uid, t.a
  from unnest(p_day_ids, p_answers) as t(d, a)
  where t.a is not null
  on conflict (day_id, profile_id)
  do update set answer = excluded.answer, updated_at = now();
end;
$$;

revoke execute on function public.save_date_poll_votes(uuid, uuid[], text[]) from public, anon;
grant  execute on function public.save_date_poll_votes(uuid, uuid[], text[]) to authenticated;

-- ===========================================================================
-- 6 · Bearbeiten (startende Person oder Admin, nur offen)
-- ===========================================================================
create or replace function public.update_date_poll(
  p_poll     uuid,
  p_title    text,
  p_deadline date
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_poll  public.date_polls;
  v_title text := btrim(coalesce(p_title, ''));
begin
  v_poll := public.date_poll_lock_managed(p_poll, true);

  if char_length(v_title) = 0 or char_length(v_title) > 80 then
    raise exception 'Bitte einen Titel mit höchstens 80 Zeichen eingeben.' using errcode = 'TS042';
  end if;

  -- Eine bereits abgelaufene, unveränderte Frist blockiert das Umbenennen nicht.
  if p_deadline is not null
     and p_deadline is distinct from v_poll.deadline
     and p_deadline < public.date_poll_today()
  then
    raise exception 'Die Frist liegt in der Vergangenheit.' using errcode = 'TS041';
  end if;

  update public.date_polls
  set title = v_title, deadline = p_deadline
  where id = p_poll;
end;
$$;

revoke execute on function public.update_date_poll(uuid, text, date) from public, anon;
grant  execute on function public.update_date_poll(uuid, text, date) to authenticated;

create or replace function public.add_date_poll_days(
  p_poll uuid,
  p_days date[]
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new      date[];
  v_existing integer;
begin
  perform public.date_poll_lock_managed(p_poll, true);

  -- bereits vorhandene Tage still überspringen
  select coalesce(array_agg(distinct d), array[]::date[]) into v_new
  from unnest(coalesce(p_days, array[]::date[])) d
  where d is not null
    and not exists (select 1 from public.date_poll_days pd where pd.poll_id = p_poll and pd.day = d);

  if cardinality(v_new) = 0 then
    return;
  end if;

  if exists (select 1 from unnest(v_new) d where d < public.date_poll_today()) then
    raise exception 'Dieser Tag liegt in der Vergangenheit.' using errcode = 'TS033';
  end if;

  select count(*) into v_existing from public.date_poll_days where poll_id = p_poll;
  if v_existing + cardinality(v_new) > 15 then
    raise exception 'Höchstens 15 Tage pro Abstimmung.' using errcode = 'TS034';
  end if;

  insert into public.date_poll_days (poll_id, day)
  select p_poll, d from unnest(v_new) d;
end;
$$;

revoke execute on function public.add_date_poll_days(uuid, date[]) from public, anon;
grant  execute on function public.add_date_poll_days(uuid, date[]) to authenticated;

create or replace function public.remove_date_poll_day(
  p_poll   uuid,
  p_day_id uuid
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.date_poll_lock_managed(p_poll, true);

  if not exists (select 1 from public.date_poll_days where id = p_day_id and poll_id = p_poll) then
    raise exception 'Dieser Tag gehört nicht (mehr) zur Abstimmung.' using errcode = 'TS043';
  end if;

  if (select count(*) from public.date_poll_days where poll_id = p_poll) <= 1 then
    raise exception 'Eine Abstimmung braucht mindestens einen Tag.' using errcode = 'TS035';
  end if;

  -- Antworten zu diesem Tag gehen per Fremdschlüssel mit.
  delete from public.date_poll_days where id = p_day_id and poll_id = p_poll;
end;
$$;

revoke execute on function public.remove_date_poll_day(uuid, uuid) from public, anon;
grant  execute on function public.remove_date_poll_day(uuid, uuid) to authenticated;

-- Lädt Mitglieder nach; liefert nur die NEU Eingeladenen als Mail-Empfänger.
create or replace function public.invite_date_poll_members(
  p_poll        uuid,
  p_profile_ids uuid[]
) returns table (
  recipient_id    uuid,
  recipient_email text,
  recipient_name  text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_poll public.date_polls;
  v_new  uuid[];
begin
  v_poll := public.date_poll_lock_managed(p_poll, true);

  select coalesce(array_agg(distinct x), array[]::uuid[]) into v_new
  from unnest(coalesce(p_profile_ids, array[]::uuid[])) x
  where x is not null
    and not exists (
      select 1 from public.date_poll_invitees i where i.poll_id = p_poll and i.profile_id = x
    );

  if cardinality(v_new) = 0 then
    return;
  end if;

  if (
    select count(*) from public.profiles p
    where p.id = any (v_new) and p.is_active and p.is_test = v_poll.is_test
  ) <> cardinality(v_new) then
    raise exception 'Mindestens eine ausgewählte Person kann nicht eingeladen werden.' using errcode = 'TS040';
  end if;

  perform public.date_poll_register_mail();

  insert into public.date_poll_invitees (poll_id, profile_id)
  select p_poll, x from unnest(v_new) x;

  return query
  select p.id, u.email::text, p.display_name
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.id = any (v_new)
    and p.id <> (select auth.uid());
end;
$$;

revoke execute on function public.invite_date_poll_members(uuid, uuid[]) from public, anon;
grant  execute on function public.invite_date_poll_members(uuid, uuid[]) to authenticated;

-- Lädt aus; Antworten der Person gehen per Fremdschlüssel mit. Keine Mail.
create or replace function public.uninvite_date_poll_member(
  p_poll       uuid,
  p_profile_id uuid
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_poll public.date_polls;
begin
  v_poll := public.date_poll_lock_managed(p_poll, true);

  if p_profile_id = v_poll.created_by then
    raise exception 'Wer die Abstimmung gestartet hat, kann nicht ausgeladen werden.' using errcode = 'TS037';
  end if;

  delete from public.date_poll_invitees where poll_id = p_poll and profile_id = p_profile_id;
end;
$$;

revoke execute on function public.uninvite_date_poll_member(uuid, uuid) from public, anon;
grant  execute on function public.uninvite_date_poll_member(uuid, uuid) to authenticated;

-- ===========================================================================
-- 7 · Festlegen, Abbrechen, Löschen
-- ===========================================================================

-- Legt den Termin fest. Mail an aktive Eingeladene + (außer bei Test-Abstimmungen) aktive Admins,
-- jeweils ohne die aufrufende Person.
create or replace function public.finalize_date_poll(
  p_poll   uuid,
  p_day_id uuid
) returns table (
  recipient_id    uuid,
  recipient_email text,
  recipient_name  text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_poll public.date_polls;
  v_day  date;
begin
  v_poll := public.date_poll_lock_managed(p_poll, true);

  select pd.day into v_day from public.date_poll_days pd where pd.id = p_day_id and pd.poll_id = p_poll;
  if not found then
    raise exception 'Dieser Tag gehört nicht (mehr) zur Abstimmung.' using errcode = 'TS043';
  end if;
  if v_day < public.date_poll_today() then
    raise exception 'Dieser Tag liegt in der Vergangenheit.' using errcode = 'TS033';
  end if;

  update public.date_polls
  set status = 'closed', final_date = v_day, closed_at = now()
  where id = p_poll;

  return query
  select p.id, u.email::text, p.display_name
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.is_active
    and p.id <> (select auth.uid())
    and (
      exists (select 1 from public.date_poll_invitees i where i.poll_id = p_poll and i.profile_id = p.id)
      or (not v_poll.is_test and p.role = 'admin')
    );
end;
$$;

revoke execute on function public.finalize_date_poll(uuid, uuid) from public, anon;
grant  execute on function public.finalize_date_poll(uuid, uuid) to authenticated;

create or replace function public.cancel_date_poll(p_poll uuid)
returns table (
  recipient_id    uuid,
  recipient_email text,
  recipient_name  text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.date_poll_lock_managed(p_poll, true);

  update public.date_polls
  set status = 'cancelled', closed_at = now()
  where id = p_poll;

  return query
  select p.id, u.email::text, p.display_name
  from public.date_poll_invitees i
  join public.profiles p on p.id = i.profile_id
  join auth.users u on u.id = p.id
  where i.poll_id = p_poll
    and p.is_active
    and p.id <> (select auth.uid());
end;
$$;

revoke execute on function public.cancel_date_poll(uuid) from public, anon;
grant  execute on function public.cancel_date_poll(uuid) to authenticated;

create or replace function public.delete_date_poll(p_poll uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_poll public.date_polls;
begin
  v_poll := public.date_poll_lock_managed(p_poll, false);

  if v_poll.status = 'open' then
    raise exception 'Eine offene Abstimmung lässt sich nicht löschen – bitte erst abbrechen.' using errcode = 'TS038';
  end if;

  delete from public.date_polls where id = p_poll;
end;
$$;

revoke execute on function public.delete_date_poll(uuid) from public, anon;
grant  execute on function public.delete_date_poll(uuid) to authenticated;

commit;
