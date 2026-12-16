import Link from 'next/link'

import { PageHeader } from '@/components/layout/page-header'
import { Card, CardContent } from '@/components/ui/card'

export default function NotFound() {
  return (
    <>
      <PageHeader title="Nicht gefunden" />
      <Card>
        <CardContent className="flex flex-col items-start gap-3 pt-6 text-sm text-muted-foreground">
          <p>Diese Terminabstimmung gibt es nicht (mehr), oder du bist nicht eingeladen.</p>
          <Link href="/termine" className="font-medium text-primary hover:underline">
            Zu den Terminen
          </Link>
        </CardContent>
      </Card>
    </>
  )
}
