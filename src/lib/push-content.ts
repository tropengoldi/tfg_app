import { format, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'

/**
 * PROJ-17 · Inhalte der Push-Benachrichtigungen (reine Funktionen, unit-getestet).
 * Der Service Worker (`public/sw.js`) zeigt `title` + `body`, öffnet beim Antippen
 * `url` und ersetzt ältere Benachrichtigungen mit gleichem `tag`.
 */

export interface PushPayload {
  title: string
  body: string
  /** App-interner Pfad, z. B. `/termine/<id>` */
  url: string
  /** gleiches Kennzeichen = ersetzt die ältere Benachrichtigung */
  tag: string
}

export const PUSH_BODY_MAX = 100

function oneLine(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Ein Zeilenumbruch-freier Auszug mit höchstens `max` Zeichen, gekürzt mit „…“. */
export function excerpt(text: string, max = PUSH_BODY_MAX): string {
  const flat = oneLine(text)
  if (flat.length <= max) return flat
  return `${flat.slice(0, max - 1).trimEnd()}…`
}

/** `yyyy-MM-dd` → „Freitag, 15. Januar“ */
function formatDay(iso: string): string {
  try {
    return format(parseISO(iso), 'EEEE, d. MMMM', { locale: de })
  } catch {
    return iso
  }
}

export function messagePush(input: { senderName: string; body: string; messageId: string }): PushPayload {
  return {
    title: `Nachricht von ${oneLine(input.senderName)}`,
    body: excerpt(input.body),
    url: `/nachrichten/${input.messageId}`,
    tag: `message-${input.messageId}`,
  }
}

export type PollPushInput =
  | { kind: 'invite'; pollId: string; title: string; actorName: string; dayCount: number }
  | { kind: 'finalized'; pollId: string; title: string; actorName: string; finalDate?: string }
  | { kind: 'cancelled'; pollId: string; title: string; actorName: string }

export function pollPush(input: PollPushInput): PushPayload {
  const title = oneLine(input.title)
  const actor = oneLine(input.actorName)
  const url = `/termine/${input.pollId}`
  const tag = `poll-${input.pollId}`

  switch (input.kind) {
    case 'invite': {
      const days = input.dayCount === 1 ? '1 Tag' : `${input.dayCount} Tage`
      return { title: 'Tasting Anfrage', body: excerpt(`${actor} plant „${title}“ – ${days} zur Wahl`), url, tag }
    }
    case 'finalized':
      return {
        title: excerpt(`Termin steht: ${title}`),
        body: input.finalDate ? formatDay(input.finalDate) : 'Der Termin ist festgelegt.',
        url,
        tag,
      }
    case 'cancelled':
      return {
        title: excerpt(`Abgesagt: ${title}`),
        body: excerpt(`${actor} hat die Abstimmung abgebrochen`),
        url,
        tag,
      }
  }
}

export function testPush(): PushPayload {
  return {
    title: 'Whizzky',
    body: 'Sláinte! Die Benachrichtigungen kommen an.',
    url: '/profil',
    tag: 'push-test',
  }
}

/** Grobe Gerätebezeichnung aus dem User-Agent, nur zur Fehlersuche (max. 60 Zeichen). */
export function deviceLabelFromUserAgent(ua: string | null | undefined): string | null {
  if (!ua) return null
  if (/iPhone/i.test(ua)) return 'iPhone'
  if (/iPad/i.test(ua)) return 'iPad'
  if (/Android/i.test(ua)) return 'Android'
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox\//.test(ua)
      ? 'Firefox'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser'
  const os = /Windows/i.test(ua) ? 'Windows' : /Mac OS X|Macintosh/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux' : null
  return os ? `${browser} auf ${os}` : browser
}
