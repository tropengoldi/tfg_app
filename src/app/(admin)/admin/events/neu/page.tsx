import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'

import { EventForm } from '@/components/admin/event-form'
import { PageHeader } from '@/components/layout/page-header'
import { requireAdmin } from '@/lib/auth'
import { isUuid } from '@/lib/photos/paths'
import { getMembers } from '@/lib/queries/admin'
import { getDatePollPrefill } from '@/lib/queries/date-polls'
import type { EventFormInput } from '@/lib/schemas/admin-events'

export const metadata: Metadata = { title: 'Tasting anlegen' }

export default async function NeuesEventPage({
  searchParams,
}: {
  searchParams: Promise<{ abstimmung?: string | string[] }>
}) {
  await requireAdmin()
  const { abstimmung } = await searchParams
  const pollId = typeof abstimmung === 'string' && isUuid(abstimmung) ? abstimmung : null
  // PROJ-32: aus einer abgeschlossenen Terminabstimmung vorbefüllen (Datum + Zusagen)
  const [members, prefill] = await Promise.all([
    getMembers(),
    pollId ? getDatePollPrefill(pollId) : Promise.resolve(null),
  ])
  const active = members
    .filter((m) => m.is_active)
    .map((m) => ({ id: m.id, display_name: m.display_name, is_test: m.is_test }))

  const activeIds = new Set(active.map((m) => m.id))
  const defaultValues: EventFormInput = {
    eventDate: prefill?.eventDate ?? '',
    location: '',
    hostId: '',
    participantIds: (prefill?.participantIds ?? []).filter((id) => activeIds.has(id)),
    helperId: '',
    maxWhiskies: '',
    theme: '',
    ratingStep: '1',
  }

  return (
    <>
      <Link
        href="/admin/events"
        className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        Zur Liste
      </Link>
      <PageHeader title="Tasting anlegen" />
      {prefill ? (
        <p role="status" className="mb-4 text-sm text-muted-foreground">
          Datum und Teilnehmer kommen aus der Terminabstimmung (alle mit „Ja“ oder „Wenn nötig“). Gastgeber und Ort
          fehlen noch.
        </p>
      ) : null}
      <EventForm mode="create" members={active} defaultValues={defaultValues} />
    </>
  )
}
