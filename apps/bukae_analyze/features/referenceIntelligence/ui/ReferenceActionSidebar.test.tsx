// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { toReferenceAnalysisView } from '../lib/referenceViewTypes'
import { createReferencePromptProjection } from '../lib/prompt'

vi.mock('@/lib/services/referenceIntelligence', () => ({ unlockReferenceArtifact: vi.fn() }))
vi.mock('../lib/referenceReportPdf', () => ({
  ReferenceReportError: class ReferenceReportError extends Error {},
  createReferenceReportBlob: vi.fn().mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' })),
}))

import { ReferenceActionSidebar } from './ReferenceActionSidebar'

afterEach(cleanup)

describe('ReferenceActionSidebar', () => {
  it('keeps prompt and report actions for V3 analyses', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const result = toReferenceAnalysisView(response).result!
    const queryClient = new QueryClient()

    render(createElement(QueryClientProvider, { client: queryClient }, createElement(ReferenceActionSidebar, {
      referenceAnalysisId: response.referenceAnalysisId,
      promptUnlocked: true,
      reportUnlocked: true,
      onArtifactUnlocked: vi.fn(),
      reportInput: {
        title: response.title,
        sourceUrl: response.sourceUrl,
        memo: response.memo,
        durationSec: response.durationSec,
        result: response.result,
      },
      projection: createReferencePromptProjection(result, response.durationSec),
      onOpenSubmissionModal: vi.fn(),
      submissionTriggerRef: { current: null },
    })))

    expect(screen.getByLabelText('프롬프트 만들기')).toBeTruthy()
    expect(screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    expect(screen.getByRole('dialog', { name: '프롬프트 만들기' })).toBeTruthy()
    expect(document.querySelector('pre')?.textContent).toContain('# BUKAE 레퍼런스 기반 영상 기획 대화')
  })
})
