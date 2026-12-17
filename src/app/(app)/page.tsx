import Link from 'next/link'
import { CalendarClock, CalendarDays, GlassWater, MessageSquareText, Sparkles } from 'lucide-react'

import { DashboardView } from '@/components/dashboard/dashboard-view'
import { OpenPollsCard } from '@/components/polls/open-polls-card'
import { PushHintCard } from '@/components/push/push-hint-card'
import { PageHeader } from '@/components/layout/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { requireUser } from '@/lib/auth'
import { formatEventDate } from '@/lib/dates'
import { getDashboard } from '@/lib/queries/dashboard'
import { vapidPublicKey } from '@/lib/push/config'
import { getOpenDatePollsForViewer } from '@/lib/queries/date-polls'

export default async function StartPage() {
  const { userId, profile } = await requireUser()
  const [state, openPolls] = await Promise.all([getDashboard(userId), getOpenDatePollsForViewer(userId)])

  return (
    <>
      <PageHeader title={`Hallo, ${profile.display_name}`} />

      {state.kind === 'active' ? <DashboardView data={state} /> : null}

      {state.kind === 'preview' ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 py-6">
            <p className="flex items-center gap-2 text-sm font-medium">
              <CalendarClock className="h-4 w-4 text-primary" />
              Nächster Abend: {formatEventDate(state.event.event_date)} · {state.event.location}
            </p>
            <p className="text-sm text-muted-foreground">
              Gerade läuft kein Tasting.
            </p>
            <Link
              href={`/tastings/${state.event.id}/whiskies`}
              className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent"
            >
              <GlassWater className="h-4 w-4" />
              Meine Whiskys
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {state.kind === 'none' ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <GlassWater className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Gerade läuft kein Tasting.</p>
            <Link
              href="/tastings"
              className="text-sm font-medium text-primary hover:underline"
            >
              Vergangene Tastings
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {/* PROJ-32: offene Terminabstimmungen, nur wenn man eingeladen ist */}
      <OpenPollsCard polls={openPolls} />

      {/* PROJ-17: Hinweis auf Push, solange er auf diesem Gerät nicht eingeschaltet ist */}
      <PushHintCard available={vapidPublicKey() !== null} />

      <Link
        href="/termine"
        className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <CalendarDays className="h-4 w-4" aria-hidden />
        Termine
      </Link>

      {/* Dezente Links: Release Notes (PROJ-27) und Feedback (PROJ-30). */}
      <nav aria-label="Rund um die App" className="mt-6 flex flex-col items-center">
        <Link
          href="/neuigkeiten"
          className="inline-flex min-h-11 items-center gap-1.5 text-xs text-muted-foreground hover:text-primary hover:underline"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          Was gibt&apos;s Neues in Whizzky?
        </Link>
        <Link
          href="/feedback?von=/"
          className="inline-flex min-h-11 items-center gap-1.5 text-xs text-muted-foreground hover:text-primary hover:underline"
        >
          <MessageSquareText className="h-3.5 w-3.5" aria-hidden />
          Fehler gefunden oder eine Idee?
        </Link>
      </nav>
    </>
  )
}
