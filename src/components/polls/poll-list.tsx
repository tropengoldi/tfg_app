import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import { formatPollDayLong } from '@/lib/date-polls'
import type { PollListItem } from '@/lib/queries/date-polls'
import { cn } from '@/lib/utils'

function statusLine(p: PollListItem): string {
  if (p.status === 'closed' && p.finalDate) return `Termin: ${formatPollDayLong(p.finalDate)}`
  if (p.status === 'cancelled') return 'Abgebrochen'
  const parts = [`${p.dayCount} Tag${p.dayCount === 1 ? '' : 'e'}`, `${p.progress.voted} von ${p.progress.total} abgestimmt`]
  if (p.deadline) parts.push(`bis ${formatPollDayLong(p.deadline)}`)
  return parts.join(' · ')
}

/** Eine Abstimmung als antippbare Zeile (Übersicht `/termine`). */
export function PollListRow({ poll }: { poll: PollListItem }) {
  return (
    <li>
      <Link
        href={`/termine/${poll.id}`}
        className="flex min-h-11 items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:bg-accent"
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="truncate font-medium">{poll.title}</p>
          <p
            className={cn(
              'text-xs text-muted-foreground',
              poll.status === 'closed' && 'text-primary',
            )}
          >
            {statusLine(poll)}
          </p>
          <p className="text-xs text-muted-foreground">von {poll.creatorName}</p>
          {poll.needsMyVote ? <p className="text-xs font-medium text-primary">Noch nicht abgestimmt</p> : null}
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  )
}

export function PollListSection({
  title,
  polls,
  empty,
}: {
  title: string
  polls: PollListItem[]
  empty?: string
}) {
  return (
    <section className="space-y-2" aria-label={title}>
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      {polls.length === 0 ? (
        empty ? (
          <Card>
            <CardContent className="py-6 text-center text-sm text-muted-foreground">{empty}</CardContent>
          </Card>
        ) : null
      ) : (
        <ul className="space-y-2">
          {polls.map((p) => (
            <PollListRow key={p.id} poll={p} />
          ))}
        </ul>
      )}
    </section>
  )
}
