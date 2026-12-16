'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { formatPollDay, type DaySummary } from '@/lib/date-polls'

interface FinalizeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** alle Tage; vergangene werden nicht angeboten */
  days: DaySummary[]
  pending: boolean
  onConfirm: (dayId: string) => void
}

/** „Termin festlegen“: Auswahl unter den zukünftigen Tagen, bester Tag vorausgewählt. */
export function FinalizeDialog({ open, onOpenChange, days, pending, onConfirm }: FinalizeDialogProps) {
  const future = days.filter((d) => !d.isPast)
  const preselect = future.find((d) => d.isBest)?.id ?? ''
  const [choice, setChoice] = useState(preselect)

  function handleOpenChange(next: boolean) {
    if (next) setChoice(preselect)
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Termin festlegen</DialogTitle>
          <DialogDescription>
            Danach ist die Abstimmung abgeschlossen. Alle Eingeladenen bekommen eine Mail mit dem Termin.
          </DialogDescription>
        </DialogHeader>

        {future.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Alle Tage liegen in der Vergangenheit – füge über „Bearbeiten“ neue Tage hinzu.
          </p>
        ) : (
          <RadioGroup value={choice} onValueChange={setChoice} aria-label="Termin" className="gap-0">
            {future.map((d) => (
              <Label
                key={d.id}
                htmlFor={`final-${d.id}`}
                className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-border py-2 font-normal last:border-b-0"
              >
                <RadioGroupItem id={`final-${d.id}`} value={d.id} />
                <span className="flex-1">
                  {formatPollDay(d.day)}
                  {d.isBest ? <span className="ml-2 text-xs text-primary">bester Tag</span> : null}
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {d.yes} Ja · {d.maybe} Wenn nötig
                </span>
              </Label>
            ))}
          </RadioGroup>
        )}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Abbrechen
          </Button>
          <Button type="button" onClick={() => onConfirm(choice)} disabled={pending || !choice}>
            {pending ? 'Wird festgelegt …' : 'Termin festlegen'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
