'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { appUrl } from '@/lib/app-url'
import { getSessionContext } from '@/lib/auth'
import { buildDatePollMail, type DatePollMailInput } from '@/lib/date-poll-mail'
import { berlinTodayISO } from '@/lib/date-polls'
import { sendDatePollEmails } from '@/lib/email/send-date-poll'
import { messageForDbError } from '@/lib/errors'
import { pollPush } from '@/lib/push-content'
import { sendPushToProfiles } from '@/lib/push/send'
import {
  addDatePollDaysSchema,
  createDatePollSchema,
  finalizeDatePollSchema,
  inviteDatePollMembersSchema,
  pollIdSchema,
  removeDatePollDaySchema,
  saveDatePollVotesSchema,
  uninviteDatePollMemberSchema,
  updateDatePollSchema,
} from '@/lib/schemas/date-polls'
import { createClient } from '@/lib/supabase/server'

/**
 * PROJ-32 · Terminabstimmung — Server Actions.
 *
 * Alle Schreibwege laufen über die SECURITY-DEFINER-RPCs der Migration
 * `20261216120000_date_polls.sql`; die prüfen Rechte und Zustand. Actions,
 * nach denen Mails gehen, bekommen die Empfänger von der RPC zurück, speichern
 * ZUERST und verschicken DANACH. Ein Mailfehler macht die Aktion nicht
 * rückgängig; die Namen der nicht erreichten Personen gehen an die Oberfläche.
 */

export type ActionResult = { error: string } | { ok: true }
export type MailActionResult = { error: string } | { ok: true; failedRecipients: string[] }
export type CreateDatePollResult = { error: string } | { ok: true; pollId: string; failedRecipients: string[] }

type Recipient = { recipient_id: string; recipient_email: string; recipient_name: string }

const RELOGIN = 'Bitte melde dich neu an.'

/**
 * Die generierten Typen kennen keine nullbaren RPC-Argumente. Weglassen (undefined)
 * geht nicht: Ohne Standardwert findet PostgREST die Funktion dann nicht. Also
 * ausdrücklich null schicken (= keine Frist).
 */
function nullableArg(value: string | null): string {
  return value as string
}

function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? 'Ungültige Eingabe.'
}

function pollUrl(pollId: string): string {
  return appUrl(`/termine/${pollId}`, 'http://localhost:3000').toString()
}

function revalidatePoll(pollId?: string) {
  revalidatePath('/')
  revalidatePath('/termine')
  if (pollId) revalidatePath(`/termine/${pollId}`)
}

/** Verschickt eine Mail an alle Empfänger; liefert die Namen der nicht erreichten. */
async function mailRecipients(
  recipients: Recipient[],
  mail: Omit<DatePollMailInput, 'pollUrl' | 'recipientName'> & { pollId: string },
): Promise<string[]> {
  const list = recipients
    .filter((r) => r.recipient_email)
    .map((r) => ({ email: r.recipient_email, name: r.recipient_name }))
  if (list.length === 0) return []

  const { pollId, ...rest } = mail
  const url = pollUrl(pollId)

  // PROJ-17: Push zusätzlich zur Mail an dieselben Empfänger, nach der Antwort.
  const payload = pollPush(
    rest.kind === 'invite'
      ? { kind: 'invite', pollId, title: rest.title, actorName: rest.actorName, dayCount: rest.days?.length ?? 0 }
      : rest.kind === 'finalized'
        ? { kind: 'finalized', pollId, title: rest.title, actorName: rest.actorName, finalDate: rest.finalDate }
        : { kind: 'cancelled', pollId, title: rest.title, actorName: rest.actorName },
  )
  const pushIds = recipients.filter((r) => r.recipient_id).map((r) => r.recipient_id)
  after(() => sendPushToProfiles(pushIds, payload))
  try {
    const { failed } = await sendDatePollEmails(list, (r) =>
      buildDatePollMail({ ...rest, recipientName: r.name, pollUrl: url }),
    )
    return failed.map((f) => f.name)
  } catch (err) {
    console.error('[date-polls] Mailversand nicht möglich:', err instanceof Error ? err.message : err)
    return list.map((r) => r.name)
  }
}

// ---------------------------------------------------------------------------
// Starten
// ---------------------------------------------------------------------------
export async function createDatePollAction(input: unknown): Promise<CreateDatePollResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }

  const parsed = createDatePollSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const { title, deadline, days, inviteeIds } = parsed.data

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('create_date_poll', {
    p_title: title,
    p_deadline: nullableArg(deadline),
    p_days: days,
    p_invitee_ids: inviteeIds,
  })
  if (error) return { error: messageForDbError(error) }
  const pollId = data?.[0]?.poll_id
  if (!pollId) return { error: 'Die Abstimmung konnte nicht angelegt werden.' }

  const failedRecipients = await mailRecipients(data, {
    kind: 'invite',
    pollId,
    title,
    actorName: session.profile.display_name,
    days,
    deadline,
  })

  revalidatePoll(pollId)
  return { ok: true, pollId, failedRecipients }
}

