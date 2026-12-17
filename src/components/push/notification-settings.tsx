'use client'

import { useEffect, useState, useTransition } from 'react'
import { BellRing, Share } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  checkPushSubscriptionAction,
  deletePushSubscriptionAction,
  savePushSubscriptionAction,
  sendTestPushAction,
} from '@/lib/actions/push'
import { currentEnvironmentFacts, currentSubscription, detectPushEnvironment, subscribeDevice } from '@/lib/push-client'

/**
 * PROJ-17 · Profil-Bereich „Benachrichtigungen“: Push pro Gerät ein-/ausschalten,
 * Testknopf, Anleitung fürs iPhone im Browser, Hinweis bei abgelehnter Erlaubnis.
 * `publicKey` kommt zur Laufzeit vom Server; ohne ihn ist Push nicht verfügbar.
 */

type Status = 'loading' | 'unsupported' | 'ios-browser' | 'denied' | 'off' | 'on'

const SWITCH_ID = 'push-this-device'
const NETWORK_ERROR = 'Keine Verbindung. Bitte versuch es gleich noch einmal.'

async function detectStatus(publicKey: string | null): Promise<Status> {
  if (!publicKey) return 'unsupported'
  const env = detectPushEnvironment(currentEnvironmentFacts())
  if (env !== 'supported') return env
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted') return 'off'

  const sub = await currentSubscription()
  if (!sub) return 'off'
  const res = await checkPushSubscriptionAction({ endpoint: sub.endpoint })
  return 'ok' in res && res.registered ? 'on' : 'off'
}

export function NotificationSettings({ publicKey }: { publicKey: string | null }) {
  const [status, setStatus] = useState<Status>('loading')
  const [pending, startTransition] = useTransition()
  const [testing, startTest] = useTransition()

  useEffect(() => {
    let cancelled = false
    detectStatus(publicKey)
      .then((s) => {
        if (!cancelled) setStatus(s)
      })
      .catch(() => {
        if (!cancelled) setStatus('off')
      })
    return () => {
      cancelled = true
    }
  }, [publicKey])

  function turnOn() {
    if (!publicKey) return
    // Erlaubnis direkt im Tipp anfragen (iOS verlangt eine Nutzeraktion).
    const permission = Notification.requestPermission()
    startTransition(async () => {
      try {
        const result = await permission
        if (result !== 'granted') {
          setStatus(result === 'denied' ? 'denied' : 'off')
          return
        }
        const sub = await subscribeDevice(publicKey)
        const res = await savePushSubscriptionAction(sub.toJSON())
        if ('error' in res) {
          toast.error(res.error)
          setStatus('off')
          return
        }
        setStatus('on')
        toast.success('Push ist auf diesem Gerät eingeschaltet.')
      } catch {
        toast.error(NETWORK_ERROR)
        setStatus(await detectStatus(publicKey).catch(() => 'off' as const))
      }
    })
  }

  function turnOff() {
    startTransition(async () => {
      try {
        const sub = await currentSubscription()
        if (sub) {
          const res = await deletePushSubscriptionAction({ endpoint: sub.endpoint })
          if ('error' in res) {
            toast.error(res.error)
            return
          }
          await sub.unsubscribe().catch(() => false)
        }
        setStatus('off')
        toast.success('Push ist auf diesem Gerät ausgeschaltet.')
      } catch {
        toast.error(NETWORK_ERROR)
        setStatus(await detectStatus(publicKey).catch(() => 'on' as const))
      }
    })
  }

  function sendTest() {
    startTest(async () => {
      try {
        const res = await sendTestPushAction()
        if ('error' in res) toast.error(res.error)
        else toast.success('Testbenachrichtigung ist unterwegs.')
      } catch {
        toast.error(NETWORK_ERROR)
      }
    })
  }

  return (
    <Card id="benachrichtigungen" className="scroll-mt-20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-display text-lg">
          <BellRing className="h-5 w-5 text-primary" aria-hidden />
          Benachrichtigungen
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p className="text-muted-foreground">
          Bei neuen Nachrichten und Terminabstimmungen kommt zusätzlich zur Mail ein Hinweis aufs Handy.
        </p>

        {status === 'loading' ? (
          <p className="text-muted-foreground" role="status">
            Wird geprüft …
          </p>
        ) : null}

        {status === 'unsupported' ? <p role="status">Auf diesem Gerät nicht verfügbar.</p> : null}

        {status === 'ios-browser' ? (
          <div className="space-y-2 rounded-md border border-border p-3">
            <p className="font-medium">Erst auf den Home-Bildschirm legen</p>
            <p className="text-muted-foreground">
              Auf dem iPhone kommen Benachrichtigungen nur, wenn du Whizzky vom Home-Bildschirm öffnest. Tippe in
              Safari auf <Share className="inline h-4 w-4 align-text-bottom" aria-label="Teilen" /> und dann auf
              „Zum Home-Bildschirm“, öffne Whizzky von dort und schalte Push hier ein.
            </p>
          </div>
        ) : null}

        {status === 'denied' ? (
          <div className="space-y-2 rounded-md border border-border p-3" role="status">
            <p className="font-medium">Benachrichtigungen sind blockiert</p>
            <p className="text-muted-foreground">
              Du hast Benachrichtigungen für Whizzky abgelehnt. Erlaube sie in den Einstellungen deines Handys bzw.
              in den Website-Einstellungen des Browsers, dann kannst du Push hier einschalten.
            </p>
          </div>
        ) : null}

        {status === 'on' || status === 'off' ? (
          <>
            <div className="flex min-h-11 items-center justify-between gap-4">
              <Label htmlFor={SWITCH_ID} className="text-sm font-normal">
                Push auf diesem Gerät
              </Label>
              <Switch
                id={SWITCH_ID}
                checked={status === 'on'}
                disabled={pending}
                onCheckedChange={(next) => (next ? turnOn() : turnOff())}
              />
            </div>
            {status === 'on' ? (
              <Button type="button" variant="outline" className="w-full" disabled={testing} onClick={sendTest}>
                {testing ? 'Wird gesendet …' : 'Testbenachrichtigung senden'}
              </Button>
            ) : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
