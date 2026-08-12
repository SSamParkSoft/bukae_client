import type { Metadata } from 'next'
import { noIndexMetadata } from '@/lib/seo'
import { ReferenceIntelligencePage } from '@/features/referenceIntelligence/ui/ReferenceIntelligencePage'

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: '레퍼런스 인텔리전스',
}

export default function ReferencePage() {
  return <ReferenceIntelligencePage />
}
