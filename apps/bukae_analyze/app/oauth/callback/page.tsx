import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { noIndexMetadata } from '@/lib/seo'

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: '인증 처리',
}

export default async function OAuthCallbackPage() {
  redirect('/oauth/finalize')
}
