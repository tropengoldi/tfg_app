import { describe, expect, it } from 'vitest'

import { deviceLabelFromUserAgent, excerpt, messagePush, pollPush, testPush } from './push-content'

describe('excerpt', () => {
  it('lässt kurze Texte unverändert und glättet Zeilenumbrüche', () => {
    expect(excerpt('Hallo\n\nzusammen  ')).toBe('Hallo zusammen')
  })

  it('kürzt auf 100 Zeichen mit „…“', () => {
    const e = excerpt('x'.repeat(150))
    expect(e).toHaveLength(100)
    expect(e.endsWith('…')).toBe(true)
  })
})

describe('messagePush', () => {
  it('Titel mit Absender, Auszug, Leseseite, eigenes Kennzeichen', () => {
    const p = messagePush({ senderName: 'Jens', body: 'Wer bringt Eis mit?', messageId: 'm1' })
    expect(p).toEqual({
      title: 'Nachricht von Jens',
      body: 'Wer bringt Eis mit?',
      url: '/nachrichten/m1',
      tag: 'message-m1',
    })
  })
})

describe('pollPush', () => {
  const base = { pollId: 'p1', title: 'Winter-Tasting', actorName: 'Jens' }

  it('Einladung: „Tasting Anfrage“ mit Anzahl Tage', () => {
    const p = pollPush({ ...base, kind: 'invite', dayCount: 4 })
    expect(p.title).toBe('Tasting Anfrage')
    expect(p.body).toBe('Jens plant „Winter-Tasting“ – 4 Tage zur Wahl')
    expect(p.url).toBe('/termine/p1')
    expect(p.tag).toBe('poll-p1')
  })

  it('Einladung mit einem Tag', () => {
    expect(pollPush({ ...base, kind: 'invite', dayCount: 1 }).body).toContain('1 Tag zur Wahl')
  })

  it('Termin steht: Datum ohne Jahr', () => {
    const p = pollPush({ ...base, kind: 'finalized', finalDate: '2027-01-15' })
    expect(p.title).toBe('Termin steht: Winter-Tasting')
    expect(p.body).toBe('Freitag, 15. Januar')
  })

  it('Abgesagt', () => {
    const p = pollPush({ ...base, kind: 'cancelled' })
    expect(p.title).toBe('Abgesagt: Winter-Tasting')
    expect(p.body).toBe('Jens hat die Abstimmung abgebrochen')
  })

  it('gleiche Abstimmung = gleiches Kennzeichen (ersetzt die Einladung)', () => {
    expect(pollPush({ ...base, kind: 'cancelled' }).tag).toBe(pollPush({ ...base, kind: 'invite', dayCount: 2 }).tag)
  })
})

describe('testPush', () => {
  it('öffnet das Profil', () => {
    expect(testPush().url).toBe('/profil')
  })
})

describe('deviceLabelFromUserAgent', () => {
  it('erkennt Handys und Desktop-Browser', () => {
    expect(deviceLabelFromUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1')).toBe('iPhone')
    expect(deviceLabelFromUserAgent('Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36')).toBe('Android')
    expect(
      deviceLabelFromUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36'),
    ).toBe('Chrome auf Windows')
    expect(deviceLabelFromUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Version/17 Safari/605.1')).toBe(
      'Safari auf Mac',
    )
    expect(deviceLabelFromUserAgent(null)).toBeNull()
  })
})
