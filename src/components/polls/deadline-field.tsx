'use client'

import { X } from 'lucide-react'

import { EventDateField } from '@/components/admin/event-date-field'
import { Button } from '@/components/ui/button'

interface DeadlineFieldProps {
  /** `yyyy-MM-dd` oder '' (keine Frist) */
  value: string
  onChange: (value: string) => void
  id?: string
}

/** Optionale Frist: bestehendes Datumsfeld plus „Frist entfernen“. */
export function DeadlineField({ value, onChange, id }: DeadlineFieldProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1">
        <EventDateField id={id} value={value} onChange={onChange} />
      </div>
      {value ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0"
          onClick={() => onChange('')}
          aria-label="Frist entfernen"
        >
          <X />
        </Button>
      ) : null}
    </div>
  )
}