// ---------------------------------------------------------------------------
// Abstimmen
// ---------------------------------------------------------------------------
export async function saveDatePollVotesAction(input: unknown): Promise<ActionResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }

  const parsed = saveDatePollVotesSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const { pollId, votes } = parsed.data

  const supabase = await createClient()
  const { error } = await supabase.rpc('save_date_poll_votes', {
    p_poll: pollId,
    p_day_ids: votes.map((v) => v.dayId),
    // null = Antwort zurücknehmen; die RPC erwartet ein text[] mit null-Einträgen
    p_answers: votes.map((v) => v.answer) as string[],
  })
  if (error) return { error: messageForDbError(error) }

  revalidatePoll(pollId)
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Bearbeiten (startende Person oder Admin)
// ---------------------------------------------------------------------------
export async function updateDatePollAction(input: unknown): Promise<ActionResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }

  const parsed = updateDatePollSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const { pollId, title, deadline } = parsed.data

  const supabase = await createClient()
  const { error } = await supabase.rpc('update_date_poll', {
    p_poll: pollId,
    p_title: title,
    p_deadline: nullableArg(deadline),
  })
  if (error) return { error: messageForDbError(error) }

  revalidatePoll(pollId)
  return { ok: true }
}

export async function addDatePollDaysAction(input: unknown): Promise<ActionResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }

  const parsed = addDatePollDaysSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const { pollId, days } = parsed.data

  const supabase = await createClient()
  const { error } = await supabase.rpc('add_date_poll_days', { p_poll: pollId, p_days: days })
  if (error) return { error: messageForDbError(error) }

  revalidatePoll(pollId)
  return { ok: true }
}

export async function removeDatePollDayAction(input: unknown): Promise<ActionResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }

  const parsed = removeDatePollDaySchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const { pollId, dayId } = parsed.data

  const supabase = await createClient()
  const { error } = await supabase.rpc('remove_date_poll_day', { p_poll: pollId, p_day_id: dayId })
  if (error) return { error: messageForDbError(error) }

  revalidatePoll(pollId)
  return { ok: true }
}

export async function inviteDatePollMembersAction(input: unknown): Promise<MailActionResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }

  const parsed = inviteDatePollMembersSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const { pollId, profileIds } = parsed.data

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('invite_date_poll_members', {
    p_poll: pollId,
    p_profile_ids: profileIds,
  })
  if (error) return { error: messageForDbError(error) }

  let failedRecipients: string[] = []
  if (data && data.length > 0) {
    // Mail-Inhalt vor dem Versand lesen (danach bräuchte es einen frischen Client).
    const [{ data: poll }, { data: dayRows }] = await Promise.all([
      supabase.from('date_polls').select('title, deadline').eq('id', pollId).maybeSingle(),
      supabase.from('date_poll_days').select('day').eq('poll_id', pollId).gte('day', berlinTodayISO()),
    ])
    failedRecipients = await mailRecipients(data, {
      kind: 'invite',
      pollId,
      title: poll?.title ?? 'Terminabstimmung',
      actorName: session.profile.display_name,
      days: (dayRows ?? []).map((d) => d.day),
      deadline: poll?.deadline ?? null,
    })
  }

  revalidatePoll(pollId)
  return { ok: true, failedRecipients }
}

export async function uninviteDatePollMemberAction(input: unknown): Promise<ActionResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }

  const parsed = uninviteDatePollMemberSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const { pollId, profileId } = parsed.data

  const supabase = await createClient()
  const { error } = await supabase.rpc('uninvite_date_poll_member', {
    p_poll: pollId,
    p_profile_id: profileId,
  })
  if (error) return { error: messageForDbError(error) }

  revalidatePoll(pollId)
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Festlegen, Abbrechen, Löschen
// ---------------------------------------------------------------------------
export async function finalizeDatePollAction(input: unknown): Promise<MailActionResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }

  const parsed = finalizeDatePollSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const { pollId, dayId } = parsed.data

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('finalize_date_poll', { p_poll: pollId, p_day_id: dayId })
  if (error) return { error: messageForDbError(error) }

  const { data: poll } = await supabase
    .from('date_polls')
    .select('title, final_date')
    .eq('id', pollId)
    .maybeSingle()

  const failedRecipients = await mailRecipients(data ?? [], {
    kind: 'finalized',
    pollId,
    title: poll?.title ?? 'Terminabstimmung',
    actorName: session.profile.display_name,
    finalDate: poll?.final_date ?? undefined,
  })

  revalidatePoll(pollId)
  return { ok: true, failedRecipients }
}

export async function cancelDatePollAction(input: unknown): Promise<MailActionResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }

  const parsed = pollIdSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const { pollId } = parsed.data

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('cancel_date_poll', { p_poll: pollId })
  if (error) return { error: messageForDbError(error) }

  const { data: poll } = await supabase.from('date_polls').select('title').eq('id', pollId).maybeSingle()

  const failedRecipients = await mailRecipients(data ?? [], {
    kind: 'cancelled',
    pollId,
    title: poll?.title ?? 'Terminabstimmung',
    actorName: session.profile.display_name,
  })

  revalidatePoll(pollId)
  return { ok: true, failedRecipients }
}

export async function deleteDatePollAction(input: unknown): Promise<ActionResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }

  const parsed = pollIdSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const { pollId } = parsed.data

  const supabase = await createClient()
  const { error } = await supabase.rpc('delete_date_poll', { p_poll: pollId })
  if (error) return { error: messageForDbError(error) }

  revalidatePoll()
  return { ok: true }
}
