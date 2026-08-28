'use client'

import { createElement } from 'react'
import { pdf } from '@react-pdf/renderer'
import { ReferenceReportDocument } from '../ui/ReferenceReportDocument'
import { validateReferenceReportInput, type ReferenceReportInput, type ReferenceReportValidationCode } from './referenceReport'

export class ReferenceReportError extends Error {
  readonly code: ReferenceReportValidationCode

  constructor(code: ReferenceReportValidationCode, message: string) {
    super(message)
    this.name = 'ReferenceReportError'
    this.code = code
  }
}

export async function createReferenceReportBlob(input: ReferenceReportInput): Promise<Blob> {
  const validation = validateReferenceReportInput(input)
  if (!validation.ok) {
    throw new ReferenceReportError(validation.code, validation.message)
  }

  return pdf(createElement(ReferenceReportDocument, { data: validation.data })).toBlob()
}
