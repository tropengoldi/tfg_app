'use client'

import { useState } from 'react'
import { CalendarCheck, Check, ChevronDown, Star, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { ANSWER_LABELS, formatPollDay, type DatePollAnswer, type DaySummary } from '@/lib/date-polls'
import { cn } from '@/lib/utils'

const ANSWERS: DatePollAnswer[] = ['yes', 'maybe', 'no']

const SELECTED_CLASS: Record<DatePollAnswer, string> = {
  yes: 'border-success bg-success text-success-foreground hover:bg-success/90 hover:text-success-foreground',
  maybe: 'border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground',
  no: 'border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90 hover:text-destructive-foreground',
}

const ANSWER_TEXT_CLASS: Record<DatePollAnswer, string> = {
  yes: 'text-success',
  maybe: 'text-primary',
  no: 'text-destructive',
}

/** Doodle-Zeichen: ✓ = Ja, (✓) = Wenn nötig, ✗ = Nein */
export function AnswerSymbol({ answer, className }: { answer: DatePollAnswer; className?: string }) {
  if (answer === 'yes') return <Check className={cn('h-4 w-4', className)} aria-hidden />
  if (answer === 'no') return <X className={cn('h-4 w-4', className)} aria-hidden />
  return (
    <span className={cn('inline-flex items-center text-sm leading-none', className)} aria-hidden>
      (<Check className="h-3.5 w-3.5" />)
    </span>
  )
}

interface PollDayRowProps {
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

/**
 * Eine Zeile pro Tag (PROJ-32): links Datum + Summen (antippen klappt die
 * Namen auf), rechts drei Antwort-Knöpfe ✓ / (✓) / ✗ mit 44 px.
 */
export function PollDayRow({ summary, answer, canVote, showBest, isFinal, onAnswer }: PollDayRowProps) {
  const [open, setOpen] = useState(false)
  const dayLabel = formatPollDay(summary.day)
  const highlighted = isFinal || (showBest && summary.isBest)
  const namesId = `names-${summary.id}`

  return (
    <li className={cn('px-3 py-2', highlighted && 'bg-primary/10', summary.isPast && !isFinal && 'opacity-60')}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={namesId}
          className="flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex items-center gap-1.5">
            <span className="font-display text-base">{dayLabel}</span>
            {isFinal ? (
              <CalendarCheck className="h-4 w-4 text-primary" aria-label="Termin" />
            ) : showBest && summary.isBest ? (
              <Star className="h-4 w-4 fill-primary text-primary" aria-label="Bester Tag" />
            ) : null}
            <ChevronDown
              className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', open && 'rotate-180')}
              aria-hidden
            />
          </span>
          <span className="text-xs tabular-nums text-muted-foreground">
            <span className="text-success">{summary.yes} ✓</span>
            {' · '}
            <span className="text-primary">{summary.maybe} (✓)</span>
            {isFinal ? <span className="ml-1.5 font-medium text-primary">Termin</span> : null}
            {summary.isNewForMe ? <span className="ml-1.5 font-medium text-primary">neu</span> : null}
            {summary.isPast && !isFinal ? <span className="ml-1.5">vorbei</span> : null}
          </span>
        </button>

        {canVote ? (
          <div role="group" aria-label={`Deine Antwort für ${dayLabel}`} className="flex shrink-0 gap-1.5">
            {ANSWERS.map((a) => {
              const selected = answer === a
              return (
                <Button
                  key={a}
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-pressed={selected}
                  aria-label={ANSWER_LABELS[a]}
                  title={ANSWER_LABELS[a]}
                  className={cn('h-11 w-11', selected ? SELECTED_CLASS[a] : ANSWER_TEXT_CLASS[a])}
                  // nochmal antippen nimmt die Antwort zurück
                  onClick={() => onAnswer(selected ? null : a)}
                >
                  <AnswerSymbol answer={a} />
                </Button>
              )
            })}
          </div>
        ) : null}
      </div>

      {open ? (
        <ul id={namesId} aria-label={`Antworten für ${dayLabel}`} className="mt-1 space-y-0.5 pb-1 text-sm">
          {summary.voters.map((v) => (
            <li key={v.profileId} className="flex items-center justify-between gap-2 py-0.5">
              <span className={cn('truncate', !v.isActive && 'text-muted-foreground')}>
                {v.name}
                {!v.isActive ? <span className="ml-1 text-xs">(inaktiv)</span> : null}
              </span>
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 text-xs',
                  v.answer ? ANSWER_TEXT_CLASS[v.answer] : 'text-muted-foreground',
                )}
              >
                {v.answer ? <AnswerSymbol answer={v.answer} /> : null}
                {v.answer ? ANSWER_LABELS[v.answer] : 'keine Angabe'}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  )
}
