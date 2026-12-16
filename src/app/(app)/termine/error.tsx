'use client'

import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <>
      <PageHeader title="Termine" />
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 text-sm text-muted-foreground">
          <p>Die Terminabstimmungen ließen sich gerade nicht laden.</p>
          <Button onClick={reset} variant="outline" className="min-h-11 w-fit">
            Erneut versuchen
          </Button>
        </CardContent>
      </Card>
    </>
  )
}
