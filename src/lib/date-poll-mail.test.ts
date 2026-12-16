import { describe, expect, it } from 'vitest'

import { buildDatePollMail } from './date-poll-mail'

const base = { title: 'Islay-Abend', actorName: 'Max', pollUrl: 'https://whizzky.example/termine/abc' }

describe('buildDatePollMail', () => {
  it('Einladung: Betreff, Name, Anzahl Tage, Frist und Link', () => {
    const m = buildDatePollMail({ ...base, kind: 'invite', dayCount: 3, deadline: '2027-01-10' })
    expect(m.subject).toBe('Terminabstimmung: Islay-Abend')
    expect(m.text).toContain('Max sucht einen Termin: „Islay-Abend“')
    expect(m.text).toContain('stehen 3 Tage')
    expect(m.text).toContain('Sonntag, 10. Januar 2027')
    expect(m.text).toContain(base.pollUrl)
  })

  it('Einladung ohne Frist und mit einem Tag', () => {
    const m = buildDatePollMail({ ...base, kind: 'invite', dayCount: 1, deadline: null })
    expect(m.text).toContain('steht 1 Tag')
    expect(m.text).not.toContain('abstimmen bis')
  })

  it('Termin festgelegt: Datum im Betreff und Text', () => {
    const m = buildDatePollMail({ ...base, kind: 'finalized', finalDate: '2027-01-15' })
    expect(m.subject).toBe('Termin steht: Islay-Abend am Freitag, 15. Januar 2027')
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
