import type { Metadata } from 'next'
import { OAuthFinalizeClient } from './OAuthFinalizeClient'
import { noIndexMetadata } from '@/lib/seo'

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: '인증 완료',
}

export default function OAuthFinalizePage() {
  return (
    <main className="relative min-h-dvh">
      <OAuthFinalizeClient />
    </main>
  )
}
