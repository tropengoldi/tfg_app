'use server'

import { cookies, headers } from 'next/headers'

import { getSessionContext } from '@/lib/auth'
import { messageForDbError } from '@/lib/errors'
import { deviceLabelFromUserAgent, testPush } from '@/lib/push-content'
import { PUSH_ENDPOINT_COOKIE, vapidConfig } from '@/lib/push/config'
import { sendPushToProfiles } from '@/lib/push/send'
import { pushEndpointInputSchema, pushSubscriptionSchema } from '@/lib/schemas/push'
import { createClient } from '@/lib/supabase/server'

/**
 * PROJ-17 · Web Push ein-/ausschalten, Status prüfen, Test-Push.
 * Alle Schreibwege laufen über die RPCs der Migration 20261217120000_web_push.sql.
 */

export type PushActionResult = { ok: true } | { error: string }

const RELOGIN = 'Bitte melde dich neu an.'
const NOT_CONFIGURED = 'Benachrichtigungen sind auf dem Server gerade nicht eingerichtet.'

function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? 'Ungültige Eingabe.'
}

async function rememberEndpoint(endpoint: string) {
  const store = await cookies()
  store.set(PUSH_ENDPOINT_COOKIE, endpoint, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 400,
  })
}

async function forgetEndpoint(endpoint?: string) {
  const store = await cookies()
  if (!endpoint || store.get(PUSH_ENDPOINT_COOKIE)?.value === endpoint) {
    store.delete(PUSH_ENDPOINT_COOKIE)
  }
}

/** Meldet dieses Gerät für Push an (Zustelladresse aus `PushSubscription.toJSON()`). */
export async function savePushSubscriptionAction(input: unknown): Promise<PushActionResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }
  if (!vapidConfig()) return { error: NOT_CONFIGURED }

  const parsed = pushSubscriptionSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const { endpoint, keys } = parsed.data

  const h = await headers()
  const supabase = await createClient()
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: endpoint,
    p_p256dh: keys.p256dh,
    p_auth: keys.auth,
    p_device_label: deviceLabelFromUserAgent(h.get('user-agent')) ?? undefined,
  })
  if (error) return { error: messageForDbError(error) }

  await rememberEndpoint(endpoint)
  return { ok: true }
}

/** Meldet dieses Gerät von Push ab. */
export async function deletePushSubscriptionAction(input: unknown): Promise<PushActionResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }

  const parsed = pushEndpointInputSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  const supabase = await createClient()
  const { error } = await supabase.rpc('delete_push_subscription', { p_endpoint: parsed.data.endpoint })
  if (error) return { error: messageForDbError(error) }

  await forgetEndpoint(parsed.data.endpoint)
  return { ok: true }
}

/** Ist diese Zustelladresse der angemeldeten Person zugeordnet? (Schalterstellung im Profil) */
export async function checkPushSubscriptionAction(
  input: unknown,
): Promise<{ ok: true; registered: boolean } | { error: string }> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }

  const parsed = pushEndpointInputSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('id')
    .eq('endpoint', parsed.data.endpoint)
    .maybeSingle()
  if (error) return { error: messageForDbError(error) }
  return { ok: true, registered: Boolean(data) }
}

/** Schickt einen Test-Push an alle eigenen Geräte (max. 5 pro Stunde, TS044). */
export async function sendTestPushAction(): Promise<PushActionResult> {
  const session = await getSessionContext()
  if (!session) return { error: RELOGIN }
  if (!vapidConfig()) return { error: NOT_CONFIGURED }

  const supabase = await createClient()
  const reserved = await supabase.rpc('register_push_test')
  if (reserved.error) return { error: messageForDbError(reserved.error) }

  const delivered = await sendPushToProfiles([session.userId], testPush())
  if (delivered === 0) {
    return { error: 'Die Testbenachrichtigung kam nicht an. Schalte Push auf diesem Gerät aus und wieder ein.' }
  }
  return { ok: true }
}
