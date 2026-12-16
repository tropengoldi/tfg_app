import { sendNotification, WebPushError } from 'web-push'

import type { PushPayload } from '@/lib/push-content'
import { pushDryRun, vapidConfig } from '@/lib/push/config'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * PROJ-17 · Pushes an Personen schicken.
 *
 * Liest die Geräte-Anmeldungen der Empfänger mit dem Verwaltungszugang (Service
 * Role) — Zustelladressen gelangen so nie in einen Browser. Die Empfänger stammen
 * IMMER aus bereits geprüften RPC-Ergebnissen (Nachricht, Terminabstimmung) bzw.
 * sind die angemeldete Person selbst (Testknopf), nie aus einer freien Eingabe.
 *
 * Schickt parallel mit Zeitgrenze, löscht tote Anmeldungen (404/410) und wirft
 * nie: Push ist ein Zweitkanal, die Mail bleibt verbindlich.
 *
 * Liefert die Zahl der erfolgreich zugestellten Pushes (für den Testknopf).
 */

const TIMEOUT_MS = 10_000
const TTL_SECONDS = 24 * 60 * 60

export async function sendPushToProfiles(profileIds: string[], payload: PushPayload): Promise<number> {
  const ids = [...new Set(profileIds)].filter(Boolean)
  if (ids.length === 0) return 0

  const config = vapidConfig()
  if (!config) return 0

  try {
    const admin = createAdminClient()
    const { data: subs, error } = await admin
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth, profiles!inner(is_active)')
      .in('profile_id', ids)
      .eq('profiles.is_active', true)
    if (error) {
      console.error('[push] Geräte-Anmeldungen nicht lesbar:', error.message)
      return 0
    }
    if (!subs || subs.length === 0) return 0

    if (pushDryRun()) {
      console.info(`[push] Trockenlauf: ${subs.length} Push(es) „${payload.title}“ nicht verschickt.`)
      return subs.length
    }

    const body = JSON.stringify(payload)
    const delivered: string[] = []
    const gone: string[] = []

    await Promise.all(
      subs.map(async (s) => {
        try {
          await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
            vapidDetails: config,
            TTL: TTL_SECONDS,
            urgency: 'normal',
            timeout: TIMEOUT_MS,
          })
          delivered.push(s.id)
        } catch (err) {
          if (err instanceof WebPushError && (err.statusCode === 404 || err.statusCode === 410)) {
            gone.push(s.id)
          } else {
            console.warn('[push] Zustellung fehlgeschlagen:', err instanceof Error ? err.message : err)
          }
        }
      }),
    )

    await Promise.all([
      gone.length > 0 ? admin.from('push_subscriptions').delete().in('id', gone) : null,
      delivered.length > 0
        ? admin.from('push_subscriptions').update({ last_used_at: new Date().toISOString() }).in('id', delivered)
        : null,
    ])

    return delivered.length
  } catch (err) {
    console.error('[push] Versand nicht möglich:', err instanceof Error ? err.message : err)
    return 0
  }
}
