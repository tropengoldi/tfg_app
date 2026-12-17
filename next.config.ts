import type { NextConfig } from 'next'

/**
 * Sicherheits-Header für alle Antworten (siehe docs/production/security-headers.md).
 * CSP bleibt bewusst außen vor, bis sie gegen die App getestet ist.
 */
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'origin-when-cross-origin' },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=31536000; includeSubDomains',
  },
]

const nextConfig: NextConfig = {
  // PROJ-31: `output: 'standalone'` nur im Docker-Build (Dockerfile setzt
  // BUILD_STANDALONE=1). Lokal und in Playwright bleibt der normale Build,
  // weil "next start" mit standalone nicht richtig läuft.
  ...(process.env.BUILD_STANDALONE === '1' ? { output: 'standalone' as const } : {}),
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // PROJ-17: Service Worker nie zwischenspeichern, damit Updates sofort ankommen.
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
    ]
  },
}

export default nextConfig
