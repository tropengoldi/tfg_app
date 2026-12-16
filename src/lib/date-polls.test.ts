import { describe, expect, it } from 'vitest'

import {
  allDaysPast,
  berlinTodayISO,
  bestDayIds,
  failedMailText,
  formatPollDay,
  needsMyVote,
  pollProgress,
  prefillParticipantIds,
  summarizeDays,
  type PollDay,
  type PollInvitee,
  type PollVote,
} from './date-polls'

const T0 = '2027-01-01T10:00:00.000Z'
const T1 = '2027-01-02T10:00:00.000Z'
const T2 = '2027-01-03T10:00:00.000Z'

const days: PollDay[] = [
  { id: 'd2', day: '2027-01-16', createdAt: T0 },
  { id: 'd1', day: '2027-01-15', createdAt: T0 },
  { id: 'd3', day: '2027-01-17', createdAt: T0 },
]

const invitees: PollInvitee[] = [
  { profileId: 'me', name: 'Max', isActive: true, invitedAt: T0 },
  { profileId: 'a', name: 'Anna', isActive: true, invitedAt: T0 },
  { profileId: 'b', name: 'Bert', isActive: false, invitedAt: T0 },
]

const vote = (dayId: string, profileId: string, answer: PollVote['answer'], updatedAt = T1): PollVote => ({
  dayId,
  profileId,
  answer,
  updatedAt,
})

