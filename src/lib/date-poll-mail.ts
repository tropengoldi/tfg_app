import { formatPollDayLong } from '@/lib/date-polls'

/**
 * PROJ-32 · Mail-Texte der Terminabstimmung (reine Funktionen, unit-getestet).
 * Der Titel kommt bereits ohne Steuerzeichen aus dem Zod-Schema; `oneLine`
 * sichert den Betreff trotzdem noch einmal ab (keine Header-Injection).
 */

export type DatePollMailKind = 'invite' | 'finalized' | 'cancelled'

export interface DatePollMailInput {
  kind: DatePollMailKind
  title: string
  actorName: string
  pollUrl: string
  /** nur bei 'invite' */
  dayCount?: number
  /** nur bei 'invite', `yyyy-MM-dd` */
  deadline?: string | null
  /** nur bei 'finalized', `yyyy-MM-dd` */
  finalDate?: string
}

function oneLine(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
}

export function buildDatePollMail(input: DatePollMailInput): { subject: string; text: string } {
  const title = oneLine(input.title)
  const actor = oneLine(input.actorName)

  switch (input.kind) {
    case 'invite': {
      const days = input.dayCount ?? 0
      const lines = [
        `Hallo,`,
        ``,
        `${actor} sucht einen Termin: „${title}“.`,
        `Zur Auswahl ${days === 1 ? 'steht 1 Tag' : `stehen ${days} Tage`} – sag einfach pro Tag Ja, Wenn nötig oder Nein.`,
      ]
      if (input.deadline) lines.push(`Bitte abstimmen bis ${formatPollDayLong(input.deadline)}.`)
      lines.push(``, `Zur Abstimmung: ${input.pollUrl}`, ``, `Sláinte!`, `Whizzky`)
      return { subject: `Terminabstimmung: ${title}`, text: lines.join('\n') }
    }
    case 'finalized': {
      const date = input.finalDate ? formatPollDayLong(input.finalDate) : ''
      return {
        subject: `Termin steht: ${title} am ${date}`,
        text: [
          `Hallo,`,
          ``,
          `${actor} hat den Termin für „${title}“ festgelegt:`,
          ``,
          `    ${date}`,
          ``,
          `Alle Antworten: ${input.pollUrl}`,
          ``,
          `Sláinte!`,
          `Whizzky`,
        ].join('\n'),
      }
    }
    case 'cancelled':
      return {
        subject: `Abgesagt: ${title}`,
        text: [
          `Hallo,`,
          ``,
          `${actor} hat die Terminabstimmung „${title}“ abgebrochen – dieser Termin findet nicht statt.`,
          ``,
          `${input.pollUrl}`,
          ``,
          `Whizzky`,
        ].join('\n'),
      }
  }
}
