'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2, UserMinus } from 'lucide-react'
import { toast } from 'sonner'

import { ParticipantPicker, type PickerMember } from '@/components/admin/participant-picker'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { DayMultiPicker } from '@/components/polls/day-multi-picker'
import { DeadlineField } from '@/components/polls/deadline-field'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  addDatePollDaysAction,
  inviteDatePollMembersAction,
  removeDatePollDayAction,
  uninviteDatePollMemberAction,
  updateDatePollAction,
} from '@/lib/actions/date-polls'
import { DATE_POLL_TITLE_MAX, failedMailText, formatPollDay } from '@/lib/date-polls'
import type { DatePollDetail } from '@/lib/queries/date-polls'

const NETWORK_ERROR = 'Keine Verbindung – bitte versuch es gleich noch einmal.'

interface PollEditorProps {
  poll: DatePollDetail
  /** aktive Mitglieder, die zur Abstimmung passen (Testkonto-Regel), inkl. schon Eingeladener */
  members: PickerMember[]
}

type Pending = { kind: 'day'; id: string; label: string; votes: number } | { kind: 'invitee'; id: string; label: string; votes: number }

export function PollEditor({ poll, members }: PollEditorProps) {
  const router = useRouter()
  const [busy, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const [title, setTitle] = useState(poll.title)
  const [deadline, setDeadline] = useState(poll.deadline ?? '')
  const [newDays, setNewDays] = useState<string[]>([])
  const invitedIds = new Set(poll.invitees.map((i) => i.profileId))
  const candidates = members.filter((m) => !invitedIds.has(m.id))
  const [toInvite, setToInvite] = useState<string[]>([])
  const [confirm, setConfirm] = useState<Pending | null>(null)

  const votesByDay = new Map<string, number>()
  const votesByPerson = new Map<string, number>()
  for (const v of poll.votes) {
    votesByDay.set(v.dayId, (votesByDay.get(v.dayId) ?? 0) + 1)
    votesByPerson.set(v.profileId, (votesByPerson.get(v.profileId) ?? 0) + 1)
  }

  function run(action: () => Promise<{ error: string } | { ok: true }>, success: string, after?: () => void) {
    setError(null)
    startTransition(async () => {
      try {
        const res = await action()
        if ('error' in res) {
          setError(res.error)
          return
        }
        toast.success(success)
        if ('failedRecipients' in res && Array.isArray(res.failedRecipients) && res.failedRecipients.length > 0) {
          toast.warning(failedMailText(res.failedRecipients as string[]), { duration: 10000 })
        }
        after?.()
        router.refresh()
      } catch {
        setError(NETWORK_ERROR)
      }
    })
  }

  function saveBasics() {
    run(
      () => updateDatePollAction({ pollId: poll.id, title, deadline: deadline || null }),
      'Titel und Frist sind gespeichert.',
    )
  }

  function addDays() {
    run(
      () => addDatePollDaysAction({ pollId: poll.id, days: newDays }),
      newDays.length === 1 ? 'Der Tag ist hinzugefügt.' : 'Die Tage sind hinzugefügt.',
      () => setNewDays([]),
    )
  }

  function invite() {
    run(
      () => inviteDatePollMembersAction({ pollId: poll.id, profileIds: toInvite }),
      toInvite.length === 1 ? 'Eingeladen – die Mail ist raus.' : 'Eingeladen – die Mails sind raus.',
      () => setToInvite([]),
    )
  }

  function remove(item: Pending) {
    run(
      () =>
        item.kind === 'day'
          ? removeDatePollDayAction({ pollId: poll.id, dayId: item.id })
          : uninviteDatePollMemberAction({ pollId: poll.id, profileId: item.id }),
      item.kind === 'day' ? `${item.label} ist entfernt.` : `${item.label} ist ausgeladen.`,
      () => setConfirm(null),
    )
  }

  function askRemove(item: Pending) {
    // Ohne Antworten geht nichts verloren → ohne Rückfrage
    if (item.votes === 0) remove(item)
    else setConfirm(item)
  }

  const basicsChanged = title.trim() !== poll.title || (deadline || null) !== poll.deadline
  const existingDays = poll.days.map((d) => d.day)

  return (
    <div className="space-y-4">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription role="alert">{error}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="font-display text-lg">Titel & Frist</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-title">Titel</Label>
            <Input
              id="edit-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={DATE_POLL_TITLE_MAX}
              className="text-base"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-deadline">
              Abstimmen bis <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <DeadlineField id="edit-deadline" value={deadline} onChange={setDeadline} />
          </div>
          <Button
            type="button"
            className="min-h-11 w-full"
            onClick={saveBasics}
            disabled={busy || !basicsChanged || title.trim().length === 0}
          >
            Speichern
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="font-display text-lg">Tage</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="divide-y divide-border rounded-lg border border-border">
            {poll.days.map((d) => {
              const votes = votesByDay.get(d.id) ?? 0
              const label = formatPollDay(d.day)
              const past = d.day < poll.today
              return (
                <li key={d.id} className="flex items-center gap-3 px-3 py-1.5">
                  <span className={past ? 'flex-1 text-muted-foreground' : 'flex-1'}>
                    {label}
                    {past ? <span className="ml-2 text-xs">vorbei</span> : null}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {votes} Antwort{votes === 1 ? '' : 'en'}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-11 w-11 text-muted-foreground hover:text-destructive"
                    onClick={() => askRemove({ kind: 'day', id: d.id, label, votes })}
                    disabled={busy || poll.days.length <= 1}
                    aria-label={`${label} entfernen`}
                  >
                    <Trash2 />
                  </Button>
                </li>
              )
            })}
          </ul>
          {poll.days.length <= 1 ? (
            <p className="text-xs text-muted-foreground">Ein Tag muss bleiben.</p>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="edit-days">Tage hinzufügen</Label>
            <DayMultiPicker
              id="edit-days"
              value={newDays}
              onChange={setNewDays}
              today={poll.today}
              existingDays={existingDays}
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 w-full"
            onClick={addDays}
            disabled={busy || newDays.length === 0}
          >
            {newDays.length === 0
              ? 'Tage hinzufügen'
              : `${newDays.length} Tag${newDays.length === 1 ? '' : 'e'} hinzufügen`}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="font-display text-lg">Eingeladen</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="divide-y divide-border rounded-lg border border-border">
            {[...poll.invitees]
              .sort((a, b) => a.name.localeCompare(b.name, 'de'))
              .map((i) => {
                const isCreator = i.profileId === poll.createdBy
                const votes = votesByPerson.get(i.profileId) ?? 0
                return (
                  <li key={i.profileId} className="flex min-h-11 items-center gap-3 px-3 py-1.5">
                    <span className={i.isActive ? 'flex-1' : 'flex-1 text-muted-foreground'}>
                      {i.name}
                      {isCreator ? <span className="ml-2 text-xs text-muted-foreground">(startet)</span> : null}
                      {!i.isActive ? <span className="ml-2 text-xs">(inaktiv)</span> : null}
                    </span>
                    {isCreator ? null : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-11 w-11 text-muted-foreground hover:text-destructive"
                        onClick={() => askRemove({ kind: 'invitee', id: i.profileId, label: i.name, votes })}
                        disabled={busy}
                        aria-label={`${i.name} ausladen`}
                      >
                        <UserMinus />
                      </Button>
                    )}
                  </li>
                )
              })}
          </ul>

          {candidates.length > 0 ? (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Weitere Mitglieder einladen</legend>
              <ParticipantPicker members={candidates} value={toInvite} onChange={setToInvite} />
              <Button
                type="button"
                variant="secondary"
                className="min-h-11 w-full"
                onClick={invite}
                disabled={busy || toInvite.length === 0}
              >
                {toInvite.length === 0 ? 'Einladen' : `${toInvite.length} einladen`}
              </Button>
            </fieldset>
          ) : (
            <p className="text-sm text-muted-foreground">Alle aktiven Mitglieder sind schon eingeladen.</p>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => {
          if (!o) setConfirm(null)
        }}
        title={confirm?.kind === 'day' ? `${confirm.label} entfernen?` : `${confirm?.label ?? ''} ausladen?`}
        description={
          confirm?.kind === 'day'
            ? `Für diesen Tag gibt es schon ${confirm.votes} Antwort${confirm.votes === 1 ? '' : 'en'} – sie gehen verloren.`
            : `${confirm?.label ?? ''} hat schon abgestimmt. Die Antworten werden gelöscht, und die Abstimmung ist für diese Person nicht mehr sichtbar.`
        }
        confirmLabel={confirm?.kind === 'day' ? 'Tag entfernen' : 'Ausladen'}
        cancelLabel="Zurück"
        destructive
        pending={busy}
        onConfirm={() => confirm && remove(confirm)}
      />
    </div>
  )
}