describe('berlinTodayISO', () => {
  it('nutzt deutsche Zeit, nicht UTC', () => {
    // 23:30 UTC am 31.12. = 00:30 in Berlin am 1.1. (Winterzeit)
    expect(berlinTodayISO(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01')
    // 21:30 UTC im Sommer = 23:30 Berlin, gleicher Tag
    expect(berlinTodayISO(new Date('2027-07-10T21:30:00Z'))).toBe('2027-07-10')
  })
})

describe('formatPollDay', () => {
  it('formatiert kurz mit Wochentag', () => {
    expect(formatPollDay('2027-01-15')).toBe('Fr 15.01.')
  })
})

describe('bestDayIds', () => {
  it('meiste Ja gewinnen', () => {
    expect(
      bestDayIds([
        { id: 'x', yes: 3, maybe: 0, isPast: false },
        { id: 'y', yes: 2, maybe: 4, isPast: false },
      ]),
    ).toEqual(['x'])
  })

  it('bei gleich vielen Ja entscheidet Ja + Wenn nötig', () => {
    expect(
      bestDayIds([
        { id: 'x', yes: 2, maybe: 1, isPast: false },
        { id: 'y', yes: 2, maybe: 3, isPast: false },
      ]),
    ).toEqual(['y'])
  })

  it('vollständiger Gleichstand → alle gleichauf', () => {
    expect(
      bestDayIds([
        { id: 'x', yes: 2, maybe: 1, isPast: false },
        { id: 'y', yes: 2, maybe: 1, isPast: false },
        { id: 'z', yes: 1, maybe: 5, isPast: false },
      ]),
    ).toEqual(['x', 'y'])
  })

  it('vergangene Tage und Tage ohne Zusage zählen nicht', () => {
    expect(
      bestDayIds([
        { id: 'past', yes: 9, maybe: 0, isPast: true },
        { id: 'empty', yes: 0, maybe: 0, isPast: false },
      ]),
    ).toEqual([])
  })

  it('nur „Wenn nötig“ reicht für einen besten Tag', () => {
    expect(
      bestDayIds([
        { id: 'x', yes: 0, maybe: 2, isPast: false },
        { id: 'y', yes: 0, maybe: 1, isPast: false },
      ]),
    ).toEqual(['x'])
  })
})

describe('summarizeDays', () => {
  it('sortiert chronologisch, zählt und markiert den besten Tag', () => {
    const s = summarizeDays({
      days,
      invitees,
      votes: [vote('d1', 'me', 'yes'), vote('d1', 'a', 'maybe'), vote('d2', 'a', 'yes'), vote('d2', 'b', 'yes')],
      viewerId: 'me',
      today: '2027-01-10',
    })
    expect(s.map((d) => d.id)).toEqual(['d1', 'd2', 'd3'])
    expect(s[0]).toMatchObject({ yes: 1, maybe: 1, no: 0, myAnswer: 'yes', isBest: false })
    expect(s[1]).toMatchObject({ yes: 2, maybe: 0, isBest: true, myAnswer: null })
  })

  it('listet alle Eingeladenen alphabetisch, ohne Antwort = null, mit Inaktiv-Kennzeichen', () => {
    const [first] = summarizeDays({ days, invitees, votes: [], viewerId: 'me', today: '2027-01-10' })
    expect(first.voters.map((v) => v.name)).toEqual(['Anna', 'Bert', 'Max'])
    expect(first.voters.every((v) => v.answer === null)).toBe(true)
    expect(first.voters.find((v) => v.name === 'Bert')?.isActive).toBe(false)
  })

  it('kennzeichnet vergangene Tage', () => {
    const s = summarizeDays({ days, invitees, votes: [], viewerId: 'me', today: '2027-01-16' })
    expect(s.map((d) => d.isPast)).toEqual([true, false, false])
  })

  it('„Neu – noch offen“: Tag nach der letzten eigenen Antwort hinzugekommen und unbeantwortet', () => {
    const withNew: PollDay[] = [...days, { id: 'd4', day: '2027-01-18', createdAt: T2 }]
    const s = summarizeDays({
      days: withNew,
      invitees,
      votes: [vote('d1', 'me', 'yes', T1)],
      viewerId: 'me',
      today: '2027-01-10',
    })
    expect(s.find((d) => d.id === 'd4')?.isNewForMe).toBe(true)
    // alte, unbeantwortete Tage sind nicht „neu“
    expect(s.find((d) => d.id === 'd2')?.isNewForMe).toBe(false)
  })

  it('ohne eigene Antwort ist nichts „neu“ (alles ist offen)', () => {
    const s = summarizeDays({ days, invitees, votes: [], viewerId: 'me', today: '2027-01-10' })
    expect(s.some((d) => d.isNewForMe)).toBe(false)
  })

  it('nicht eingeladene Person (Admin) hat keine eigene Antwort und nichts „neu“', () => {
    const s = summarizeDays({
      days,
      invitees,
      votes: [vote('d1', 'me', 'yes')],
      viewerId: 'admin',
      today: '2027-01-10',
    })
    expect(s.every((d) => d.myAnswer === null && !d.isNewForMe)).toBe(true)
  })
})

describe('pollProgress', () => {
  it('zählt nur aktive Eingeladene, abgestimmt = mindestens eine Antwort', () => {
    expect(pollProgress(invitees, [vote('d1', 'me', 'no'), vote('d2', 'me', 'yes'), vote('d1', 'b', 'yes')])).toEqual({
      voted: 1,
      total: 2,
    })
  })
})

describe('needsMyVote', () => {
  it('true, solange ein zukünftiger Tag unbeantwortet ist', () => {
    expect(needsMyVote({ days, votes: [vote('d1', 'me', 'yes')], viewerId: 'me', today: '2027-01-10' })).toBe(true)
  })

  it('false, wenn alle zukünftigen Tage beantwortet sind (vergangene egal)', () => {
    expect(
      needsMyVote({
        days,
        votes: [vote('d2', 'me', 'yes'), vote('d3', 'me', 'no')],
        viewerId: 'me',
        today: '2027-01-16',
      }),
    ).toBe(false)
  })
})

describe('allDaysPast', () => {
  it('true nur, wenn jeder Tag vorbei ist', () => {
    expect(allDaysPast(days, '2027-01-18')).toBe(true)
    expect(allDaysPast(days, '2027-01-17')).toBe(false)
    expect(allDaysPast([], '2027-01-17')).toBe(false)
  })
})

describe('prefillParticipantIds', () => {
  it('aktive Eingeladene mit Ja oder Wenn nötig am festgelegten Tag', () => {
    const ids = prefillParticipantIds({
      finalDayId: 'd1',
      invitees,
      votes: [vote('d1', 'me', 'yes'), vote('d1', 'a', 'maybe'), vote('d1', 'b', 'yes'), vote('d2', 'a', 'no')],
    })
    expect(ids.sort()).toEqual(['a', 'me'])
  })

  it('Nein und andere Tage zählen nicht', () => {
    expect(
      prefillParticipantIds({ finalDayId: 'd2', invitees, votes: [vote('d2', 'me', 'no'), vote('d1', 'a', 'yes')] }),
    ).toEqual([])
  })
})

describe('failedMailText', () => {
  it('nennt bis zu drei Namen, sonst „und N weitere“', () => {
    expect(failedMailText([])).toBe('')
    expect(failedMailText(['Anna'])).toContain('Anna nicht erreicht')
    expect(failedMailText(['A', 'B', 'C', 'D', 'E'])).toContain('A, B, C und 2 weitere')
  })
})
