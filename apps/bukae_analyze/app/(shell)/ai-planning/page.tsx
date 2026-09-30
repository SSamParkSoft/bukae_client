import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { noIndexMetadata } from '@/lib/seo'

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: 'AI 기획',
}

export default async function AiPlanningPage() {
  redirect('/projects')
}
