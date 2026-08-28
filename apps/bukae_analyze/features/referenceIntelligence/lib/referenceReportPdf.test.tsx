import { beforeEach, describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'

const mocks = vi.hoisted(() => ({ register: vi.fn(), pdf: vi.fn(), toBlob: vi.fn() }))

vi.mock('@react-pdf/renderer', () => ({
  Document: 'Document',
  Font: { register: mocks.register },
  Image: 'Image',
  Page: 'Page',
  StyleSheet: { create: (value: unknown) => value },
  Text: 'Text',
  View: 'View',
  pdf: mocks.pdf,
}))

import { createReferenceReportBlob } from './referenceReportPdf'

const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
const input = {
  title: response.title,
  sourceUrl: response.sourceUrl,
  memo: response.memo,
  durationSec: response.durationSec,
  result: response.result,
}

describe('V3 reference report PDF', () => {
  beforeEach(() => {
    mocks.pdf.mockReset()
    mocks.toBlob.mockReset()
    mocks.toBlob.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }))
    mocks.pdf.mockReturnValue({ toBlob: mocks.toBlob })
  })

  it('renders a valid V3 report into a PDF blob', async () => {
    await expect(createReferenceReportBlob(input)).resolves.toMatchObject({ type: 'application/pdf' })
    expect(mocks.pdf).toHaveBeenCalledOnce()
    expect(mocks.toBlob).toHaveBeenCalledOnce()
  })

  it('does not render when duration is unavailable', async () => {
    await expect(createReferenceReportBlob({ ...input, durationSec: null })).rejects.toMatchObject({ code: 'DURATION_REQUIRED' })
    expect(mocks.pdf).not.toHaveBeenCalled()
  })
})
