import { getActiveMembers } from '@/lib/queries/community'
import {
  berlinTodayISO,
  needsMyVote,
  pollProgress,
  prefillParticipantIds,
  type DatePollAnswer,
  type DatePollStatus,
  type PollDay,
  type PollInvitee,
  type PollVote,
} from '@/lib/date-polls'
import { createClient } from '@/lib/supabase/server'

/**
 * PROJ-32 · Terminabstimmung — Lesezugriffe. Sichtbarkeit regelt die
 * Datenbank (RLS `can_view_date_poll`: aktive Eingeladene + Admin); hier wird
 * nur gelesen und zusammengesetzt. Berechnungen stecken in `src/lib/date-polls.ts`.
 */

const LIST_LIMIT = 100

export interface PollListItem {
  id: string
  title: string
  status: DatePollStatus
  deadline: string | null
  finalDate: string | null
  createdAt: string
  closedAt: string | null
  creatorName: string
  dayCount: number
  progress: { voted: number; total: number }
  isInvited: boolean
  needsMyVote: boolean
}

export interface DatePollOverview {
  open: PollListItem[]
  done: PollListItem[]
}

export interface DatePollDetail {
  id: string
  title: string
  status: DatePollStatus
  deadline: string | null
  finalDate: string | null
  createdAt: string
  createdBy: string
  creatorName: string
  /** PROJ-26: Test-Abstimmung (nur Testkonten einladbar) */
  isTest: boolean
  days: PollDay[]
  invitees: PollInvitee[]
  votes: PollVote[]
  isInvited: boolean
  canManage: boolean
  isAdmin: boolean
  today: string
}

interface PollRow {
  id: string
  title: string
  status: string
  deadline: string | null
  final_date: string | null
  created_at: string
  closed_at: string | null
  created_by: string
  is_test: boolean
}

/** Tage, Einladungen (mit Namen) und Antworten für mehrere Abstimmungen — 4 Abfragen, kein N+1. */
async function loadChildren(pollIds: string[]) {
  const supabase = await createClient()
  if (pollIds.length === 0) {
    return { days: [], invitees: [], votes: [], profiles: new Map<string, { name: string; isActive: boolean }>() }
  }

  const [daysRes, invRes, votesRes] = await Promise.all([
    supabase.from('date_poll_days').select('id, poll_id, day, created_at').in('poll_id', pollIds),
    supabase.from('date_poll_invitees').select('poll_id, profile_id, invited_at').in('poll_id', pollIds),
    supabase
      .from('date_poll_votes')
      .select('day_id, poll_id, profile_id, answer, updated_at')
      .in('poll_id', pollIds),
  ])
  if (daysRes.error) throw daysRes.error
  if (invRes.error) throw invRes.error
  if (votesRes.error) throw votesRes.error

  const profileIds = [...new Set((invRes.data ?? []).map((i) => i.profile_id))]
  const profiles = new Map<string, { name: string; isActive: boolean }>()
  if (profileIds.length > 0) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, is_active')
      .in('id', profileIds)
    if (error) throw error
    for (const p of data ?? []) profiles.set(p.id, { name: p.display_name, isActive: p.is_active })
  }

  return { days: daysRes.data ?? [], invitees: invRes.data ?? [], votes: votesRes.data ?? [], profiles }
}

function toDays(rows: { id: string; day: string; created_at: string }[]): PollDay[] {
  return rows.map((d) => ({ id: d.id, day: d.day, createdAt: d.created_at }))
}

function toInvitees(
  rows: { profile_id: string; invited_at: string }[],
  profiles: Map<string, { name: string; isActive: boolean }>,
): PollInvitee[] {
  return rows.map((i) => {
    const p = profiles.get(i.profile_id)
    return {
      profileId: i.profile_id,
      name: p?.name ?? 'Unbekannt',
      isActive: p?.isActive ?? false,
      invitedAt: i.invited_at,
    }
  })
}

function toVotes(rows: { day_id: string; profile_id: string; answer: string; updated_at: string }[]): PollVote[] {
  return rows.map((v) => ({
    dayId: v.day_id,
    profileId: v.profile_id,
    answer: v.answer as DatePollAnswer,
    updatedAt: v.updated_at,
  }))
}

async function buildListItems(polls: PollRow[], viewerId: string): Promise<PollListItem[]> {
  const { days, invitees, votes, profiles } = await loadChildren(polls.map((p) => p.id))
  const today = berlinTodayISO()

  return polls.map((p) => {
    const pDays = toDays(days.filter((d) => d.poll_id === p.id))
    const pInv = toInvitees(
      invitees.filter((i) => i.poll_id === p.id),
      profiles,
    )
    const pVotes = toVotes(votes.filter((v) => v.poll_id === p.id))
    const isInvited = pInv.some((i) => i.profileId === viewerId)
    return {
      id: p.id,
      title: p.title,
      status: p.status as DatePollStatus,
      deadline: p.deadline,
      finalDate: p.final_date,
      createdAt: p.created_at,
      closedAt: p.closed_at,
      creatorName: profiles.get(p.created_by)?.name ?? 'Unbekannt',
      dayCount: pDays.length,
      progress: pollProgress(pInv, pVotes),
      isInvited,
      needsMyVote:
        isInvited && p.status === 'open' && needsMyVote({ days: pDays, votes: pVotes, viewerId, today }),
    }
  })
}

