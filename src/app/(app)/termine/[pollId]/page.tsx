import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'

import { PageHeader } from '@/components/layout/page-header'
import { PollDetail } from '@/components/polls/poll-detail'
import { requireUser } from '@/lib/auth'
import { isAdmin } from '@/lib/auth-rules'
import { isUuid } from '@/lib/photos/paths'
import { getDatePoll } from '@/lib/queries/date-polls'

export const metadata: Metadata = { title: 'Terminabstimmung' }

export default async function AbstimmungPage({ params }: { params: Promise<{ pollId: string }> }) {
  const { pollId } = await params
  const { userId, profile } = await requireUser()
  if (!isUuid(pollId)) notFound()

  const poll = await getDatePoll(pollId, { id: userId, isAdmin: isAdmin(profile) })
  if (!poll) notFound()

  return (
    <>
      <Link
        href="/termine"
        className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        Zu den Terminen
      </Link>
      <PageHeader title={poll.title} />
      <PollDetail poll={poll} viewerId={userId} />
    </>
  )
}
