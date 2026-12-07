/**
 * Absolute URL für Weiterleitungen aus Route-Handlern.
 *
 * Hinter einem Reverse-Proxy (eigener Server, PROJ-31) kennt der Next-Container
 * seine öffentliche Adresse nicht: `request.url` enthält dort die interne
 * Adresse (`http://0.0.0.0:3000`). Deshalb ist die feste, konfigurierte
 * NEXT_PUBLIC_SITE_URL die Basis. Bewusst nicht der Host-Header, der ließe sich
 * von außen fälschen (Host-Header-Poisoning).
 * Ohne NEXT_PUBLIC_SITE_URL bleibt es beim bisherigen Verhalten.
 */
export function appUrl(path: string, requestUrl: string): URL {
  const site = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '')
  return new URL(path, site || requestUrl)
}
