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
 * geholten Homescreen-App nicht um, meldet die offene App teils gar nicht als
 * Fenster und beendet den Service Worker sofort danach. Deshalb legt der
 * Service Worker das Ziel zuerst dauerhaft im Cache Storage ab. Die App liest
 * es beim Laden und beim Sichtbarwerden selbst aus und wechselt die Seite
 * (src/components/push/push-navigation-listener.tsx). Zusätzlich bekommt ein
 * offenes Fenster das Ziel als Nachricht; ist keins offen, öffnet ein neues.
 * Namen müssen zu PUSH_TARGET_CACHE / PUSH_TARGET_KEY in push-client.ts passen.
 */
const PUSH_TARGET_CACHE = 'whizzky-push'
const PUSH_TARGET_KEY = '/__push-target'

async function rememberTarget(url) {
  try {
    const cache = await caches.open(PUSH_TARGET_CACHE)
    await cache.put(
      PUSH_TARGET_KEY,
      new Response(JSON.stringify({ url, at: Date.now() }), { headers: { 'Content-Type': 'application/json' } }),
    )
  } catch {
    // Speicher nicht verfügbar: dann nur über Nachricht bzw. neues Fenster
  }
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = targetUrl(event.notification.data && event.notification.data.url)

  event.waitUntil(
    (async () => {
      await rememberTarget(url)
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const client = windows.find((c) => new URL(c.url).origin === self.location.origin)
      if (!client) {
        await self.clients.openWindow(url)
        return
      }
      try {
        await client.focus()
      } catch {
        // Fokus nicht erlaubt: Nachricht bzw. gemerktes Ziel greifen trotzdem
      }
      client.postMessage({ type: 'whizzky:navigate', url })
    })(),
  )
})
