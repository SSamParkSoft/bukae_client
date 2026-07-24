import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { PricingPage } from '@/features/pricing/ui/PricingPage'
import { getServerCurrentUser } from '@/lib/server/authSession'
import { noIndexMetadata } from '@/lib/seo'

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: '요금제',
}

export default async function PricingRoutePage() {
  const currentUser = await getServerCurrentUser()

  if (!currentUser) {
    redirect('/login')
  }

  return <PricingPage />
}
