import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { noIndexMetadata } from '@/lib/seo'

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: '기획 프리세팅',
}

export default async function PlanningSetupPage() {
  redirect('/projects')
}
