/**
 * PROJ-17 · Web-Push-Konfiguration aus den Server-Variablen.
 * Ohne vollständige Variablen ist Push „nicht verfügbar“: Das Profil zeigt das an,
 * der Versand tut nichts, die App läuft normal weiter.
 *
 * Der öffentliche Schlüssel geht zur Laufzeit an den Browser (Server-Komponente →
 * Prop), deshalb keine NEXT_PUBLIC_-Variable und keine Änderung am Docker-Build.
 */

export interface VapidConfig {
  publicKey: string
  privateKey: string
  subject: string
}

export function vapidConfig(): VapidConfig | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim()
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim()
  const subject = process.env.VAPID_SUBJECT?.trim()
  if (!publicKey || !privateKey || !subject) return null
  return { publicKey, privateKey, subject }
}

/** Öffentlicher Schlüssel für den Browser, oder null wenn Push nicht eingerichtet ist. */
export function vapidPublicKey(): string | null {
  return vapidConfig()?.publicKey ?? null
}

/** Nur für E2E: 1 = nichts verschicken (setzt playwright.config.ts). */
export function pushDryRun(): boolean {
  return process.env.PUSH_DRY_RUN === '1'
}

/** Name des Cookies, das sich die Zustelladresse dieses Geräts für das Abmelden merkt. */
export const PUSH_ENDPOINT_COOKIE = 'whizzky_push_endpoint'
