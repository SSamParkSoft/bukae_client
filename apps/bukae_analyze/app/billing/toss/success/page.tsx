import { redirect } from 'next/navigation'
import { TossCheckoutCallbackPage } from '@/features/billing/ui/TossCheckoutCallbackPage'
import { getServerCurrentUser } from '@/lib/server/authSession'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

function normalizeSearchParams(params: Record<string, string | string[] | undefined>) {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  ) as Record<string, string | undefined>
}

export default async function TossCheckoutSuccessPage({ searchParams }: { searchParams: SearchParams }) {
  if (!(await getServerCurrentUser())) redirect('/login')
  return <TossCheckoutCallbackPage mode="success" params={normalizeSearchParams(await searchParams)} />
}
