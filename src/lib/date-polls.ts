import { format, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'

/**
 * PROJ-32 · Terminabstimmung — reine Logik (ohne Datenbank):
 * Summen pro Tag, bester Tag, Fortschritt, „Neu – noch offen“, vergangene
 * Tage und die Vorbefüllung für „Tasting anlegen“.
 *
 * „Heute“ ist immer das Datum in Europe/Berlin, genau wie in der Datenbank
 * (`date_poll_today()`), damit Oberfläche und Prüfungen um Mitternacht nicht
 * auseinanderlaufen.
 */

export const DATE_POLL_MAX_DAYS = 15
export const DATE_POLL_TITLE_MAX = 80

export type DatePollAnswer = 'yes' | 'maybe' | 'no'
export type DatePollStatus = 'open' | 'closed' | 'cancelled'

export const ANSWER_LABELS: Record<DatePollAnswer, string> = {
  yes: 'Ja',
  maybe: 'Wenn nötig',
  no: 'Nein',
}

export interface PollDay {
  id: string
  /** `yyyy-MM-dd` */
  day: string
  /** ISO-Zeitstempel */
  createdAt: string
}

export interface PollInvitee {
  profileId: string
  name: string
  isActive: boolean
  /** ISO-Zeitstempel */
  invitedAt: string
}

export interface PollVote {
  dayId: string
  profileId: string
  answer: DatePollAnswer
  /** ISO-Zeitstempel */
  updatedAt: string
}

export interface DayVoter {
  profileId: string
  name: string
  isActive: boolean
  answer: DatePollAnswer | null
}

export interface DaySummary {
  id: string
  day: string
  yes: number
  maybe: number
  no: number
  isPast: boolean
  isBest: boolean
  /** Tag kam nach der letzten eigenen Antwort dazu und ist noch unbeantwortet (nur für Eingeladene). */
  isNewForMe: boolean
  myAnswer: DatePollAnswer | null
  voters: DayVoter[]
}

/** Heutiges Datum in Europe/Berlin als `yyyy-MM-dd`. */
export function berlinTodayISO(now: Date = new Date()): string {
  // sv-SE formatiert als yyyy-MM-dd
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** `yyyy-MM-dd` → „Fr 16.01.“ (kurz, für Tageskarten und Listen). */
export function formatPollDay(iso: string): string {
  try {
    return format(parseISO(iso), 'EEEEEE dd.MM.', { locale: de })
  } catch {
    return iso
  }
}

/** `yyyy-MM-dd` → „Freitag, 16. Januar 2027“ (für Mails und den festgelegten Termin). */
export function formatPollDayLong(iso: string): string {
  try {
    return format(parseISO(iso), 'EEEE, d. MMMM yyyy', { locale: de })
  } catch {
    return iso
  }
}

/**
 * Beste Tage: unter den nicht vergangenen Tagen mit mindestens einer
 * Ja/Wenn-nötig-Stimme die mit den meisten „Ja“, bei Gleichstand die mit den
 * meisten „Ja + Wenn nötig“. Vollständiger Gleichstand → alle gleichauf.
 */
export function bestDayIds(
  days: { id: string; yes: number; maybe: number; isPast: boolean }[],
): string[] {
  const candidates = days.filter((d) => !d.isPast && d.yes + d.maybe > 0)
  if (candidates.length === 0) return []
  const maxYes = Math.max(...candidates.map((d) => d.yes))
  const topYes = candidates.filter((d) => d.yes === maxYes)
  const maxTotal = Math.max(...topYes.map((d) => d.yes + d.maybe))
  return topYes.filter((d) => d.yes + d.maybe === maxTotal).map((d) => d.id)
}

/**
 * Summen und Kennzeichen pro Tag, chronologisch sortiert.
 * `viewerId` = aktuelle Person; nur wenn sie eingeladen ist, gibt es
 * `myAnswer` und `isNewForMe`.
 */
export function summarizeDays(input: {
  days: PollDay[]
  invitees: PollInvitee[]
  votes: PollVote[]
  viewerId: string
  today: string
}): DaySummary[] {
  const { days, invitees, votes, viewerId, today } = input
  const viewerInvited = invitees.some((i) => i.profileId === viewerId)

  const byDay = new Map<string, Map<string, DatePollAnswer>>()
  for (const v of votes) {
    const m = byDay.get(v.dayId) ?? new Map<string, DatePollAnswer>()
    m.set(v.profileId, v.answer)
    byDay.set(v.dayId, m)
  }

  const myVotes = votes.filter((v) => v.profileId === viewerId)
  const myLastVoteAt = myVotes.length
    ? myVotes.reduce((max, v) => (v.updatedAt > max ? v.updatedAt : max), myVotes[0].updatedAt)
    : null

  const sortedInvitees = [...invitees].sort((a, b) => a.name.localeCompare(b.name, 'de'))
  const sortedDays = [...days].sort((a, b) => a.day.localeCompare(b.day))

  const summaries: DaySummary[] = sortedDays.map((d) => {
    const answers = byDay.get(d.id) ?? new Map<string, DatePollAnswer>()
    let yes = 0
    let maybe = 0
    let no = 0
    for (const a of answers.values()) {
      if (a === 'yes') yes++
      else if (a === 'maybe') maybe++
      else no++
    }
    const isPast = d.day < today
    const myAnswer = viewerInvited ? (answers.get(viewerId) ?? null) : null
    const isNewForMe =
      viewerInvited && !isPast && myAnswer === null && myLastVoteAt !== null && d.createdAt > myLastVoteAt

    return {
      id: d.id,
      day: d.day,
      yes,
      maybe,
      no,
      isPast,
      isBest: false,
      isNewForMe,
      myAnswer,
      voters: sortedInvitees.map((i) => ({
        profileId: i.profileId,
        name: i.name,
        isActive: i.isActive,
        answer: answers.get(i.profileId) ?? null,
      })),
    }
  })

  const best = new Set(bestDayIds(summaries))
  return summaries.map((s) => ({ ...s, isBest: best.has(s.id) }))
}

/**
 * Fortschritt „X von Y haben abgestimmt“: Y = aktive Eingeladene,
 * X = davon alle mit mindestens einer Antwort.
 */
export function pollProgress(invitees: PollInvitee[], votes: PollVote[]): { voted: number; total: number } {
  const active = invitees.filter((i) => i.isActive)
  const votedIds = new Set(votes.map((v) => v.profileId))
  return {
    voted: active.filter((i) => votedIds.has(i.profileId)).length,
    total: active.length,
  }
}

/**
 * „Noch nicht abgestimmt“ für die Startseite: Die Person ist eingeladen und
 * hat mindestens einen nicht vergangenen Tag noch nicht beantwortet.
 */
export function needsMyVote(input: {
  days: PollDay[]
  votes: PollVote[]
  viewerId: string
  today: string
}): boolean {
  const answered = new Set(input.votes.filter((v) => v.profileId === input.viewerId).map((v) => v.dayId))
  return input.days.some((d) => d.day >= input.today && !answered.has(d.id))
}

/** True, wenn alle Tage in der Vergangenheit liegen (Hinweis an startende Person/Admin). */
export function allDaysPast(days: PollDay[], today: string): boolean {
  return days.length > 0 && days.every((d) => d.day < today)
}

/**
 * Vorbefüllung für „Tasting anlegen“: aktive Eingeladene, die am
 * festgelegten Tag „Ja“ oder „Wenn nötig“ geantwortet haben.
 */
export function prefillParticipantIds(input: {
  finalDayId: string
  invitees: PollInvitee[]
  votes: PollVote[]
}): string[] {
  const active = new Set(input.invitees.filter((i) => i.isActive).map((i) => i.profileId))
  return input.votes
    .filter((v) => v.dayId === input.finalDayId && v.answer !== 'no' && active.has(v.profileId))
    .map((v) => v.profileId)
}

/** Hinweis, wenn die Mail nicht alle erreicht hat (Namen der nicht erreichten). */
export function failedMailText(names: string[]): string {
  if (names.length === 0) return ''
  const list = names.length <= 3 ? names.join(', ') : `${names.slice(0, 3).join(', ')} und ${names.length - 3} weitere`
  return `Gespeichert – aber die Mail hat ${list} nicht erreicht. Sag am besten kurz selbst Bescheid.`
}
