import { safeInternalPath } from '@/lib/safe-redirect'

/**
 * PROJ-17 · Links im Text einer Nachricht erkennen (reine Funktion, unit-getestet).
 * Der Text wird nie als HTML eingefügt; die Leseseite rendert die Teile einzeln.
 *   - Links auf die eigene App-Adresse → `internal` mit App-Pfad (öffnet in Whizzky)
 *   - alle anderen http(s)-Links       → `external` (neuer Tab)
 */

export type MessageSegment =
  | { type: 'text'; value: string }
  | { type: 'internal'; href: string; label: string }
  | { type: 'external'; href: string; label: string }

/** Adressen, unter denen Whizzky läuft bzw. lief (die alte Vercel-Adresse leitet weiter). */
const KNOWN_APP_HOSTS = ['whizzky.melhar.de', 'staging.whizzky.melhar.de', 'tfg-app-self.vercel.app']

export function appHosts(siteUrl: string | undefined = process.env.NEXT_PUBLIC_SITE_URL): string[] {
  const hosts = new Set(KNOWN_APP_HOSTS)
  if (siteUrl) {
    try {
      hosts.add(new URL(siteUrl).host.toLowerCase())
    } catch {
      // ungültige Variable: nur die bekannten Adressen
    }
  }
  return [...hosts]
}

const URL_PATTERN = /https?:\/\/[^\s<>"]+/gi
// Satzzeichen direkt hinter einem Link gehören meist nicht dazu.
const TRAILING = /[.,;:!?)\]}'"»“”‘’]+$/

export function splitMessageLinks(text: string, hosts: string[] = appHosts()): MessageSegment[] {
  const segments: MessageSegment[] = []
  const known = new Set(hosts.map((h) => h.toLowerCase()))
  let last = 0

  const pushText = (value: string) => {
    if (!value) return
    const prev = segments[segments.length - 1]
    if (prev?.type === 'text') prev.value += value
    else segments.push({ type: 'text', value })
  }

  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0
    let raw = match[0]
    const trail = raw.match(TRAILING)?.[0] ?? ''
    if (trail) raw = raw.slice(0, raw.length - trail.length)

    pushText(text.slice(last, start))
    last = start + raw.length

    let url: URL
    try {
      url = new URL(raw)
    } catch {
      pushText(raw)
      continue
    }

    if (known.has(url.host.toLowerCase())) {
      const path = safeInternalPath(`${url.pathname}${url.search}${url.hash}`)
      segments.push({ type: 'internal', href: path, label: raw })
    } else {
      segments.push({ type: 'external', href: url.href, label: raw })
    }
  }

  pushText(text.slice(last))
  return segments
}