const POLL_COLUMNS = 'id, title, status, deadline, final_date, created_at, closed_at, created_by, is_test' as const

/** Übersicht `/termine`: offene (neueste zuerst) und abgeschlossene/abgebrochene (zuletzt beendete zuerst). */
export async function getDatePollOverview(viewerId: string): Promise<DatePollOverview> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('date_polls')
    .select(POLL_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(LIST_LIMIT)
  if (error) throw error

  const items = await buildListItems(data ?? [], viewerId)
  return {
    open: items.filter((i) => i.status === 'open'),
    done: items
      .filter((i) => i.status !== 'open')
      .sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? '')),
  }
}

/** Startseiten-Karte: offene Abstimmungen, zu denen die Person eingeladen ist (Admin-Sicht zählt nicht). */
export async function getOpenDatePollsForViewer(viewerId: string): Promise<PollListItem[]> {
  const supabase = await createClient()
  const { data: mine, error: invErr } = await supabase
    .from('date_poll_invitees')
    .select('poll_id')
    .eq('profile_id', viewerId)
    .limit(LIST_LIMIT)
  if (invErr) throw invErr
  const ids = (mine ?? []).map((r) => r.poll_id)
  if (ids.length === 0) return []

  const { data, error } = await supabase
    .from('date_polls')
    .select(POLL_COLUMNS)
    .in('id', ids)
    .eq('status', 'open')
    .order('created_at', { ascending: false })
  if (error) throw error

  return buildListItems(data ?? [], viewerId)
}

/** Detailseite. `null` = gibt es nicht oder nicht sichtbar (→ notFound). */
export async function getDatePoll(
  pollId: string,
  viewer: { id: string; isAdmin: boolean },
): Promise<DatePollDetail | null> {
  const supabase = await createClient()
  const { data: poll, error } = await supabase
    .from('date_polls')
    .select(POLL_COLUMNS)
    .eq('id', pollId)
    .maybeSingle()
  if (error) throw error
  if (!poll) return null

  const { days, invitees, votes, profiles } = await loadChildren([poll.id])
  const pInv = toInvitees(invitees, profiles)

  return {
    id: poll.id,
    title: poll.title,
    status: poll.status as DatePollStatus,
    deadline: poll.deadline,
    finalDate: poll.final_date,
    createdAt: poll.created_at,
    createdBy: poll.created_by,
    isTest: poll.is_test,
    creatorName: profiles.get(poll.created_by)?.name ?? 'Unbekannt',
    days: toDays(days).sort((a, b) => a.day.localeCompare(b.day)),
    invitees: pInv,
    votes: toVotes(votes),
    isInvited: pInv.some((i) => i.profileId === viewer.id),
    canManage: viewer.isAdmin || poll.created_by === viewer.id,
    isAdmin: viewer.isAdmin,
    today: berlinTodayISO(),
  }
}

/**
 * Auswahl für „Eingeladene“: aktive, sichtbare Mitglieder mit gleichem
 * Testkonto-Merkmal wie die Abstimmung (Testkonten laden nur Testkonten ein,
 * echte Mitglieder nur echte — die DB prüft dasselbe, TS040).
 */
export async function getInvitableMembers(pollIsTest: boolean) {
  const members = await getActiveMembers()
  return members.filter((m) => Boolean(m.isTest) === pollIsTest).map((m) => ({ id: m.id, display_name: m.name }))
}

/**
 * Vorbefüllung für „Tasting anlegen“ (Admin, PROJ-4-Formular): Datum = Termin,
 * Teilnehmer = aktive Eingeladene mit Ja/Wenn nötig an diesem Tag.
 * `null`, wenn die Abstimmung fehlt oder nicht abgeschlossen ist.
 */
export async function getDatePollPrefill(
  pollId: string,
): Promise<{ eventDate: string; participantIds: string[] } | null> {
  const supabase = await createClient()
  const { data: poll, error } = await supabase
    .from('date_polls')
    .select('id, status, final_date')
    .eq('id', pollId)
    .maybeSingle()
  if (error) throw error
  if (!poll || poll.status !== 'closed' || !poll.final_date) return null

  const { days, invitees, votes, profiles } = await loadChildren([poll.id])
  const finalDay = days.find((d) => d.day === poll.final_date)
  if (!finalDay) return { eventDate: poll.final_date, participantIds: [] }

  return {
    eventDate: poll.final_date,
    participantIds: prefillParticipantIds({
      finalDayId: finalDay.id,
      invitees: toInvitees(invitees, profiles),
      votes: toVotes(votes),
    }),
  }
}
