'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CalendarCheck, CalendarX, GlassWater, Pencil } from 'lucide-react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { TestBadge } from '@/components/common/test-badge'
import { FinalizeDialog } from '@/components/polls/finalize-dialog'
import { AnswerSymbol, PollDayRow } from '@/components/polls/poll-day-row'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  cancelDatePollAction,
  deleteDatePollAction,
  finalizeDatePollAction,
  saveDatePollVotesAction,
} from '@/lib/actions/date-polls'
import {
  allDaysPast,
  failedMailText,
  formatPollDayLong,
  pollProgress,
  summarizeDays,
  type DatePollAnswer,
} from '@/lib/date-polls'
import type { DatePollDetail } from '@/lib/queries/date-polls'

const NETWORK_ERROR = 'Keine Verbindung – bitte versuch es gleich noch einmal.'

interface PollDetailProps {
  poll: DatePollDetail
  viewerId: string
}

export function PollDetail({ poll, viewerId }: PollDetailProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [finalizeOpen, setFinalizeOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const summaries = useMemo(
    () =>
      summarizeDays({
        days: poll.days,
        invitees: poll.invitees,
        votes: poll.votes,
        viewerId,
        today: poll.today,
      }),
    [poll, viewerId],
  )
  const progress = pollProgress(poll.invitees, poll.votes)
  const isOpen = poll.status === 'open'
  const canVote = isOpen && poll.isInvited

  // Eigene Antworten im Entwurf: dayId → Antwort (null = keine Angabe).
  // `saved` merkt sich, was zuletzt erfolgreich gespeichert wurde: So bleiben
  // die Antworten nach dem Speichern stehen, bis der Neuladen-Stand da ist
  // (sonst springen sie kurz auf „leer“ zurück).
  const [draft, setDraft] = useState<Record<string, DatePollAnswer | null>>({})
  const [saved, setSaved] = useState<Record<string, DatePollAnswer | null>>({})
  const baseline = (s: { id: string; myAnswer: DatePollAnswer | null }) =>
    s.id in saved ? saved[s.id] : s.myAnswer
  const changed = summaries.filter((s) => s.id in draft && draft[s.id] !== baseline(s) && !s.isPast)
  const dirty = changed.length > 0

  function answerFor(s: { id: string; myAnswer: DatePollAnswer | null }) {
    return s.id in draft ? draft[s.id] : baseline(s)
  }

  function run(action: () => Promise<void>) {
    setError(null)
    startTransition(async () => {
      try {
        await action()
      } catch {
        setError(NETWORK_ERROR)
      }
    })
  }

  function saveVotes() {
    run(async () => {
      const votes = changed.map((s) => ({ dayId: s.id, answer: draft[s.id] }))
      const res = await saveDatePollVotesAction({ pollId: poll.id, votes })
      if ('error' in res) {
        setError(res.error)
        return
      }
      toast.success('Deine Antworten sind gespeichert.')
      setSaved((prev) => ({ ...prev, ...Object.fromEntries(votes.map((v) => [v.dayId, v.answer])) }))
      router.refresh()
    })
  }

  function finalize(dayId: string) {
    run(async () => {
      const res = await finalizeDatePollAction({ pollId: poll.id, dayId })
      if ('error' in res) {
        setError(res.error)
        setFinalizeOpen(false)
        return
      }
      setFinalizeOpen(false)
      toast.success('Der Termin steht.')
      if (res.failedRecipients.length > 0) toast.warning(failedMailText(res.failedRecipients), { duration: 10000 })
      router.refresh()
    })
  }

  function cancelPoll() {
    run(async () => {
      const res = await cancelDatePollAction({ pollId: poll.id })
      setCancelOpen(false)
      if ('error' in res) {
        setError(res.error)
        return
      }
      toast.success('Die Abstimmung ist abgebrochen.')
      if (res.failedRecipients.length > 0) toast.warning(failedMailText(res.failedRecipients), { duration: 10000 })
      router.refresh()
    })
  }

  function deletePoll() {
    run(async () => {
      const res = await deleteDatePollAction({ pollId: poll.id })
      if ('error' in res) {
        setDeleteOpen(false)
        setError(res.error)
        return
      }
      toast.success('Die Abstimmung ist gelöscht.')
      router.push('/termine')
    })
  }

  const deadlinePassed = poll.deadline !== null && poll.deadline < poll.today

  return (
    <div className="space-y-4">
      {/* Kopf */}
      <div className="space-y-1 text-sm text-muted-foreground">
        <div>
          Gestartet von {poll.creatorName}
          {poll.isTest ? <TestBadge className="ml-2" /> : null}
        </div>
        {poll.deadline && isOpen ? (
          <p className={deadlinePassed ? 'text-primary' : undefined}>
            {deadlinePassed ? 'Frist abgelaufen' : 'Abstimmen bis'} {formatPollDayLong(poll.deadline)}
          </p>
        ) : null}
        {isOpen ? (
          <p role="status">
            {progress.voted} von {progress.total} haben abgestimmt
          </p>
        ) : null}
      </div>

      {/* Ergebnis */}
      {poll.status === 'closed' && poll.finalDate ? (
        <Card className="border-primary">
          <CardContent className="flex flex-col items-start gap-3 p-4">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CalendarCheck className="h-4 w-4 text-primary" aria-hidden />
              Der Termin steht
            </p>
            <p className="font-display text-2xl">{formatPollDayLong(poll.finalDate)}</p>
            {poll.isAdmin ? (
              <Button asChild className="min-h-11">
                <Link href={`/admin/events/neu?abstimmung=${poll.id}`}>
                  <GlassWater aria-hidden />
                  Tasting anlegen
                </Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {poll.status === 'cancelled' ? (
        <Alert>
          <CalendarX className="h-4 w-4" />
          <AlertDescription>Diese Abstimmung wurde abgebrochen – der Termin findet nicht statt.</AlertDescription>
        </Alert>
      ) : null}

      {isOpen && poll.canManage && allDaysPast(poll.days, poll.today) ? (
        <Alert>
          <AlertDescription>
            Alle Tage liegen in der Vergangenheit – füge über „Bearbeiten“ neue Tage hinzu oder brich die Abstimmung
            ab.
          </AlertDescription>
        </Alert>
      ) : null}

      {canVote ? (
        <p className="text-sm text-muted-foreground">
          Tipp pro Tag deine Antwort an und speichere unten. Nochmal antippen nimmt sie zurück; Datum antippen zeigt,
          wer kann.
        </p>
      ) : null}
      {isOpen && !poll.isInvited ? (
        <p className="text-sm text-muted-foreground">Du bist zu dieser Abstimmung nicht eingeladen.</p>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {/* Tage: eine Zeile pro Tag */}
      <Card>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-3 py-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 text-success">
            <AnswerSymbol answer="yes" className="h-3.5 w-3.5" /> Ja
          </span>
          <span className="inline-flex items-center gap-1 text-primary">
            <AnswerSymbol answer="maybe" className="text-xs" /> Wenn nötig
          </span>
          <span className="inline-flex items-center gap-1 text-destructive">
            <AnswerSymbol answer="no" className="h-3.5 w-3.5" /> Nein
          </span>
        </p>
        <ul className="divide-y divide-border">
          {summaries.map((s) => (
            <PollDayRow
              key={s.id}
              summary={s}
              answer={answerFor(s)}
              canVote={canVote && !s.isPast}
              showBest={isOpen}
              isFinal={poll.status === 'closed' && poll.finalDate === s.day}
              onAnswer={(a) => setDraft((d) => ({ ...d, [s.id]: a }))}
            />
          ))}
        </ul>
      </Card>

      {/* Verwaltung */}
      {poll.canManage ? (
        <section aria-label="Abstimmung verwalten" className="space-y-2 pt-2">
          <h2 className="text-sm font-medium text-muted-foreground">Verwalten</h2>
          {isOpen ? (
            <div className="grid gap-2">
              <Button type="button" className="min-h-11" onClick={() => setFinalizeOpen(true)} disabled={pending}>
                <CalendarCheck aria-hidden />
                Termin festlegen
              </Button>
              <Button asChild variant="outline" className="min-h-11">
                <Link href={`/termine/${poll.id}/bearbeiten`}>
                  <Pencil aria-hidden />
                  Bearbeiten
                </Link>
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 text-destructive hover:text-destructive"
                onClick={() => setCancelOpen(true)}
                disabled={pending}
              >
                Abstimmung abbrechen
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 w-full text-destructive hover:text-destructive"
              onClick={() => setDeleteOpen(true)}
              disabled={pending}
            >
              Abstimmung löschen
            </Button>
          )}
        </section>
      ) : null}

      {/* Speichern-Leiste über der Navigation */}
      {canVote ? (
        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-1 bg-background/95 px-1 py-3 backdrop-blur">
          <Button type="button" className="min-h-11 w-full" onClick={saveVotes} disabled={!dirty || pending}>
            {pending && dirty
              ? 'Wird gespeichert …'
              : dirty
                ? `Antworten speichern (${changed.length})`
                : 'Alles gespeichert'}
          </Button>
        </div>
      ) : null}

      <FinalizeDialog
        open={finalizeOpen}
        onOpenChange={setFinalizeOpen}
        days={summaries}
        pending={pending}
        onConfirm={finalize}
      />
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Abstimmung abbrechen?"
        description="Danach kann niemand mehr abstimmen. Alle Eingeladenen bekommen eine kurze Mail, dass der Termin nicht stattfindet."
        confirmLabel="Abstimmung abbrechen"
        cancelLabel="Zurück"
        destructive
        pending={pending}
        onConfirm={cancelPoll}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Abstimmung löschen?"
        description="Die Abstimmung verschwindet samt aller Antworten. Das lässt sich nicht rückgängig machen."
        confirmLabel="Löschen"
        cancelLabel="Zurück"
        destructive
        pending={pending}
        onConfirm={deletePoll}
      />
    </div>
  )
}
