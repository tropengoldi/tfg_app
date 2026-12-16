'use client'

import { CalendarCheck, ChevronDown, Star } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ANSWER_LABELS, formatPollDay, type DatePollAnswer, type DaySummary } from '@/lib/date-polls'
import { cn } from '@/lib/utils'

const ANSWERS: DatePollAnswer[] = ['yes', 'maybe', 'no']

const SELECTED_CLASS: Record<DatePollAnswer, string> = {
  yes: 'border-success bg-success text-success-foreground hover:bg-success/90',
  maybe: 'border-primary bg-primary text-primary-foreground hover:bg-primary/90',
  no: 'border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90',
}

const ANSWER_TEXT_CLASS: Record<DatePollAnswer, string> = {
  yes: 'text-success',
  maybe: 'text-primary',
  no: 'text-destructive',
}

interface PollDayCardProps {
  summary: DaySummary
  /** aktuelle (ggf. noch ungespeicherte) eigene Antwort */
  answer: DatePollAnswer | null
  /** darf hier abgestimmt werden (eingeladen, offen, Tag nicht vergangen) */
  canVote: boolean
  /** „Bester Tag“ nur, solange die Abstimmung offen ist */
  showBest: boolean
  /** festgelegter Termin (abgeschlossene Abstimmung) */
  isFinal: boolean
  onAnswer: (answer: DatePollAnswer | null) => void
}

export function PollDayCard({ summary, answer, canVote, showBest, isFinal, onAnswer }: PollDayCardProps) {
  const dayLabel = formatPollDay(summary.day)
  const answered = summary.voters.filter((v) => v.answer !== null).length

  return (
    <Card
      className={cn(
        summary.isPast && !isFinal && 'opacity-60',
        ((showBest && summary.isBest) || isFinal) && 'border-primary',
      )}
    >
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="font-display text-lg">{dayLabel}</h3>
          {isFinal ? (
            <Badge className="gap-1">
              <CalendarCheck className="h-3 w-3" aria-hidden />
              Termin
            </Badge>
          ) : showBest && summary.isBest ? (
            <Badge className="gap-1">
              <Star className="h-3 w-3" aria-hidden />
              Bester Tag
            </Badge>
          ) : null}
          {summary.isNewForMe ? <Badge variant="secondary">Neu – noch offen</Badge> : null}
          {summary.isPast ? <Badge variant="outline">vorbei</Badge> : null}
          <p className="ml-auto text-sm tabular-nums text-muted-foreground">
            <span className="text-success">{summary.yes} Ja</span>
            {' · '}
            <span className="text-primary">{summary.maybe} Wenn nötig</span>
          </p>
        </div>

        {canVote ? (
          <div role="group" aria-label={`Deine Antwort für ${dayLabel}`} className="grid grid-cols-3 gap-2">
            {ANSWERS.map((a) => {
              const selected = answer === a
              return (
                <Button
                  key={a}
                  type="button"
                  variant="outline"
                  aria-pressed={selected}
                  className={cn('min-h-11 px-1 text-sm', selected && SELECTED_CLASS[a])}
                  // nochmal antippen nimmt die Antwort zurück
                  onClick={() => onAnswer(selected ? null : a)}
                >
                  {ANSWER_LABELS[a]}
                </Button>
              )
            })}
          </div>
        ) : null}

        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              className="group min-h-11 w-full justify-between px-2 text-sm font-normal text-muted-foreground"
            >
              Wer kann? ({answered} von {summary.voters.length} geantwortet)
              <ChevronDown className="transition-transform group-data-[state=open]:rotate-180" aria-hidden />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="divide-y divide-border rounded-md border border-border text-sm">
              {summary.voters.map((v) => (
                <li key={v.profileId} className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className={cn(!v.isActive && 'text-muted-foreground')}>
                    {v.name}
                    {!v.isActive ? <span className="ml-1 text-xs">(inaktiv)</span> : null}
                  </span>
                  <span className={v.answer ? ANSWER_TEXT_CLASS[v.answer] : 'text-muted-foreground'}>
                    {v.answer ? ANSWER_LABELS[v.answer] : 'keine Angabe'}
                  </span>
                </li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  )
}
