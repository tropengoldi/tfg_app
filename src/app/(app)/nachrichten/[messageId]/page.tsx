import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarClock, ChevronLeft, Reply } from 'lucide-react'

import { PageHeader } from '@/components/layout/page-header'
import { MessageBody } from '@/components/messages/message-body'
import { Card, CardContent } from '@/components/ui/card'
import { requireUser } from '@/lib/auth'
import { formatDateTime, formatEventDate } from '@/lib/dates'
import { isUuid } from '@/lib/photos/paths'
import { getReadableMessage } from '@/lib/queries/messages'

export const metadata: Metadata = { title: 'Nachricht' }

/**
 * PROJ-17 · Leseseite einer einzelnen Nachricht (Ziel des Pushs). Nur Absender
 * und Empfänger sehen sie; geantwortet wird weiterhin per Mail (PROJ-16).
 */
export default async function NachrichtPage({ params }: { params: Promise<{ messageId: string }> }) {
  const { messageId } = await params
  const { userId } = await requireUser()
  if (!isUuid(messageId)) notFound()

  const message = await getReadableMessage(messageId, userId)
  if (!message) notFound()

  return (
    <>
      <Link
        href="/"
        className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        Zur Startseite
      </Link>
      <PageHeader title={message.isOwn ? 'Deine Nachricht' : `Nachricht von ${message.senderName}`} />

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="space-y-1 text-sm text-muted-foreground">
            <p>{formatDateTime(message.createdAt)}</p>
            {message.tasting ? (
              <p className="flex items-center gap-1.5">
                <CalendarClock className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                Zum Tasting am {formatEventDate(message.tasting.eventDate)} · {message.tasting.location}
              </p>
            ) : null}
          </div>

          <MessageBody text={message.body} />

          {!message.isOwn ? (
            <p className="flex items-start gap-1.5 border-t border-border pt-4 text-sm text-muted-foreground">
              <Reply className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              Antworten per Mail an {message.senderName}: einfach auf die Mail zu dieser Nachricht antworten.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </>
  )
}
