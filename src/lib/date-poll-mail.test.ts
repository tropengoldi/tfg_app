import { describe, expect, it } from 'vitest'

import { buildDatePollMail, firstName } from './date-poll-mail'

const base = {
  title: 'Islay-Abend',
  actorName: 'Max',
  recipientName: 'Anna Beispiel',
  pollUrl: 'https://whizzky.example/termine/abc',
}

describe('buildDatePollMail', () => {
  it('Einladung: Betreff, Anrede, Tage sortiert, Frist und Link', () => {
    const m = buildDatePollMail({
      ...base,
      kind: 'invite',
      days: ['2027-01-16', '2027-01-15'],
      deadline: '2027-01-10',
    })
    expect(m.subject).toBe("Wann passt's dir? Islay-Abend")
    expect(m.text).toMatch(/^Hallo Anna,/)
    expect(m.text).toContain('Max plant „Islay-Abend“')
    expect(m.text).toContain('Zur Wahl stehen:')
    expect(m.text.indexOf('Freitag, 15. Januar')).toBeLessThan(m.text.indexOf('Samstag, 16. Januar'))
    expect(m.text).toContain('Bitte bis Sonntag, 10. Januar 2027')
    expect(m.text).toContain(base.pollUrl)
  })

  it('Einladung ohne Frist und mit einem Tag', () => {
    const m = buildDatePollMail({ ...base, kind: 'invite', days: ['2027-01-15'], deadline: null })
    expect(m.text).toContain('Zur Wahl steht:')
    expect(m.text).not.toContain('Bitte bis')
  })

  it('Ohne Namen: neutrale Anrede', () => {
    const m = buildDatePollMail({ ...base, recipientName: '', kind: 'cancelled' })
    expect(m.text).toMatch(/^Hallo,/)
  })

  it('Termin festgelegt: Datum im Betreff und Text', () => {
    const m = buildDatePollMail({ ...base, kind: 'finalized', finalDate: '2027-01-15' })
    expect(m.subject).toBe('Termin steht: Islay-Abend am Freitag, 15. Januar 2027')
    expect(m.text).toMatch(/^Hallo Anna,/)
    expect(m.text).toContain('Freitag, 15. Januar 2027')
    expect(m.text).toContain(base.pollUrl)
  })

  it('Abbruch', () => {
    const m = buildDatePollMail({ ...base, kind: 'cancelled' })
    expect(m.subject).toBe('Abgesagt: Islay-Abend')
    expect(m.text).toContain('abgebrochen')
  })

  it('Betreff enthält nie Zeilenumbrüche (keine Header-Injection)', () => {
    const m = buildDatePollMail({ ...base, kind: 'cancelled', title: 'X\r\nBcc: evil@example.com' })
    expect(m.subject).not.toMatch(/[\r\n]/)
  })
})

describe('firstName', () => {
  it('nimmt das erste Wort', () => {
    expect(firstName('Anna Beispiel')).toBe('Anna')
    expect(firstName('  Max ')).toBe('Max')
    expect(firstName('')).toBe('')
  })
})
