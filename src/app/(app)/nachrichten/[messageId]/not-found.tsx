import Link from 'next/link'

import { PageHeader } from '@/components/layout/page-header'
import { Card, CardContent } from '@/components/ui/card'

export default function NotFound() {
  return (
    <>
      <PageHeader title="Nicht gefunden" />
      <Card>
        <CardContent className="flex flex-col items-start gap-3 pt-6 text-sm text-muted-foreground">
          <p>Diese Nachricht gibt es nicht (mehr), oder sie war nicht an dich gerichtet.</p>
          <Link href="/" className="font-medium text-primary hover:underline">
            Zur Startseite
          </Link>
        </CardContent>
      </Card>
    </>
  )
}
