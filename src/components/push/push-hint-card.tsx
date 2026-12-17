'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { BellRing, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  currentEnvironmentFacts,
  currentSubscription,
  detectPushEnvironment,
  PUSH_HINT_DISMISSED_KEY,
} from '@/lib/push-client'

/**
 * PROJ-17 · Dezenter Hinweis auf der Startseite: „Neue Nachrichten und Termine
 * direkt aufs Handy?“ Erscheint nur, wenn Push auf diesem Gerät möglich (oder
 * auf dem iPhone nach dem Ablegen auf dem Homescreen möglich) und noch nicht
 * eingeschaltet ist. Ausblenden merkt sich das Gerät.
 */

async function shouldShow(): Promise<boolean> {
  if (localStorage.getItem(PUSH_HINT_DISMISSED_KEY) === '1') return false
  const env = detectPushEnvironment(currentEnvironmentFacts())
  if (env === 'unsupported') return false
  if (env === 'ios-browser') return true
  if (Notification.permission === 'denied') return false
  return !(await currentSubscription())
}

export function PushHintCard({ available }: { available: boolean }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!available) return
    let cancelled = false
    shouldShow()
      .then((show) => {
        if (!cancelled) setVisible(show)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [available])

  if (!visible) return null

  function dismiss() {
    try {
      localStorage.setItem(PUSH_HINT_DISMISSED_KEY, '1')
    } catch {
      // privater Modus o. ä.: dann eben nur für diesen Besuch
    }
    setVisible(false)
  }

  return (
    <section aria-label="Benachrichtigungen einschalten" className="mt-4">
      <Card className="border-gold/30">
        <CardContent className="flex items-start gap-3 py-4">
          <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-medium">Neue Nachrichten und Termine direkt aufs Handy?</p>
            <Link
              href="/profil#benachrichtigungen"
              className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
            >
              Benachrichtigungen einschalten
            </Link>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-mr-2 -mt-1 h-11 w-11 shrink-0 text-muted-foreground"
            aria-label="Hinweis ausblenden"
            onClick={dismiss}
          >
            <X className="h-4 w-4" />
          </Button>
        </CardContent>
      </Card>
    </section>
  )
}
