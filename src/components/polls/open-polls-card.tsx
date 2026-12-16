import Link from 'next/link'
import { CalendarDays, ChevronRight } from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { PollListItem } from '@/lib/queries/date-polls'

/**
 * Startseite (PROJ-32): offene Terminabstimmungen, zu denen man eingeladen
 * ist. Erscheint nur, wenn es welche gibt. Bewusst ohne Test-Abzeichen
 * (PROJ-26 BUG-2: keine Abzeichen auf dem Dashboard).
 */
export function OpenPollsCard({ polls }: { polls: PollListItem[] }) {
  if (polls.length === 0) return null

  return (
    <section aria-label="Offene Terminabstimmungen" className="mt-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 font-display text-lg">
            <CalendarDays className="h-5 w-5 text-primary" aria-hidden />
            Offene Terminabstimmungen
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <ul className="divide-y divide-border">
            {polls.map((p) => (
              <li key={p.id}>
                <Link href={`/termine/${p.id}`} className="flex min-h-11 items-center gap-3 py-2 hover:text-primary">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{p.title}</span>
                    <span
                      className={p.needsMyVote ? 'text-xs font-medium text-primary' : 'text-xs text-muted-foreground'}
                    >
                      {p.needsMyVote ? 'Noch nicht abgestimmt' : `${p.progress.voted} von ${p.progress.total} abgestimmt`}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  )
}
