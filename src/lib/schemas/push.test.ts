import { describe, expect, it } from 'vitest'

import { pushEndpointInputSchema, pushSubscriptionSchema } from './push'

const valid = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
  keys: {
    p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
    auth: 'tBHItJI5svbpez7KI4CCXg',
  },
}

describe('pushSubscriptionSchema', () => {
  it('akzeptiert eine typische Browser-Anmeldung', () => {
    expect(pushSubscriptionSchema.safeParse(valid).success).toBe(true)
  })

  it('lehnt http, kaputte URLs und fehlende Schlüssel ab', () => {
    expect(pushSubscriptionSchema.safeParse({ ...valid, endpoint: 'http://push.example.com/x' }).success).toBe(false)
    expect(pushSubscriptionSchema.safeParse({ ...valid, endpoint: 'kein link' }).success).toBe(false)
    expect(pushSubscriptionSchema.safeParse({ endpoint: valid.endpoint }).success).toBe(false)
  })

  it('lehnt Schlüssel mit fremden Zeichen oder falscher Länge ab', () => {
    expect(pushSubscriptionSchema.safeParse({ ...valid, keys: { ...valid.keys, auth: 'kurz' } }).success).toBe(false)
    expect(
      pushSubscriptionSchema.safeParse({ ...valid, keys: { ...valid.keys, p256dh: '<script>alert(1)</script>xx' } })
        .success,
    ).toBe(false)
  })
})

describe('pushEndpointInputSchema', () => {
  it('nur https-Adressen bis 2048 Zeichen', () => {
    expect(pushEndpointInputSchema.safeParse({ endpoint: valid.endpoint }).success).toBe(true)
    expect(pushEndpointInputSchema.safeParse({ endpoint: `https://x.de/${'a'.repeat(2050)}` }).success).toBe(false)
  })
})
