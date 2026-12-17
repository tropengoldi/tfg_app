/*
 * PROJ-17 · Whizzky Service Worker — nur für Push-Benachrichtigungen.
 *
 * Bewusst KEIN Offline-Caching (PRD-Non-Goal) und kein fetch-Handler:
 * Seiten kommen immer frisch vom Server. Zwei Aufgaben:
 *   1. push              → Benachrichtigung anzeigen (Titel, Text, Ziel, Kennzeichen)
 *   2. notificationclick → offenes Whizzky-Fenster nach vorn holen und auf die
 *                          Zielseite schicken, sonst ein neues öffnen
 * Inhalt kommt vom Server als JSON: { title, body, url, tag } (src/lib/push-content.ts).
 */

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }

  const title = typeof data.title === 'string' && data.title ? data.title : 'Whizzky'
  const options = {
    body: typeof data.body === 'string' ? data.body : '',
    icon: '/icon-192.png',
    data: { url: typeof data.url === 'string' ? data.url : '/' },
  }
  if (typeof data.tag === 'string' && data.tag) {
    options.tag = data.tag
    options.renotify = true
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

/** Nur Pfade der eigenen App öffnen, nie fremde Adressen. */
function targetUrl(raw) {
  try {
    const url = new URL(raw || '/', self.location.origin)
    if (url.origin === self.location.origin) return url.href
  } catch {
    // ungültig → Startseite
  }
  return new URL('/', self.location.origin).href
}

/*
 * Antippen: iOS setzt WindowClient.navigate() bei einer aus dem Hintergrund
 * geholten Homescreen-App nicht zuverlässig um. Deshalb schickt der Service
 * Worker dem Fenster das Ziel als Nachricht, und die App wechselt selbst die
 * Seite (src/components/push/push-navigation-listener.tsx). Lädt iOS die
 * Seite beim Aufwecken neu und die Nachricht geht verloren, fragt die App beim
 * Sichtbarwerden nach: Das Ziel bleibt dafür 60 Sekunden gemerkt.
 */
const PENDING_MS = 60_000
let pending = null // { url, at }

function takePending() {
  const p = pending
  pending = null
  return p && Date.now() - p.at < PENDING_MS ? p.url : null
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = targetUrl(event.notification.data && event.notification.data.url)

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const client = windows.find((c) => new URL(c.url).origin === self.location.origin)
      if (!client) {
        pending = null
        await self.clients.openWindow(url)
        return
      }
      pending = { url, at: Date.now() }
      try {
        await client.focus()
      } catch {
        // Fokus nicht erlaubt: die Nachricht kommt trotzdem an
      }
      client.postMessage({ type: 'whizzky:navigate', url })
    })(),
  )
})

self.addEventListener('message', (event) => {
  const data = event.data || {}
  if (data.type === 'whizzky:navigated') {
    pending = null
  } else if (data.type === 'whizzky:pending?' && event.source) {
    const url = takePending()
    if (url) event.source.postMessage({ type: 'whizzky:navigate', url })
  }
})
