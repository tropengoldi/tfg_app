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

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = targetUrl(event.notification.data && event.notification.data.url)

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of windows) {
        if (new URL(client.url).origin !== self.location.origin) continue
        try {
          const focused = await client.focus()
          if ('navigate' in focused) {
            await focused.navigate(url)
            return
          }
        } catch {
          // z. B. Fenster nicht steuerbar → unten neu öffnen
        }
        break
      }
      await self.clients.openWindow(url)
    })(),
  )
})
