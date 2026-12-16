'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { ParticipantPicker, type PickerMember } from '@/components/admin/participant-picker'
import { DayMultiPicker } from '@/components/polls/day-multi-picker'
import { DeadlineField } from '@/components/polls/deadline-field'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createDatePollAction } from '@/lib/actions/date-polls'
import { DATE_POLL_TITLE_MAX, failedMailText } from '@/lib/date-polls'
import { createDatePollSchema } from '@/lib/schemas/date-polls'

interface PollCreateFormProps {
  /** aktive, einladbare Mitglieder inkl. der eigenen Person */
  members: PickerMember[]
  selfId: string
  today: string
  testOnly: boolean
}

type FieldErrors = Partial<Record<'title' | 'deadline' | 'days' | 'inviteeIds', string>>

const NETWORK_ERROR = 'Keine Verbindung – bitte versuch es gleich noch einmal.'

export function PollCreateForm({ members, selfId, today, testOnly }: PollCreateFormProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [title, setTitle] = useState('')
  const [deadline, setDeadline] = useState('')
  const [days, setDays] = useState<string[]>([])
  // alle aktiven Mitglieder vorausgewählt, man selbst ist gesetzt
  const [invited, setInvited] = useState<string[]>(members.map((m) => m.id))
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [error, setError] = useState<string | null>(null)

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const input = {
      title,
      deadline: deadline || null,
      days,
      inviteeIds: invited.filter((id) => id !== selfId),
    }
    const parsed = createDatePollSchema.safeParse(input)
    if (!parsed.success) {
      const next: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldErrors
        if (key && !next[key]) next[key] = issue.message
      }
      setFieldErrors(next)
      return
    }
    setFieldErrors({})

    startTransition(async () => {
      try {
        const res = await createDatePollAction(input)
        if ('error' in res) {
          setError(res.error)
          return
        }
        toast.success('Abstimmung gestartet – die Einladungen sind raus.')
        if (res.failedRecipients.length > 0) toast.warning(failedMailText(res.failedRecipients), { duration: 10000 })
        router.push(`/termine/${res.pollId}`)
      } catch {
        setError(NETWORK_ERROR)
      }
    })
  }

  const othersInvited = invited.filter((id) => id !== selfId).length

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {testOnly ? (
        <Alert>
          <AlertDescription>Du bist als Testkonto angemeldet und kannst nur andere Testkonten einladen.</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="poll-title">Titel</Label>
        <Input
          id="poll-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={DATE_POLL_TITLE_MAX}
          placeholder="z. B. Tasting im Januar"
          className="text-base"
          aria-invalid={!!fieldErrors.title}
          aria-describedby={fieldErrors.title ? 'poll-title-error' : undefined}
        />
        {fieldErrors.title ? (
          <p id="poll-title-error" className="text-sm text-destructive">
            {fieldErrors.title}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="poll-days">Mögliche Tage</Label>
        <DayMultiPicker id="poll-days" value={days} onChange={setDays} today={today} />
        {fieldErrors.days ? <p className="text-sm text-destructive">{fieldErrors.days}</p> : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="poll-deadline">
          Abstimmen bis <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <DeadlineField id="poll-deadline" value={deadline} onChange={setDeadline} />
        <p className="text-xs text-muted-foreground">Nur ein Hinweis – die Abstimmung schließt nicht von selbst.</p>
        {fieldErrors.deadline ? <p className="text-sm text-destructive">{fieldErrors.deadline}</p> : null}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">
          Eingeladen <span className="font-normal text-muted-foreground">({othersInvited} + du)</span>
        </legend>
        <ParticipantPicker
          members={members}
          value={invited}
          onChange={setInvited}
          lockedId={selfId}
          lockedLabel="(du)"
        />
        {fieldErrors.inviteeIds ? <p className="text-sm text-destructive">{fieldErrors.inviteeIds}</p> : null}
      </fieldset>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-1 bg-background/95 px-1 py-3 backdrop-blur">
        <Button type="submit" className="min-h-11 w-full" disabled={pending}>
          {pending ? 'Wird gestartet …' : 'Abstimmung starten'}
        </Button>
      </div>
    </form>
  )
}
