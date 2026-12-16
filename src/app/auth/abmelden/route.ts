import { NextResponse, type NextRequest } from 'next/server'

import { appUrl } from '@/lib/app-url'
import { PUSH_ENDPOINT_COOKIE } from '@/lib/push/config'
import { createClient } from '@/lib/supabase/server'

/**
 * Beendet die Session und leitet auf /login.
 *  - GET:  Ziel von `requireUser`, wenn ein deaktiviertes Konto eine geschützte
 *          Seite öffnet (`?reason=deactivated`).
 *  - POST: der „Abmelden"-Button (einfaches HTML-Formular, kein Server Action —
 *          das vermeidet die „unexpected response"-Fälle progressiver Formulare).
 *
 * PROJ-17: Hat dieses Gerät Push eingeschaltet, steht die Zustelladresse im
 * Cookie. Die Geräte-Anmeldung wird vor dem Beenden der Session gelöscht, damit
 * nach dem Abmelden keine Pushes mehr auf dem Gerät ankommen.
 */
async function signOutAndRedirect(request: NextRequest, reasonParam?: string | null) {
  const supabase = await createClient()

  const endpoint = request.cookies.get(PUSH_ENDPOINT_COOKIE)?.value
  if (endpoint) {
    const { error } = await supabase.rpc('delete_push_subscription', { p_endpoint: endpoint })
    if (error) console.warn('[push] Abmelden: Geräte-Anmeldung nicht gelöscht:', error.message)
  }

  await supabase.auth.signOut()

  const target = appUrl('/login', request.url)
  target.searchParams.set('reason', reasonParam === 'deactivated' ? 'deactivated' : 'signed-out')
  const response = NextResponse.redirect(target, { status: 303 })
  if (endpoint) response.cookies.delete(PUSH_ENDPOINT_COOKIE)
  return response
}

export async function GET(request: NextRequest) {
  return signOutAndRedirect(request, new URL(request.url).searchParams.get('reason'))
}

export async function POST(request: NextRequest) {
  return signOutAndRedirect(request, new URL(request.url).searchParams.get('reason'))
}
