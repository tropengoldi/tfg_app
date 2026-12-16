import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'

import { PageHeader } from '@/components/layout/page-header'
import { PollCreateForm } from '@/components/polls/poll-create-form'
import { requireUser } from '@/lib/auth'
import { berlinTodayISO } from '@/lib/date-polls'
import { getInvitableMembers } from '@/lib/queries/date-polls'

export const metadata: Metadata = { title: 'Neue Terminabstimmung' }

export default async function NeueAbstimmungPage() {
  const { userId, profile } = await requireUser()
  const testOnly = Boolean(profile.is_test)
  const members = await getInvitableMembers(testOnly)
  // Man selbst ist immer dabei (auch falls die Liste einen nicht führt).
  const withSelf = members.some((m) => m.id === userId)
    ? members
    : [{ id: userId, display_name: profile.display_name }, ...members]

  return (
    <>
      <Link
        href="/termine"
        className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        Zu den Terminen
      </Link>
      <PageHeader title="Neue Abstimmung" description="Schlag Tage vor – die Runde sagt Ja, Wenn nötig oder Nein." />
      <PollCreateForm members={withSelf} selfId={userId} today={berlinTodayISO()} testOnly={testOnly} />
    </>
  )
}
