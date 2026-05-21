import { AppShell } from './_components/AppShell'
import { getServerCurrentUser } from '@/lib/server/authSession'

export default async function ShellLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const initialUser = await getServerCurrentUser()

  return (
    <AppShell isAuthenticated={Boolean(initialUser)} initialUser={initialUser}>{children}</AppShell>
  )
}
