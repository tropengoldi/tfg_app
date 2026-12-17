/**
 * PROJ-17 · Web Push im Browser: Geräte-Erkennung (rein, unit-getestet) und
 * dünne Helfer um Service Worker und PushManager. Nur in Client-Komponenten
 * verwenden.
 */

export type PushEnvironment =
  /** Push geht auf diesem Gerät */
  | 'supported'
  /** iPhone/iPad im normalen Browser: geht erst, wenn Whizzky vom Homescreen geöffnet wird */
  | 'ios-browser'
  /** Browser kann kein Web Push (oder iOS älter als 16.4) */
  | 'unsupported'

export interface EnvironmentFacts {
  userAgent: string
  /** navigator.platform, für iPads, die sich als Mac ausgeben */
  platform: string
  maxTouchPoints: number
  /** vom Homescreen geöffnet (display-mode standalone bzw. navigator.standalone) */
  standalone: boolean
  /** Service Worker + PushManager + Notification vorhanden */
  hasPushApi: boolean
}

export function isIos(f: Pick<EnvironmentFacts, 'userAgent' | 'platform' | 'maxTouchPoints'>): boolean {
  if (/iPhone|iPad|iPod/i.test(f.userAgent)) return true
  // iPadOS 13+ meldet sich als Mac, hat aber einen Touchscreen
  return f.platform === 'MacIntel' && f.maxTouchPoints > 1
}

export function detectPushEnvironment(f: EnvironmentFacts): PushEnvironment {
  if (isIos(f) && !f.standalone) return 'ios-browser'
  return f.hasPushApi ? 'supported' : 'unsupported'
}

/** Liest die Fakten aus dem echten Browser. */
export function currentEnvironmentFacts(): EnvironmentFacts {
  const nav = navigator as Navigator & { standalone?: boolean }
  return {
    userAgent: nav.userAgent,
    platform: nav.platform ?? '',
    maxTouchPoints: nav.maxTouchPoints ?? 0,
    standalone: nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true,
    hasPushApi: 'serviceWorker' in nav && 'PushManager' in window && 'Notification' in window,
  }
}

/** VAPID-Schlüssel (base64url) → Bytes für `applicationServerKey`. */
export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value + '='.repeat((4 - (value.length % 4)) % 4)
  const binary = atob(padded.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = new Uint8Array(new ArrayBuffer(binary.length))
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function sameKey(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return false
  const x = new Uint8Array(a)
  if (x.length !== b.length) return false
  return x.every((v, i) => v === b[i])
}

export const SERVICE_WORKER_URL = '/sw.js'

/** Bestehende Zustelladresse dieses Geräts, ohne etwas anzulegen. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration('/')
  if (!registration) return null
  return registration.pushManager.getSubscription()
}

/**
 * Service Worker anmelden und eine Zustelladresse erzeugen (Erlaubnis muss
 * vorher erteilt sein). Passt eine vorhandene Adresse nicht mehr zum Schlüssel
 * des Servers (Schlüsselwechsel), wird sie ersetzt.
 */
export async function subscribeDevice(publicKey: string): Promise<PushSubscription> {
  await navigator.serviceWorker.register(SERVICE_WORKER_URL, { scope: '/' })
  const registration = await navigator.serviceWorker.ready
  const key = base64UrlToBytes(publicKey)

  const existing = await registration.pushManager.getSubscription()
  if (existing) {
    if (sameKey(existing.options.applicationServerKey, key)) return existing
    await existing.unsubscribe()
  }
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
}

/**
 * Ziel einer Push-Navigation aus dem Service Worker → App-Pfad, nur für die
 * eigene Adresse (Schutz gegen fremde Ziele), sonst null.
 */
export function pushTargetPath(url: unknown, origin: string): string | null {
  if (typeof url !== 'string') return null
  try {
    const u = new URL(url, origin)
    if (u.origin !== origin) return null
    const path = `${u.pathname}${u.search}${u.hash}`
    return path.startsWith('/') && !path.startsWith('//') ? path : null
  } catch {
    return null
  }
}

/** Ablage des Push-Ziels im Cache Storage (muss zu public/sw.js passen). */
export const PUSH_TARGET_CACHE = 'whizzky-push'
export const PUSH_TARGET_KEY = '/__push-target'
/** Ältere gemerkte Ziele werden verworfen (z. B. Push angetippt, App aber nie sichtbar geworden). */
export const PUSH_TARGET_MAX_AGE_MS = 2 * 60 * 1000

/** Liest und löscht das vom Service Worker gemerkte Ziel; null, wenn keins oder zu alt. */
export async function takeRememberedPushTarget(now = Date.now()): Promise<string | null> {
  if (typeof caches === 'undefined') return null
  const cache = await caches.open(PUSH_TARGET_CACHE)
  const res = await cache.match(PUSH_TARGET_KEY)
  if (!res) return null
  await cache.delete(PUSH_TARGET_KEY)
  const data = (await res.json().catch(() => null)) as { url?: unknown; at?: unknown } | null
  if (!data || typeof data.at !== 'number' || now - data.at > PUSH_TARGET_MAX_AGE_MS) return null
  return typeof data.url === 'string' ? data.url : null
}

/** Ausblende-Merker für den Startseiten-Hinweis (pro Gerät). */
export const PUSH_HINT_DISMISSED_KEY = 'whizzky.pushHintDismissed'
