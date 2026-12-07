import { afterEach, describe, expect, it, vi } from 'vitest'

import { appUrl } from './app-url'

describe('appUrl', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('nimmt NEXT_PUBLIC_SITE_URL statt der internen Container-Adresse', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://staging.whizzky.melhar.de')
    expect(appUrl('/login', 'http://0.0.0.0:3000/auth/abmelden').href).toBe(
      'https://staging.whizzky.melhar.de/login',
    )
  })

  it('behält Pfad und Query-Parameter', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://whizzky.melhar.de/')
    expect(appUrl('/passwort-setzen?fehler=link', 'http://0.0.0.0:3000/x').href).toBe(
      'https://whizzky.melhar.de/passwort-setzen?fehler=link',
    )
  })

  it('fällt ohne NEXT_PUBLIC_SITE_URL auf die Request-URL zurück', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '')
    expect(appUrl('/login', 'http://localhost:3000/auth/abmelden').href).toBe(
      'http://localhost:3000/login',
    )
  })
})
