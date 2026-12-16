import { z } from 'zod'

import { berlinTodayISO, DATE_POLL_MAX_DAYS, DATE_POLL_TITLE_MAX } from '@/lib/date-polls'

/**
 * PROJ-32 · Terminabstimmung — gleiche Regeln im Formular und in den Server
 * Actions. Die Datenbank prüft alles noch einmal (TS030–TS043); „heute“ ist
 * hier wie dort das Datum in Europe/Berlin.
 */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ungültiges Datum.')
const notPast = (d: string) => d >= berlinTodayISO()

// Steuerzeichen raus: Der Titel landet im Betreff der Mails.
export const pollTitleSchema = z
  .string()
  .transform((v) => v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim())
  .pipe(
    z
      .string()
      .min(1, 'Bitte einen Titel eingeben.')
      .max(DATE_POLL_TITLE_MAX, `Höchstens ${DATE_POLL_TITLE_MAX} Zeichen.`),
  )

export const pollDeadlineSchema = isoDate
  .refine(notPast, 'Die Frist liegt in der Vergangenheit.')
  .nullable()

export const pollDaysSchema = z
  .array(isoDate.refine(notPast, 'Dieser Tag liegt in der Vergangenheit.'))
  .min(1, 'Bitte mindestens einen Tag wählen.')
  .max(DATE_POLL_MAX_DAYS, `Höchstens ${DATE_POLL_MAX_DAYS} Tage.`)
  .refine((days) => new Set(days).size === days.length, 'Jeder Tag nur einmal.')

export const createDatePollSchema = z.object({
  title: pollTitleSchema,
  deadline: pollDeadlineSchema,
  days: pollDaysSchema,
  inviteeIds: z
    .array(z.string().uuid())
    .min(1, 'Lade mindestens eine weitere Person ein.')
    .max(50, 'Höchstens 50 Personen.'),
})
export type CreateDatePollInput = z.input<typeof createDatePollSchema>

export const pollIdSchema = z.object({ pollId: z.string().uuid() })

export const saveDatePollVotesSchema = z.object({
  pollId: z.string().uuid(),
  votes: z
    .array(
      z.object({
        dayId: z.string().uuid(),
        answer: z.enum(['yes', 'maybe', 'no']).nullable(),
      }),
    )
    .max(DATE_POLL_MAX_DAYS)
    .refine((v) => new Set(v.map((x) => x.dayId)).size === v.length, 'Jeder Tag nur einmal.'),
})
export type SaveDatePollVotesInput = z.input<typeof saveDatePollVotesSchema>

// Beim Bearbeiten darf eine bereits abgelaufene Frist unverändert bleiben —
// das prüft die Datenbank (TS041 nur bei geänderter Frist).
export const updateDatePollSchema = z.object({
  pollId: z.string().uuid(),
  title: pollTitleSchema,
  deadline: isoDate.nullable(),
})
export type UpdateDatePollInput = z.input<typeof updateDatePollSchema>

export const addDatePollDaysSchema = z.object({
  pollId: z.string().uuid(),
  days: z
    .array(isoDate.refine(notPast, 'Dieser Tag liegt in der Vergangenheit.'))
    .min(1, 'Bitte mindestens einen Tag wählen.')
    .max(DATE_POLL_MAX_DAYS, `Höchstens ${DATE_POLL_MAX_DAYS} Tage.`),
})

export const removeDatePollDaySchema = z.object({
  pollId: z.string().uuid(),
  dayId: z.string().uuid(),
})

export const inviteDatePollMembersSchema = z.object({
  pollId: z.string().uuid(),
  profileIds: z.array(z.string().uuid()).min(1, 'Bitte mindestens eine Person wählen.').max(50),
})

export const uninviteDatePollMemberSchema = z.object({
  pollId: z.string().uuid(),
  profileId: z.string().uuid(),
})

export const finalizeDatePollSchema = z.object({
  pollId: z.string().uuid(),
  dayId: z.string().uuid(),
})
