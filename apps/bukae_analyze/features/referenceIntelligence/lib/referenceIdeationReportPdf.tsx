'use client'

import { createElement } from 'react'
import { pdf } from '@react-pdf/renderer'
import { ReferenceIdeationReportDocument } from '../ui/ReferenceIdeationReportDocument'
import type { ReferenceIdeationReportData } from './referenceIdeationReport'

export async function createReferenceIdeationReportBlob(data: ReferenceIdeationReportData): Promise<Blob> {
  return pdf(createElement(ReferenceIdeationReportDocument, { data })).toBlob()
}
