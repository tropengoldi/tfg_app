/**
 * PROJ-17 · Web Push — Regeln der Migration 20261217120000_web_push.sql.
 *   - Geräte anmelden: Happy Path, TS004 (anonym/deaktiviert), TS045 (ungültig), Ummelden bei geteiltem Gerät
 *   - Sichtbarkeit: nur eigene Geräte-Anmeldungen; kein Direktschreiben; Zähler-Tabelle gesperrt
 *   - Abmelden: nur eigene Geräte, auch für Deaktivierte erlaubt
 *   - Deaktivierung löscht Geräte-Anmeldungen (Trigger), Kontolöschung per Kaskade
 *   - Test-Push-Limit TS044
 *   - Nachrichten: Empfänger lesen die Nachricht, aber nicht die Empfängerliste; Außenstehende und Admin nicht
 *
 * Ausführen:  npx vitest run -c vitest.integration.config.ts src/lib/supabase/__tests__/push.integration.test.ts
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Database } from '../types'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY
const RUN = Boolean(SUPABASE_URL && ANON && SERVICE)

const PASSWORD = 'web-push-2026!'
const stamp = Date.now()
const email = (tag: string) => `wp-${tag}-${stamp}@example.com`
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
    user_metadata: { display_name: `WP ${tag}`, ...(opts.test ? { is_test: true } : {}) },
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

const P256DH = 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM'
const AUTH = 'tBHItJI5svbpez7KI4CCXg'
let endpointCounter = 0
const newEndpoint = () => `https://push.example.com/wp/${stamp}/${++endpointCounter}`

async function subscribe(p: Person, endpoint = newEndpoint()) {
  const { error } = await p.client.rpc('save_push_subscription', {
    p_endpoint: endpoint,
    p_p256dh: P256DH,
    p_auth: AUTH,
    p_device_label: 'iPhone',
  })
  if (error) throw error
  return endpoint
}

async function ownerOf(endpoint: string): Promise<string | null> {
  const { data } = await service.from('push_subscriptions').select('profile_id').eq('endpoint', endpoint).maybeSingle()
  return data?.profile_id ?? null
}

describe.skipIf(!RUN)('PROJ-17 Web Push', () => {
  let a: Person
  let b: Person
  let c: Person // Empfänger einer Nachricht
  let d: Person // nicht Empfänger
  let admin: Person
  let anon: Client
  const messageIds: string[] = []

  beforeAll(async () => {
    service = createClient<Database>(SUPABASE_URL!, SERVICE!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    anon = createClient<Database>(SUPABASE_URL!, ANON!, { auth: { autoRefreshToken: false, persistSession: false } })
    a = await makeUser('a')
    b = await makeUser('b')
    c = await makeUser('c')
    d = await makeUser('d')
    admin = await makeUser('admin')
    const { error } = await service.from('profiles').update({ role: 'admin' }).eq('id', admin.id)
    if (error) {
      // Testkonten können keine Admins sein (TS025) → echtes Wegwerfkonto als Admin
      admin = await makeUser('admin2', { test: false })
      const r = await service.from('profiles').update({ role: 'admin' }).eq('id', admin.id)
      if (r.error) throw r.error
    }
  }, 120_000)

  afterAll(async () => {
    // messages.sender_id ist „on delete restrict“ → Nachrichten zuerst löschen
    if (messageIds.length > 0) await service.from('messages').delete().in('id', messageIds)
    for (const id of userIds) await service.auth.admin.deleteUser(id).then(undefined, () => {})
  }, 60_000)

  describe('Geräte anmelden', () => {
    it('anmelden: eigene Zeile mit Gerätebezeichnung, nur selbst sichtbar', async () => {
      const ep = await subscribe(a)
      const own = await a.client.from('push_subscriptions').select('endpoint, device_label').eq('endpoint', ep)
      expect(own.data).toEqual([{ endpoint: ep, device_label: 'iPhone' }])
      const foreign = await b.client.from('push_subscriptions').select('id').eq('endpoint', ep)
      expect(foreign.data).toEqual([])
    })

    it('erneutes Anmelden derselben Adresse legt keine zweite Zeile an', async () => {
      const ep = await subscribe(a)
      await subscribe(a, ep)
      const { count } = await service
        .from('push_subscriptions')
        .select('id', { count: 'exact', head: true })
        .eq('endpoint', ep)
      expect(count).toBe(1)
    })

    it('geteiltes Gerät: Anmeldung wechselt zur neuen Person', async () => {
      const ep = await subscribe(a)
      await subscribe(b, ep)
      expect(await ownerOf(ep)).toBe(b.id)
      const forA = await a.client.from('push_subscriptions').select('id').eq('endpoint', ep)
      expect(forA.data).toEqual([])
    })

    it('ungültige Anmeldung → TS045', async () => {
      const http = await a.client.rpc('save_push_subscription', {
        p_endpoint: 'http://push.example.com/x',
        p_p256dh: P256DH,
        p_auth: AUTH,
      })
      expect(http.error?.code).toBe('TS045')
      const shortKey = await a.client.rpc('save_push_subscription', {
        p_endpoint: newEndpoint(),
        p_p256dh: 'kurz',
        p_auth: AUTH,
      })
      expect(shortKey.error?.code).toBe('TS045')
    })

    it('anonym → verweigert', async () => {
      const { error } = await anon.rpc('save_push_subscription', {
        p_endpoint: newEndpoint(),
        p_p256dh: P256DH,
        p_auth: AUTH,
      })
      expect(error).not.toBeNull()
    })

    it('kein Direktschreiben, Zähler-Tabelle nicht lesbar', async () => {
      const ins = await a.client
        .from('push_subscriptions')
        .insert({ profile_id: a.id, endpoint: newEndpoint(), p256dh: P256DH, auth: AUTH })
      expect(ins.error).not.toBeNull()

      const ep = await subscribe(a)
      await a.client.from('push_subscriptions').update({ device_label: 'gehackt' }).eq('endpoint', ep)
      await a.client.from('push_subscriptions').delete().eq('endpoint', ep)
      const { data } = await service.from('push_subscriptions').select('device_label').eq('endpoint', ep).single()
      expect(data?.device_label).toBe('iPhone')

      const log = await a.client.from('push_test_log').select('id')
      expect(log.data ?? []).toEqual([])
    })
  })

  describe('Abmelden', () => {
    it('löscht das eigene Gerät, fremde bleiben', async () => {
      const mine = await subscribe(a)
      const theirs = await subscribe(b)
      const del = await a.client.rpc('delete_push_subscription', { p_endpoint: mine })
      expect(del.error).toBeNull()
      expect(await ownerOf(mine)).toBeNull()

      await a.client.rpc('delete_push_subscription', { p_endpoint: theirs })
      expect(await ownerOf(theirs)).toBe(b.id)
    })

    it('anonym → verweigert', async () => {
      const { error } = await anon.rpc('delete_push_subscription', { p_endpoint: newEndpoint() })
      expect(error).not.toBeNull()
    })
  })

  describe('Deaktivierung', () => {
    it('löscht alle Geräte-Anmeldungen; Deaktivierte können sich nicht anmelden, aber abmelden', async () => {
      const p = await makeUser('deact')
      const ep1 = await subscribe(p)
      const ep2 = await subscribe(p)
      await service.from('profiles').update({ is_active: false }).eq('id', p.id)

      expect(await ownerOf(ep1)).toBeNull()
      expect(await ownerOf(ep2)).toBeNull()

      const save = await p.client.rpc('save_push_subscription', {
        p_endpoint: newEndpoint(),
        p_p256dh: P256DH,
        p_auth: AUTH,
      })
      expect(save.error?.code).toBe('TS004')
      const del = await p.client.rpc('delete_push_subscription', { p_endpoint: ep1 })
      expect(del.error).toBeNull()
    })

    it('Wieder-Aktivieren und andere Profiländerungen lassen Anmeldungen stehen', async () => {
      const ep = await subscribe(c)
      await service.from('profiles').update({ display_name: 'WP c neu' }).eq('id', c.id)
      expect(await ownerOf(ep)).toBe(c.id)
    })

    it('Kontolöschung nimmt die Anmeldungen mit', async () => {
      const p = await makeUser('gone')
      const ep = await subscribe(p)
      await service.auth.admin.deleteUser(p.id)
      expect(await ownerOf(ep)).toBeNull()
    })
  })

  describe('Test-Push-Limit', () => {
    it('5 pro Stunde, der 6. → TS044', async () => {
      for (let i = 0; i < 5; i++) {
        const { error } = await d.client.rpc('register_push_test')
        expect(error).toBeNull()
      }
      const sixth = await d.client.rpc('register_push_test')
      expect(sixth.error?.code).toBe('TS044')
      // andere Personen sind nicht betroffen
      const other = await a.client.rpc('register_push_test')
      expect(other.error).toBeNull()
    })

    it('anonym und deaktiviert → verweigert', async () => {
      expect((await anon.rpc('register_push_test')).error).not.toBeNull()
      const p = await makeUser('deact2')
      await service.from('profiles').update({ is_active: false }).eq('id', p.id)
      expect((await p.client.rpc('register_push_test')).error?.code).toBe('TS004')
    })
  })

  describe('Nachrichten lesen (Leseseite)', () => {
    let messageId: string

    beforeAll(async () => {
      const { data, error } = await a.client.rpc('record_sent_message', {
        p_body: 'WP Testnachricht https://whizzky.melhar.de/termine',
        p_recipient_ids: [c.id],
      })
      if (error) throw error
      messageId = data
      messageIds.push(messageId)
    })

    it('Absender und Empfänger lesen die Nachricht', async () => {
      const bySender = await a.client.from('messages').select('id, body, sender_id').eq('id', messageId)
      expect(bySender.data).toHaveLength(1)
      const byRecipient = await c.client.from('messages').select('id, body, sender_id').eq('id', messageId)
      expect(byRecipient.data?.[0]?.sender_id).toBe(a.id)
    })

    it('Empfänger sieht die Empfängerliste nicht', async () => {
      const { data } = await c.client.from('message_recipients').select('profile_id').eq('message_id', messageId)
      expect(data ?? []).toEqual([])
    })

    it('Außenstehende und Admin sehen die Nachricht nicht', async () => {
      const byOther = await d.client.from('messages').select('id').eq('id', messageId)
      expect(byOther.data ?? []).toEqual([])
      const byAdmin = await admin.client.from('messages').select('id').eq('id', messageId)
      expect(byAdmin.data ?? []).toEqual([])
    })

    it('deaktivierte Empfänger sehen sie nicht mehr', async () => {
      const p = await makeUser('deact3')
      const { data, error } = await a.client.rpc('record_sent_message', {
        p_body: 'WP an bald Deaktivierte',
        p_recipient_ids: [p.id],
      })
      if (error) throw error
      messageIds.push(data)
      await service.from('profiles').update({ is_active: false }).eq('id', p.id)
      const res = await p.client.from('messages').select('id').eq('id', data)
      expect(res.data ?? []).toEqual([])
    })

    it('Empfänger kann die Nachricht nicht ändern oder löschen', async () => {
      await c.client.from('messages').update({ body: 'geändert' }).eq('id', messageId)
      await c.client.from('messages').delete().eq('id', messageId)
      const { data } = await service.from('messages').select('body').eq('id', messageId).single()
      expect(data?.body).toBe('WP Testnachricht https://whizzky.melhar.de/termine')
    })
  })
})
