import { addDays, format } from 'date-fns'
import { describe, expect, it } from 'vitest'

import { berlinTodayISO } from '@/lib/date-polls'

import { createDatePollSchema, saveDatePollVotesSchema, updateDatePollSchema } from './date-polls'

const today = berlinTodayISO()
const inDays = (n: number) => format(addDays(new Date(`${today}T12:00:00`), n), 'yyyy-MM-dd')
const UUID = '11111111-1111-4111-8111-111111111111'

const valid = {
  title: 'Tasting im Januar',
  deadline: null,
  days: [inDays(3), inDays(4)],
  inviteeIds: [UUID],
}

describe('createDatePollSchema', () => {
  it('akzeptiert eine gültige Abstimmung (heute ist erlaubt)', () => {
    expect(createDatePollSchema.safeParse({ ...valid, days: [today] }).success).toBe(true)
  })

  it('säubert den Titel von Steuerzeichen und Leerraum', () => {
    const r = createDatePollSchema.parse({ ...valid, title: '  Islay\r\nAbend\t ' })
    expect(r.title).toBe('Islay Abend')
  })

  it('lehnt leeren und zu langen Titel ab', () => {
    expect(createDatePollSchema.safeParse({ ...valid, title: '   ' }).success).toBe(false)
    expect(createDatePollSchema.safeParse({ ...valid, title: 'x'.repeat(81) }).success).toBe(false)
    expect(createDatePollSchema.safeParse({ ...valid, title: 'x'.repeat(80) }).success).toBe(true)
  })

  it('verlangt 1–15 verschiedene, nicht vergangene Tage', () => {
    expect(createDatePollSchema.safeParse({ ...valid, days: [] }).success).toBe(false)
    expect(createDatePollSchema.safeParse({ ...valid, days: [inDays(-1)] }).success).toBe(false)
    expect(createDatePollSchema.safeParse({ ...valid, days: [inDays(2), inDays(2)] }).success).toBe(false)
    const fifteen = Array.from({ length: 15 }, (_, i) => inDays(i + 1))
    expect(createDatePollSchema.safeParse({ ...valid, days: fifteen }).success).toBe(true)
    expect(createDatePollSchema.safeParse({ ...valid, days: [...fifteen, inDays(20)] }).success).toBe(false)
  })

  it('Frist optional, aber nicht in der Vergangenheit', () => {
    expect(createDatePollSchema.safeParse({ ...valid, deadline: inDays(2) }).success).toBe(true)
    expect(createDatePollSchema.safeParse({ ...valid, deadline: inDays(-1) }).success).toBe(false)
  })

  it('verlangt mindestens eine eingeladene Person', () => {
    expect(createDatePollSchema.safeParse({ ...valid, inviteeIds: [] }).success).toBe(false)
  })
})

describe('updateDatePollSchema', () => {
  it('erlaubt eine vergangene Frist (die DB prüft nur geänderte Fristen)', () => {
    expect(updateDatePollSchema.safeParse({ pollId: UUID, title: 'X', deadline: inDays(-3) }).success).toBe(true)
  })
})

describe('saveDatePollVotesSchema', () => {
  it('akzeptiert Antworten und null (= Antwort zurücknehmen)', () => {
    expect(
      saveDatePollVotesSchema.safeParse({
        pollId: UUID,
        votes: [
          { dayId: UUID, answer: 'maybe' },
          { dayId: '22222222-2222-4222-8222-222222222222', answer: null },
        ],
      }).success,
    ).toBe(true)
  })

  it('lehnt unbekannte Antworten und doppelte Tage ab', () => {
    expect(saveDatePollVotesSchema.safeParse({ pollId: UUID, votes: [{ dayId: UUID, answer: 'vielleicht' }] }).success).toBe(false)
    expect(
      saveDatePollVotesSchema.safeParse({
        pollId: UUID,
        votes: [
          { dayId: UUID, answer: 'yes' },
          { dayId: UUID, answer: 'no' },
        ],
      }).success,
    ).toBe(false)
  })
})
