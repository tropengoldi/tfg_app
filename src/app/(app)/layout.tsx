import { AppShell } from '@/components/layout/app-shell'
import { PushNavigationListener } from '@/components/push/push-navigation-listener'
import { requireUser } from '@/lib/auth'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser()
  return (
    <AppShell role={profile.role}>
      {/* PROJ-17: Antippen eines Pushs bei offener App → Zielseite (iOS) */}
      <PushNavigationListener />
      {children}
    </AppShell>
  )
}
