import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'

import { PageHeader } from '@/components/layout/page-header'
import { PollEditor } from '@/components/polls/poll-editor'
import { requireUser } from '@/lib/auth'
import { isAdmin } from '@/lib/auth-rules'
import { isUuid } from '@/lib/photos/paths'
import { getDatePoll, getInvitableMembers } from '@/lib/queries/date-polls'

export const metadata: Metadata = { title: 'Abstimmung bearbeiten' }

export default async function AbstimmungBearbeitenPage({ params }: { params: Promise<{ pollId: string }> }) {
  const { pollId } = await params
  const { userId, profile } = await requireUser()
  if (!isUuid(pollId)) notFound()

  const poll = await getDatePoll(pollId, { id: userId, isAdmin: isAdmin(profile) })
  if (!poll) notFound()
  // Nur startende Person/Admin und nur solange offen (die DB prüft dasselbe).
  if (!poll.canManage || poll.status !== 'open') redirect(`/termine/${poll.id}`)

  const members = await getInvitableMembers(poll.isTest)

  return (
    <>
      <Link
        href={`/termine/${poll.id}`}
        className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        Zur Abstimmung
      </Link>
      <PageHeader title="Abstimmung bearbeiten" description={poll.title} />
      <PollEditor poll={poll} members={members} />
    </>
  )
}
