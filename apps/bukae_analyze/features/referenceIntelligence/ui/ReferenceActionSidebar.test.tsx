// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ServiceResponseError } from '@/lib/services/apiError'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { toReferenceAnalysisView } from '../lib/referenceViewTypes'
import { createReferencePromptProjection } from '../lib/prompt'

const mocks = vi.hoisted(() => ({ unlock: vi.fn(), createBlob: vi.fn().mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' })) }))
vi.mock('@/lib/services/referenceIntelligence', () => ({ unlockReferenceArtifact: mocks.unlock }))
vi.mock('../lib/referenceReportPdf', () => ({
  ReferenceReportError: class ReferenceReportError extends Error {},
  createReferenceReportBlob: mocks.createBlob,
}))

import { ReferenceActionSidebar } from './ReferenceActionSidebar'

afterEach(cleanup)

function renderSidebar(promptUnlocked: boolean, reportUnlocked: boolean) {
  const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
  const result = toReferenceAnalysisView(response).result!
  return render(createElement(QueryClientProvider, { client: new QueryClient() }, createElement(ReferenceActionSidebar, {
    referenceAnalysisId: response.referenceAnalysisId,
    promptUnlocked,
    reportUnlocked,
    onArtifactUnlocked: vi.fn(),
    reportInput: response,
    projection: createReferencePromptProjection(result, response.durationSec),
    onOpenSubmissionModal: vi.fn(),
    submissionTriggerRef: { current: null },
  })))
}

describe('ReferenceActionSidebar', () => {
  it.each([[false, false], [true, false], [false, true], [true, true]])('uses common-analysis badges and descriptions for prompt=%s, report=%s', (promptUnlocked, reportUnlocked) => {
    renderSidebar(promptUnlocked, reportUnlocked)
    for (const [label, unlocked, description] of [
      ['프롬프트 만들기', promptUnlocked, promptUnlocked ? '프롬프트를 다시 확인하고 복사합니다.' : '잠김 · 200 크레딧으로 프롬프트를 만듭니다.'],
      ['레퍼런스 리포트 생성하기', reportUnlocked, reportUnlocked ? 'PDF를 다시 생성하고 다운로드합니다.' : '잠김 · 100 크레딧으로 PDF를 만듭니다.'],
    ] as const) {
      const button = screen.getByRole('button', { name: label })
      expect(Boolean(button.querySelector('.lucide-lock-keyhole'))).toBe(!unlocked)
      const tooltip = document.getElementById(button.getAttribute('aria-describedby')!)
      expect(tooltip?.querySelector('p:last-child')?.textContent).toBe(description)
    }
    expect(screen.queryByText(/잠금 해제됨/)).toBeNull()
  })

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
    expect(screen.getByRole('button', { name: '복사하기' }).classList.contains('w-full')).toBe(true)
    expect(screen.queryByRole('link', { name: 'ChatGPT' })).toBeNull()
  })

  it('shows the pricing CTA and does not create a PDF when report unlock has insufficient credits', async () => {
    mocks.unlock.mockRejectedValueOnce(new ServiceResponseError('unlock', 402, JSON.stringify({ code: 'U003' })))
    renderSidebar(false, false)
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' }))
    fireEvent.click(screen.getByRole('button', { name: '만들기' }))

    const notice = await screen.findByRole('link', { name: '요금제 확인' })
    expect(notice.getAttribute('href')).toBe('/pricing')
    expect(screen.queryByRole('link', { name: 'PDF 다운로드' })).toBeNull()
    expect(mocks.createBlob).not.toHaveBeenCalled()
  })

  it('shows the pricing CTA inside the prompt consent dialog when unlock has insufficient credits', async () => {
    mocks.unlock.mockRejectedValueOnce(new ServiceResponseError('unlock', 402, JSON.stringify({ code: 'U003' })))
    renderSidebar(false, false)
    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    const confirmDialog = screen.getByRole('dialog', { name: '프롬프트를 만들까요?' })
    fireEvent.click(screen.getByRole('button', { name: '만들기' }))

    const notice = await screen.findByRole('link', { name: '요금제 확인' })
    expect(confirmDialog.contains(notice)).toBe(true)
    expect(notice.getAttribute('href')).toBe('/pricing')
    expect(screen.queryByText(/# BUKAE 레퍼런스 기반/)).toBeNull()
  })
})
