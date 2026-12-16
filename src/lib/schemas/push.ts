import { z } from 'zod'

/**
 * PROJ-17 · Eingaben rund um Web Push. Gleiche Grenzen wie die Datenbank
 * (`save_push_subscription`, TS045).
 */
const INVALID = 'Die Geräte-Anmeldung für Benachrichtigungen ist ungültig.'

// base64url, wie der Browser die Schlüssel liefert
const base64url = /^[A-Za-z0-9_-]+=*$/

export const pushEndpointSchema = z
  .string({ message: INVALID })
  .min(12, INVALID)
  .max(2048, INVALID)
  .refine((v) => {
    try {
      return new URL(v).protocol === 'https:'
    } catch {
      return false
    }
  }, INVALID)

export const pushSubscriptionSchema = z.object({
  endpoint: pushEndpointSchema,
  keys: z.object({
    p256dh: z.string({ message: INVALID }).min(20, INVALID).max(200, INVALID).regex(base64url, INVALID),
    auth: z.string({ message: INVALID }).min(8, INVALID).max(100, INVALID).regex(base64url, INVALID),
  }),
})

export type PushSubscriptionInput = z.input<typeof pushSubscriptionSchema>

export const pushEndpointInputSchema = z.object({ endpoint: pushEndpointSchema })
