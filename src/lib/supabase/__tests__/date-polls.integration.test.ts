/**
 * PROJ-32 · Terminabstimmung — Regeln der Migration 20261216120000_date_polls.sql.
 *   - starten: Happy Path + Mail-Empfänger; TS004 (anonym/deaktiviert), TS033–TS036, TS040–TS042
 *   - Sichtbarkeit: Eingeladene + Admin; Außenstehende und Deaktivierte sehen nichts
 *   - kein Direktschreiben in die Tabellen
 *   - abstimmen: TS030/TS032/TS033/TS043, null nimmt zurück
 *   - bearbeiten: nur startende Person/Admin (TS004), Tage (TS034/TS035/TS043), Ein-/Ausladen (TS037)
 *   - festlegen/abbrechen: Empfänger, TS031 danach, erste Aktion gewinnt
 *   - löschen: TS038 solange offen, Kaskade
 *   - Testkonten: Test-Abstimmung lädt nur Testkonten ein, Admin bekommt keine Festlegungs-Mail
 *   - Mail-Limit TS039
 *
 * Ausführen:  npx vitest run -c vitest.integration.config.ts src/lib/supabase/__tests__/date-polls.integration.test.ts
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { berlinTodayISO } from '@/lib/date-polls'

import type { Database } from '../types'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY
const RUN = Boolean(SUPABASE_URL && ANON && SERVICE)

const PASSWORD = 'date-poll-2026!'
const stamp = Date.now()
const email = (tag: string) => `dp-${tag}-${stamp}@example.com`
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

type Client = SupabaseClient<Database>
let service: Client
const userIds: string[] = []

interface Person {
  id: string
  client: Client
}

async function makeUser(tag: string, opts: { test?: boolean } = { test: true }): Promise<Person> {
  const { data, error } = await service.auth.admin.createUser({
    email: email(tag),
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { display_name: `DP ${tag}`, ...(opts.test ? { is_test: true } : {}) },
  })
  if (error || !data.user) throw error ?? new Error('createUser')
  userIds.push(data.user.id)
  const client = createClient<Database>(SUPABASE_URL!, ANON!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const s = await client.auth.signInWithPassword({ email: email(tag), password: PASSWORD })
  if (s.error) throw s.error
  await sleep(100)
  return { id: data.user.id, client }
}

// Keine Frist: null ausdrücklich senden (die Typen kennen keine nullbaren RPC-Argumente).
const NO_DEADLINE = null as unknown as string

const today = berlinTodayISO()
function inDays(n: number): string {
  const d = new Date(`${today}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// Testkonten (is_test) — die meisten Fälle laufen als Test-Abstimmung
let t1: Person // startet
let t2: Person // eingeladen
let t3: Person // eingeladen, wird später deaktiviert
let t4: Person // nicht eingeladen
let t5: Person // für das Mail-Limit
// Echte Wegwerfkonten (für Testkonten-Trennung und Admin-Mail)
let admin: Person
let r1: Person
let r2: Person

async function createPoll(by: Person, invitees: string[], days = [inDays(3), inDays(4), inDays(5)], title = 'DP Abend') {
  // Mail-Limit (10/Stunde) für Hilfs-Abstimmungen zurücksetzen; der Limit-Test selbst ruft die RPC direkt auf.
  await service.from('date_poll_mail_log').delete().eq('profile_id', by.id)
  const { data, error } = await by.client.rpc('create_date_poll', {
    p_title: title,
    p_deadline: NO_DEADLINE,
    p_days: days,
    p_invitee_ids: invitees,
  })
  if (error) throw error
  return data![0].poll_id
}

async function dayIds(pollId: string): Promise<string[]> {
  const { data, error } = await service
    .from('date_poll_days')
    .select('id, day')
    .eq('poll_id', pollId)
    .order('day')
  if (error) throw error
  return (data ?? []).map((d) => d.id)
}

describe.skipIf(!RUN)('PROJ-32 Terminabstimmung', () => {
  beforeAll(async () => {
    service = createClient<Database>(SUPABASE_URL!, SERVICE!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    t1 = await makeUser('t1')
    t2 = await makeUser('t2')
    t3 = await makeUser('t3')
    t4 = await makeUser('t4')
    t5 = await makeUser('t5')
    admin = await makeUser('admin', { test: false })
    r1 = await makeUser('r1', { test: false })
    r2 = await makeUser('r2', { test: false })
    const { error } = await service.from('profiles').update({ role: 'admin' }).eq('id', admin.id)
    if (error) throw error
  }, 120_000)

  afterAll(async () => {
    for (const id of userIds) await service.auth.admin.deleteUser(id).then(undefined, () => {})
  }, 60_000)

  // -------------------------------------------------------------------------
  describe('starten', () => {
    it('legt an und liefert die Empfänger ohne die startende Person', async () => {
      const { data, error } = await t1.client.rpc('create_date_poll', {
        p_title: '  DP Januar  ',
        p_deadline: inDays(2),
        p_days: [inDays(3), inDays(4), inDays(3)],
        p_invitee_ids: [t2.id, t3.id, t1.id],
      })
      expect(error).toBeNull()
      expect(data).toHaveLength(2)
      expect(data!.map((r) => r.recipient_id).sort()).toEqual([t2.id, t3.id].sort())
      expect(data![0].recipient_email).toContain('@example.com')

      const pollId = data![0].poll_id
      const { data: poll } = await service.from('date_polls').select('*').eq('id', pollId).single()
      expect(poll).toMatchObject({ title: 'DP Januar', status: 'open', is_test: true, created_by: t1.id })
      expect(await dayIds(pollId)).toHaveLength(2) // doppelter Tag zusammengefasst
      const { data: inv } = await service.from('date_poll_invitees').select('profile_id').eq('poll_id', pollId)
      expect(inv!.map((i) => i.profile_id).sort()).toEqual([t1.id, t2.id, t3.id].sort())
    })

    it.each([
      ['leerer Titel', { p_title: '   ' }, 'TS042'],
      ['zu langer Titel', { p_title: 'x'.repeat(81) }, 'TS042'],
      ['Frist vergangen', { p_deadline: inDays(-1) }, 'TS041'],
      ['kein Tag', { p_days: [] }, 'TS035'],
      ['Tag vergangen', { p_days: [inDays(-1), inDays(2)] }, 'TS033'],
      ['16 Tage', { p_days: Array.from({ length: 16 }, (_, i) => inDays(i + 1)) }, 'TS034'],
      ['niemand eingeladen', { p_invitee_ids: [] }, 'TS036'],
    ])('lehnt ab: %s', async (_label, override, code) => {
      const { error } = await t1.client.rpc('create_date_poll', {
        p_title: 'DP',
        p_deadline: NO_DEADLINE,
        p_days: [inDays(3)],
        p_invitee_ids: [t2.id],
        ...override,
      })
      expect(error?.code).toBe(code)
    })

    it('Testkonto kann kein echtes Mitglied einladen, echtes Mitglied kein Testkonto (TS040)', async () => {
      const a = await t1.client.rpc('create_date_poll', {
        p_title: 'DP',
        p_deadline: NO_DEADLINE,
        p_days: [inDays(3)],
        p_invitee_ids: [r1.id],
      })
      expect(a.error?.code).toBe('TS040')
      const b = await r1.client.rpc('create_date_poll', {
        p_title: 'DP',
        p_deadline: NO_DEADLINE,
        p_days: [inDays(3)],
        p_invitee_ids: [t2.id],
      })
      expect(b.error?.code).toBe('TS040')
    })

    it('anonym: kein Aufruf möglich', async () => {
      const anon = createClient<Database>(SUPABASE_URL!, ANON!, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
      const { error } = await anon.rpc('create_date_poll', {
        p_title: 'DP',
        p_deadline: NO_DEADLINE,
        p_days: [inDays(3)],
        p_invitee_ids: [t2.id],
      })
      expect(error).not.toBeNull()
    })
  })

  // -------------------------------------------------------------------------
  describe('Sichtbarkeit und Direktzugriff', () => {
    let pollId: string

    beforeAll(async () => {
      pollId = await createPoll(t1, [t2.id])
      const [d1] = await dayIds(pollId)
      const { error } = await t2.client.rpc('save_date_poll_votes', {
        p_poll: pollId,
        p_day_ids: [d1],
        p_answers: ['yes'],
      })
      if (error) throw error
    })

    it('Eingeladene und Admin sehen Abstimmung, Tage, Einladungen und Antworten', async () => {
      for (const who of [t1, t2, admin]) {
        const p = await who.client.from('date_polls').select('id').eq('id', pollId)
        const d = await who.client.from('date_poll_days').select('id').eq('poll_id', pollId)
        const i = await who.client.from('date_poll_invitees').select('profile_id').eq('poll_id', pollId)
        const v = await who.client.from('date_poll_votes').select('answer').eq('poll_id', pollId)
        expect(p.data).toHaveLength(1)
        expect(d.data).toHaveLength(3)
        expect(i.data).toHaveLength(2)
        expect(v.data).toHaveLength(1)
      }
    })

    it('Außenstehende sehen nichts', async () => {
      const p = await t4.client.from('date_polls').select('id').eq('id', pollId)
      const d = await t4.client.from('date_poll_days').select('id').eq('poll_id', pollId)
      const v = await t4.client.from('date_poll_votes').select('answer').eq('poll_id', pollId)
      expect(p.data ?? []).toHaveLength(0)
      expect(d.data ?? []).toHaveLength(0)
      expect(v.data ?? []).toHaveLength(0)
    })

    it('kein Direktschreiben in die Tabellen', async () => {
      const ins = await t1.client
        .from('date_polls')
        .insert({ title: 'X', created_by: t1.id })
      expect(ins.error).not.toBeNull()
      const [d1] = await dayIds(pollId)
      const vote = await t2.client
        .from('date_poll_votes')
        .insert({ day_id: d1, poll_id: pollId, profile_id: t2.id, answer: 'no' })
      expect(vote.error).not.toBeNull()
      const upd = await t1.client.from('date_polls').update({ status: 'closed' }).eq('id', pollId).select()
      expect(upd.error !== null || (upd.data ?? []).length === 0).toBe(true)
      const log = await t1.client.from('date_poll_mail_log').select('id')
      expect(log.error !== null || (log.data ?? []).length === 0).toBe(true)
    })
  })

  // -------------------------------------------------------------------------
  describe('abstimmen', () => {
    let pollId: string
    let days: string[]

    beforeAll(async () => {
      pollId = await createPoll(t1, [t2.id, t3.id])
      days = await dayIds(pollId)
    })

    it('speichert, ändert und nimmt mit null zurück', async () => {
      let r = await t2.client.rpc('save_date_poll_votes', {
        p_poll: pollId,
        p_day_ids: [days[0], days[1]],
        p_answers: ['yes', 'maybe'],
      })
      expect(r.error).toBeNull()
      r = await t2.client.rpc('save_date_poll_votes', {
        p_poll: pollId,
        p_day_ids: [days[0], days[1], days[2]],
        p_answers: ['no', null as unknown as string, 'yes'],
      })
      expect(r.error).toBeNull()
      const { data } = await service
        .from('date_poll_votes')
        .select('day_id, answer')
        .eq('poll_id', pollId)
        .eq('profile_id', t2.id)
      const byDay = Object.fromEntries((data ?? []).map((v) => [v.day_id, v.answer]))
      expect(byDay).toEqual({ [days[0]]: 'no', [days[2]]: 'yes' })
    })

    it('nicht eingeladen: Außenstehende TS030, Admin TS032', async () => {
      const a = await t4.client.rpc('save_date_poll_votes', { p_poll: pollId, p_day_ids: [days[0]], p_answers: ['yes'] })
      expect(a.error?.code).toBe('TS030')
      const b = await admin.client.rpc('save_date_poll_votes', { p_poll: pollId, p_day_ids: [days[0]], p_answers: ['yes'] })
      expect(b.error?.code).toBe('TS032')
    })

    it('fremder Tag TS043, ungültige Antwort abgelehnt', async () => {
      const other = await createPoll(t1, [t2.id])
      const [foreign] = await dayIds(other)
      const a = await t2.client.rpc('save_date_poll_votes', { p_poll: pollId, p_day_ids: [foreign], p_answers: ['yes'] })
      expect(a.error?.code).toBe('TS043')
      const b = await t2.client.rpc('save_date_poll_votes', { p_poll: pollId, p_day_ids: [days[0]], p_answers: ['vielleicht'] })
      expect(b.error).not.toBeNull()
    })

    it('vergangener Tag TS033', async () => {
      const p = await createPoll(t1, [t2.id])
      const [d] = await dayIds(p)
      await service.from('date_poll_days').update({ day: inDays(-1) }).eq('id', d)
      const { error } = await t2.client.rpc('save_date_poll_votes', { p_poll: p, p_day_ids: [d], p_answers: ['yes'] })
      expect(error?.code).toBe('TS033')
    })

    it('deaktiviertes Mitglied: TS004 und sieht die Abstimmung nicht mehr; Antworten bleiben', async () => {
      await t3.client.rpc('save_date_poll_votes', { p_poll: pollId, p_day_ids: [days[0]], p_answers: ['yes'] })
      await service.from('profiles').update({ is_active: false }).eq('id', t3.id)
      try {
        const { error } = await t3.client.rpc('save_date_poll_votes', {
          p_poll: pollId,
          p_day_ids: [days[1]],
          p_answers: ['yes'],
        })
        expect(error?.code).toBe('TS004')
        const seen = await t3.client.from('date_polls').select('id').eq('id', pollId)
        expect(seen.data ?? []).toHaveLength(0)
        const kept = await t2.client.from('date_poll_votes').select('answer').eq('poll_id', pollId).eq('profile_id', t3.id)
        expect(kept.data).toHaveLength(1)
      } finally {
        await service.from('profiles').update({ is_active: true }).eq('id', t3.id)
      }
    })
  })

  // -------------------------------------------------------------------------
  describe('bearbeiten', () => {
    let pollId: string

    beforeAll(async () => {
      pollId = await createPoll(t1, [t2.id])
    })

    it('nur startende Person oder Admin (TS004)', async () => {
      const a = await t2.client.rpc('update_date_poll', { p_poll: pollId, p_title: 'Neu', p_deadline: NO_DEADLINE })
      expect(a.error?.code).toBe('TS004')
      const b = await t1.client.rpc('update_date_poll', { p_poll: pollId, p_title: 'DP Neu', p_deadline: inDays(1) })
      expect(b.error).toBeNull()
      const c = await admin.client.rpc('update_date_poll', { p_poll: pollId, p_title: 'DP Admin', p_deadline: inDays(1) })
      expect(c.error).toBeNull()
      const d = await t4.client.rpc('update_date_poll', { p_poll: pollId, p_title: 'X', p_deadline: NO_DEADLINE })
      expect(d.error?.code).toBe('TS030')
    })

    it('Frist: neue vergangene Frist TS041, unveränderte abgelaufene Frist ok', async () => {
      const a = await t1.client.rpc('update_date_poll', { p_poll: pollId, p_title: 'DP', p_deadline: inDays(-2) })
      expect(a.error?.code).toBe('TS041')
      await service.from('date_polls').update({ deadline: inDays(-2) }).eq('id', pollId)
      const b = await t1.client.rpc('update_date_poll', { p_poll: pollId, p_title: 'DP umbenannt', p_deadline: inDays(-2) })
      expect(b.error).toBeNull()
    })

    it('Tage hinzufügen: Doppelte still übersprungen, max. 15 (TS034), nicht vergangen (TS033)', async () => {
      const existing = await dayIds(pollId)
      const { data: rows } = await service.from('date_poll_days').select('day').eq('poll_id', pollId)
      const a = await t1.client.rpc('add_date_poll_days', { p_poll: pollId, p_days: [rows![0].day, inDays(10)] })
      expect(a.error).toBeNull()
      expect(await dayIds(pollId)).toHaveLength(existing.length + 1)
      const b = await t1.client.rpc('add_date_poll_days', { p_poll: pollId, p_days: [inDays(-1)] })
      expect(b.error?.code).toBe('TS033')
      const many = Array.from({ length: 12 }, (_, i) => inDays(20 + i))
      const c = await t1.client.rpc('add_date_poll_days', { p_poll: pollId, p_days: many })
      expect(c.error?.code).toBe('TS034')
    })

    it('Tag entfernen: Antworten gehen mit, fremder Tag TS043, letzter Tag TS035', async () => {
      const p = await createPoll(t1, [t2.id], [inDays(3), inDays(4)])
      const [d1, d2] = await dayIds(p)
      await t2.client.rpc('save_date_poll_votes', { p_poll: p, p_day_ids: [d1], p_answers: ['yes'] })
      const a = await t1.client.rpc('remove_date_poll_day', { p_poll: p, p_day_id: d1 })
      expect(a.error).toBeNull()
      const { data: votes } = await service.from('date_poll_votes').select('day_id').eq('poll_id', p)
      expect(votes ?? []).toHaveLength(0)
      const b = await t1.client.rpc('remove_date_poll_day', { p_poll: p, p_day_id: d1 })
      expect(b.error?.code).toBe('TS043')
      const c = await t1.client.rpc('remove_date_poll_day', { p_poll: p, p_day_id: d2 })
      expect(c.error?.code).toBe('TS035')
    })

    it('Einladen liefert nur Neue; Ausladen löscht Antworten; startende Person nicht ausladbar (TS037)', async () => {
      const p = await createPoll(t1, [t2.id])
      const [d1] = await dayIds(p)
      const a = await t1.client.rpc('invite_date_poll_members', { p_poll: p, p_profile_ids: [t2.id, t3.id] })
      expect(a.error).toBeNull()
      expect(a.data!.map((r) => r.recipient_id)).toEqual([t3.id])
      const b = await t1.client.rpc('invite_date_poll_members', { p_poll: p, p_profile_ids: [r1.id] })
      expect(b.error?.code).toBe('TS040')

      await t3.client.rpc('save_date_poll_votes', { p_poll: p, p_day_ids: [d1], p_answers: ['yes'] })
      const c = await t1.client.rpc('uninvite_date_poll_member', { p_poll: p, p_profile_id: t3.id })
      expect(c.error).toBeNull()
      const { data: left } = await service.from('date_poll_votes').select('profile_id').eq('poll_id', p)
      expect(left ?? []).toHaveLength(0)
      const seen = await t3.client.from('date_polls').select('id').eq('id', p)
      expect(seen.data ?? []).toHaveLength(0)

      const d = await t1.client.rpc('uninvite_date_poll_member', { p_poll: p, p_profile_id: t1.id })
      expect(d.error?.code).toBe('TS037')
    })
  })

  // -------------------------------------------------------------------------
  describe('festlegen, abbrechen, löschen', () => {
    it('Festlegen: Empfänger ohne Aufrufer; danach TS031 für alles', async () => {
      const p = await createPoll(t1, [t2.id, t3.id])
      const [d1, d2] = await dayIds(p)
      const notMine = await t2.client.rpc('finalize_date_poll', { p_poll: p, p_day_id: d1 })
      expect(notMine.error?.code).toBe('TS004')

      const { data, error } = await t1.client.rpc('finalize_date_poll', { p_poll: p, p_day_id: d2 })
      expect(error).toBeNull()
      // Test-Abstimmung: Admin bekommt keine Mail
      expect(data!.map((r) => r.recipient_id).sort()).toEqual([t2.id, t3.id].sort())
      const { data: poll } = await service.from('date_polls').select('status, final_date, closed_at').eq('id', p).single()
      expect(poll!.status).toBe('closed')
      expect(poll!.final_date).toBe(inDays(4))
      expect(poll!.closed_at).not.toBeNull()

      const v = await t2.client.rpc('save_date_poll_votes', { p_poll: p, p_day_ids: [d1], p_answers: ['yes'] })
      expect(v.error?.code).toBe('TS031')
      const again = await t1.client.rpc('finalize_date_poll', { p_poll: p, p_day_id: d1 })
      expect(again.error?.code).toBe('TS031')
      const cancel = await t1.client.rpc('cancel_date_poll', { p_poll: p })
      expect(cancel.error?.code).toBe('TS031')
      const edit = await t1.client.rpc('add_date_poll_days', { p_poll: p, p_days: [inDays(9)] })
      expect(edit.error?.code).toBe('TS031')
    })

    it('Festlegen auf vergangenen Tag TS033, fremden Tag TS043', async () => {
      const p = await createPoll(t1, [t2.id])
      const [d1] = await dayIds(p)
      await service.from('date_poll_days').update({ day: inDays(-1) }).eq('id', d1)
      const a = await t1.client.rpc('finalize_date_poll', { p_poll: p, p_day_id: d1 })
      expect(a.error?.code).toBe('TS033')
      const other = await createPoll(t1, [t2.id])
      const [foreign] = await dayIds(other)
      const b = await t1.client.rpc('finalize_date_poll', { p_poll: p, p_day_id: foreign })
      expect(b.error?.code).toBe('TS043')
    })

    it('echte Abstimmung: Admin bekommt die Festlegungs-Mail, auch wenn nicht eingeladen', async () => {
      const p = await createPoll(r1, [r2.id])
      const [d1] = await dayIds(p)
      const { data, error } = await r1.client.rpc('finalize_date_poll', { p_poll: p, p_day_id: d1 })
      expect(error).toBeNull()
      const ids = data!.map((r) => r.recipient_id)
      expect(ids).toContain(r2.id)
      expect(ids).toContain(admin.id)
      expect(ids).not.toContain(r1.id)
    })

    it('Admin darf festlegen, auch wenn die startende Person deaktiviert ist', async () => {
      const p = await createPoll(t1, [t2.id])
      const [d1] = await dayIds(p)
      await service.from('profiles').update({ is_active: false }).eq('id', t1.id)
      try {
        const own = await t1.client.rpc('cancel_date_poll', { p_poll: p })
        expect(own.error?.code).toBe('TS004')
        const { error } = await admin.client.rpc('finalize_date_poll', { p_poll: p, p_day_id: d1 })
        expect(error).toBeNull()
      } finally {
        await service.from('profiles').update({ is_active: true }).eq('id', t1.id)
      }
    })

    it('gleichzeitig festlegen und abbrechen: die erste Aktion gewinnt', async () => {
      const p = await createPoll(t1, [t2.id])
      const [d1] = await dayIds(p)
      const [fin, can] = await Promise.all([
        t1.client.rpc('finalize_date_poll', { p_poll: p, p_day_id: d1 }),
        admin.client.rpc('cancel_date_poll', { p_poll: p }),
      ])
      const ok = [fin.error, can.error].filter((e) => e === null)
      expect(ok).toHaveLength(1)
      expect([fin.error?.code, can.error?.code]).toContain('TS031')
    })

    it('Abbrechen: Empfänger ohne Aufrufer; Löschen nur danach (TS038), Kaskade', async () => {
      const p = await createPoll(t1, [t2.id])
      const [d1] = await dayIds(p)
      await t2.client.rpc('save_date_poll_votes', { p_poll: p, p_day_ids: [d1], p_answers: ['maybe'] })

      const early = await t1.client.rpc('delete_date_poll', { p_poll: p })
      expect(early.error?.code).toBe('TS038')

      const { data, error } = await t1.client.rpc('cancel_date_poll', { p_poll: p })
      expect(error).toBeNull()
      expect(data!.map((r) => r.recipient_id)).toEqual([t2.id])

      const notMine = await t2.client.rpc('delete_date_poll', { p_poll: p })
      expect(notMine.error?.code).toBe('TS004')
      const del = await t1.client.rpc('delete_date_poll', { p_poll: p })
      expect(del.error).toBeNull()
      for (const table of ['date_poll_days', 'date_poll_invitees', 'date_poll_votes'] as const) {
        const { data: rest } = await service.from(table).select('poll_id').eq('poll_id', p)
        expect(rest ?? []).toHaveLength(0)
      }
    })
  })

  // -------------------------------------------------------------------------
  describe('Mail-Limit', () => {
    it('starten + einladen: max. 10 pro Stunde, danach TS039', async () => {
      const results = []
      for (let i = 0; i < 11; i++) {
        results.push(
          await t5.client.rpc('create_date_poll', {
            p_title: `DP Limit ${i}`,
            p_deadline: NO_DEADLINE,
            p_days: [inDays(3)],
            p_invitee_ids: [t2.id],
          }),
        )
      }
      expect(results.slice(0, 10).every((r) => r.error === null)).toBe(true)
      expect(results[10].error?.code).toBe('TS039')
    })
  })
})
