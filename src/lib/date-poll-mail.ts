import { format, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'

import { formatPollDayLong } from '@/lib/date-polls'

/**
 * PROJ-32 · Mail-Texte der Terminabstimmung (reine Funktionen, unit-getestet).
 * Jede Mail wird pro Empfänger erzeugt (persönliche Anrede). Der Titel kommt
 * bereits ohne Steuerzeichen aus dem Zod-Schema; `oneLine` sichert den Betreff
 * trotzdem noch einmal ab (keine Header-Injection).
 */

export type DatePollMailKind = 'invite' | 'finalized' | 'cancelled'

export interface DatePollMailInput {
  kind: DatePollMailKind
  title: string
  actorName: string
  recipientName: string
  pollUrl: string
  /** nur bei 'invite': die zur Wahl stehenden Tage, `yyyy-MM-dd` */
  days?: string[]
  /** nur bei 'invite', `yyyy-MM-dd` */
  deadline?: string | null
  /** nur bei 'finalized', `yyyy-MM-dd` */
  finalDate?: string
}

function oneLine(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
}

/** „Max Mustermann“ → „Max“; leerer Name → kein Name in der Anrede. */
export function firstName(name: string): string {
  return oneLine(name).split(' ')[0] ?? ''
}

/** `yyyy-MM-dd` → „Freitag, 15. Januar“ (Liste in der Einladung, ohne Jahr). */
function formatListDay(iso: string): string {
  try {
    return format(parseISO(iso), 'EEEE, d. MMMM', { locale: de })
  } catch {
    return iso
  }
}

export function buildDatePollMail(input: DatePollMailInput): { subject: string; text: string } {
  const title = oneLine(input.title)
  const actor = oneLine(input.actorName)
  const name = firstName(input.recipientName)
  const hello = name ? `Hallo ${name},` : 'Hallo,'

  switch (input.kind) {
    case 'invite': {
      const days = [...(input.days ?? [])].sort()
      const lines = [
        hello,
        ``,
        `${actor} plant „${title}“ und sucht einen Tag, an dem möglichst viele von uns Zeit haben – und die Leber ausgeruht ist.`,
        ``,
        days.length === 1 ? `Zur Wahl steht:` : `Zur Wahl stehen:`,
        ``,
        ...days.map((d) => `  • ${formatListDay(d)}`),
        ``,
        `Pro Tag einmal Ja, Wenn nötig oder Nein antippen. Das geht schneller, als ein Dram zum Atmen braucht.`,
      ]
      if (input.deadline) {
        lines.push(`Bitte bis ${formatPollDayLong(input.deadline)} – danach wird ohne deine Stimme ausgeschenkt.`)
      }
      lines.push(``, `Jetzt abstimmen:`, input.pollUrl, ``, `Sláinte!`, `Dein Whizzky`)
      return { subject: `Wann passt's dir? ${title}`, text: lines.join('\n') }
    }
    case 'finalized': {
      const date = input.finalDate ? formatPollDayLong(input.finalDate) : ''
      return {
        subject: `Termin steht: ${title} am ${date}`,
        text: [
          hello,
          ``,
          `die Würfel – pardon, die Stimmen – sind gefallen. ${actor} hat den Termin für „${title}“ festgelegt:`,
          ``,
          `  ${date}`,
          ``,
          `Kalender blocken, Gläser polieren.`,
          ``,
          `Alle Antworten: ${input.pollUrl}`,
          ``,
          `Sláinte!`,
          `Dein Whizzky`,
        ].join('\n'),
      }
    }
    case 'cancelled':
      return {
        subject: `Abgesagt: ${title}`,
        text: [
          hello,
          ``,
          `${actor} hat die Terminabstimmung „${title}“ abgebrochen – dieser Termin findet nicht statt. Die Flaschen bleiben vorerst zu.`,
          ``,
          input.pollUrl,
          ``,
          `Dein Whizzky`,
        ].join('\n'),
      }
  }
}
