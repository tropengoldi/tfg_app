'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

import { pushTargetPath } from '@/lib/push-client'

/**
 * PROJ-17 · Antippen einer Push-Benachrichtigung bei schon offenem Whizzky.
 *
 * iOS wechselt die Seite einer aus dem Hintergrund geholten Homescreen-App
 * nicht zuverlässig per `WindowClient.navigate()`. Der Service Worker
 * (`public/sw.js`) schickt deshalb das Ziel als Nachricht; diese Komponente
 * wechselt dann selbst die Seite. Beim Laden und beim Sichtbarwerden fragt sie
 * zusätzlich nach einem gemerkten Ziel, falls iOS die Seite beim Aufwecken neu
 * geladen hat und die Nachricht verloren ging.
 *
 * Rendert nichts. Ohne Service Worker (Push nie eingeschaltet) tut sie nichts.
 */
export function PushNavigationListener() {
  const router = useRouter()

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const sw = navigator.serviceWorker

    function onMessage(event: MessageEvent) {
      const data = event.data as { type?: string; url?: string } | null
      if (data?.type !== 'whizzky:navigate') return
      const path = pushTargetPath(data.url, window.location.origin)
      sw.controller?.postMessage({ type: 'whizzky:navigated' })
      if (!path) return
      const current = window.location.pathname + window.location.search + window.location.hash
      if (path !== current) router.push(path)
    }

    function askForPending() {
      if (document.visibilityState === 'visible') sw.controller?.postMessage({ type: 'whizzky:pending?' })
    }

    sw.addEventListener('message', onMessage)
    sw.startMessages()
    document.addEventListener('visibilitychange', askForPending)
    askForPending()

    // Neue Fassung des Service Workers zügig holen (er wird nie zwischengespeichert).
    sw.getRegistration('/')
      .then((r) => r?.update())
      .catch(() => {})

    return () => {
      sw.removeEventListener('message', onMessage)
      document.removeEventListener('visibilitychange', askForPending)
    }
  }, [router])

  return null
}
