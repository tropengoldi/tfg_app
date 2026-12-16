import type { Metadata } from 'next'
import Link from 'next/link'
import { CalendarPlus } from 'lucide-react'

import { PageHeader } from '@/components/layout/page-header'
import { PollListSection } from '@/components/polls/poll-list'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { requireUser } from '@/lib/auth'
import { getDatePollOverview } from '@/lib/queries/date-polls'

export const metadata: Metadata = { title: 'Termine' }

export default async function TerminePage() {
  const { userId } = await requireUser()
  const { open, done } = await getDatePollOverview(userId)

  return (
    <>
      <PageHeader title="Termine" description="Findet gemeinsam den nächsten Abend." />

      <Button asChild className="mb-6 min-h-11 w-full">
        <Link href="/termine/neu">
          <CalendarPlus aria-hidden />
          Neue Abstimmung
        </Link>
      </Button>

      {open.length === 0 && done.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Noch keine Terminabstimmung. Starte die erste mit „Neue Abstimmung“ – ganz ohne WhatsApp-Hin-und-Her.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <PollListSection title="Offen" polls={open} empty="Gerade läuft keine Abstimmung." />
          {done.length > 0 ? <PollListSection title="Abgeschlossen & abgebrochen" polls={done} /> : null}
        </div>
      )}
    </>
  )
}
