'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

import { pushTargetPath, takeRememberedPushTarget } from '@/lib/push-client'

/**
 * PROJ-17 · Antippen einer Push-Benachrichtigung bei schon offenem Whizzky.
 *
 * iOS wechselt die Seite einer aus dem Hintergrund geholten Homescreen-App
 * nicht per `WindowClient.navigate()`, meldet die App teils nicht als Fenster
 * und beendet den Service Worker sofort. Der Service Worker (`public/sw.js`)
 * legt das Ziel deshalb im Cache Storage ab; diese Komponente liest es beim
 * Laden, beim Sichtbarwerden und bei Fokus aus und wechselt selbst die Seite.
 * Kommt das Ziel zusätzlich als Nachricht, wird es ebenso behandelt.
 *
 * Rendert nichts. Ohne gemerktes Ziel tut sie nichts.
 */
export function PushNavigationListener() {
  const router = useRouter()

  useEffect(() => {
    let busy = false

    function go(url: unknown) {
      const path = pushTargetPath(url, window.location.origin)
      if (!path) return
      const current = window.location.pathname + window.location.search + window.location.hash
      if (path !== current) router.push(path)
    }

    async function checkRemembered() {
      if (busy || document.visibilityState !== 'visible') return
      busy = true
      try {
        const url = await takeRememberedPushTarget()
        if (url) go(url)
      } catch {
        // Speicher nicht lesbar: nichts zu tun
      } finally {
        busy = false
      }
    }

    function onMessage(event: MessageEvent) {
      const data = event.data as { type?: string; url?: string } | null
      if (data?.type !== 'whizzky:navigate') return
      // gemerktes Ziel aufbrauchen, damit es nicht später noch einmal greift
      void takeRememberedPushTarget().catch(() => null)
      go(data.url)
    }

    const sw = 'serviceWorker' in navigator ? navigator.serviceWorker : null
    sw?.addEventListener('message', onMessage)
    sw?.startMessages()
    document.addEventListener('visibilitychange', checkRemembered)
    window.addEventListener('pageshow', checkRemembered)
    window.addEventListener('focus', checkRemembered)
    void checkRemembered()

    // Neue Fassung des Service Workers zügig holen (er wird nie zwischengespeichert).
    sw?.getRegistration('/')
      .then((r) => r?.update())
      .catch(() => {})

    return () => {
      sw?.removeEventListener('message', onMessage)
      document.removeEventListener('visibilitychange', checkRemembered)
      window.removeEventListener('pageshow', checkRemembered)
      window.removeEventListener('focus', checkRemembered)
    }
  }, [router])

  return null
}
