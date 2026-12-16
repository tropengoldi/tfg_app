'use client'

import { parseISO } from 'date-fns'
import { X } from 'lucide-react'
import { de } from 'react-day-picker/locale'

import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { toISODate } from '@/lib/dates'
import { DATE_POLL_MAX_DAYS, formatPollDay } from '@/lib/date-polls'

interface DayMultiPickerProps {
  /** gewählte Tage als `yyyy-MM-dd` */
  value: string[]
  onChange: (days: string[]) => void
  /** heute (Europe/Berlin) als `yyyy-MM-dd`; davor ist nichts wählbar */
  today: string
  /** schon vorhandene Tage (Bearbeiten): im Kalender markiert, nicht erneut wählbar */
  existingDays?: string[]
  /** Obergrenze inkl. vorhandener Tage */
  max?: number
  id?: string
}

/**
 * PROJ-32 · Date Picker für die Terminabstimmung: Monatskalender, Antippen
 * wählt einen Tag aus bzw. ab. Darunter die gewählten Tage chronologisch,
 * jeweils einzeln entfernbar. Tippflächen 44 px (7 × 44 px passen auf 375 px).
 */
export function DayMultiPicker({
  value,
  onChange,
  today,
  existingDays = [],
  max = DATE_POLL_MAX_DAYS,
  id,
}: DayMultiPickerProps) {
  const todayDate = parseISO(today)
  const selected = value.map((d) => parseISO(d))
  const existing = existingDays.map((d) => parseISO(d))
  const remaining = max - existingDays.length - value.length
  const atLimit = remaining <= 0
  const sorted = [...value].sort()

  function handleSelect(days: Date[] | undefined) {
    const next = [...new Set((days ?? []).map(toISODate))].filter((d) => !existingDays.includes(d))
    // Über die Obergrenze hinaus wird nichts hinzugefügt (Abwählen bleibt möglich).
    if (next.length > value.length && existingDays.length + next.length > max) return
    onChange(next.sort())
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-center rounded-lg border border-border">
        <Calendar
          id={id}
          mode="multiple"
          locale={de}
          selected={selected}
          onSelect={handleSelect}
          defaultMonth={selected[0] ?? existing[0] ?? todayDate}
          disabled={[{ before: todayDate }, ...existing]}
          modifiers={{ existing }}
          modifiersClassNames={{
            existing: 'rounded-md bg-secondary text-secondary-foreground opacity-100 [&_button]:line-through',
          }}
          className="[--cell-size:2.75rem]"
        />
      </div>

      <p
        className={atLimit ? 'text-sm text-primary' : 'text-xs text-muted-foreground'}
        role={atLimit ? 'status' : undefined}
      >
        {atLimit
          ? `Höchstens ${max} Tage pro Abstimmung – mehr geht nicht.`
          : existingDays.length > 0
            ? `Durchgestrichen: schon in der Abstimmung. Noch ${remaining} Tag${remaining === 1 ? '' : 'e'} möglich.`
            : `Tage antippen, um sie aus- oder abzuwählen (höchstens ${max}).`}
      </p>

      {sorted.length > 0 ? (
        <ul aria-label="Gewählte Tage" className="flex flex-wrap gap-2">
          {sorted.map((d) => (
            <li key={d}>
              <Button
                type="button"
                variant="secondary"
                className="min-h-11 gap-1.5 pr-2.5"
                onClick={() => onChange(value.filter((x) => x !== d))}
                aria-label={`${formatPollDay(d)} entfernen`}
              >
                {formatPollDay(d)}
                <X className="text-muted-foreground" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
