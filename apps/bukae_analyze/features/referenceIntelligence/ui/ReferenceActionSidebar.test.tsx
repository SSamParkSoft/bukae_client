// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { ServiceResponseError } from '@/lib/services/apiError'
import { toReferenceAnalysisView } from '../lib/referenceViewTypes'
import { createReferencePromptProjection } from '../lib/prompt'

const mocks = vi.hoisted(() => ({ guide: vi.fn(), use: vi.fn(), membershipState: 'BETA' as 'BETA' | 'PRO' | 'RECOVERY_PENDING' }))
vi.mock('@/lib/services/referencePlanningGuide', () => ({ getReferencePlanningGuide: mocks.guide }))
vi.mock('@/lib/services/referenceIntelligence', () => ({ useReferenceArtifact: mocks.use }))
vi.mock('@/features/plan/hooks/useUserPlan', () => ({ useUserPlan: () => ({ data: { membershipState: mocks.membershipState } }) }))

import { ReferenceActionSidebar } from './ReferenceActionSidebar'

const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
const result = toReferenceAnalysisView(response).result!

function renderSidebar(promptAvailable: boolean, reportAvailable: boolean) {
  return render(createElement(QueryClientProvider, { client: new QueryClient() }, createElement(ReferenceActionSidebar, {
    referenceAnalysisId: response.referenceAnalysisId,
    promptAvailable,
    reportAvailable,
    onResourceRefresh: vi.fn().mockResolvedValue(response),
    reportInput: response,
    projection: createReferencePromptProjection(result, response.durationSec),
    onOpenSubmissionModal: vi.fn(),
    submissionTriggerRef: { current: null },
  })))
}

beforeEach(() => {
  mocks.guide.mockReset().mockResolvedValue({ version: 'reference-analysis-planning-guide.v1', instructions: '공통 기획 지침' })
  mocks.membershipState = 'BETA'
  mocks.use.mockReset().mockResolvedValue({ referenceAnalysisId: response.referenceAnalysisId, artifactType: 'PROMPT', allowed: true })
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } })
})
afterEach(cleanup)

describe('ReferenceActionSidebar', () => {
  it('uses resource availability and records prompt use only when the user copies', async () => {
    renderSidebar(true, false)
    expect(screen.getByText('프롬프트를 확인하고 복사합니다.')).toBeTruthy()
    expect(screen.getByText('Pro 요금제에서 PDF를 만들 수 있습니다.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    expect(await screen.findByRole('dialog', { name: '프롬프트 만들기' })).toBeTruthy()
    expect(mocks.use).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: '복사하기' }))
    await waitFor(() => expect(mocks.use).toHaveBeenCalledWith(response.referenceAnalysisId, 'PROMPT', expect.any(String)))
  })

  it('opens one Pro dialog for locked artifacts without recording use and restores trigger focus', async () => {
    renderSidebar(false, false)
    const promptTrigger = screen.getByRole('button', { name: '프롬프트 만들기' })
    fireEvent.click(promptTrigger)
    expect(await screen.findByRole('dialog', { name: 'Pro 구독이 필요한 기능이에요' })).toBeTruthy()
    expect(screen.getAllByRole('link', { name: '요금제 확인' })).toHaveLength(1)
    expect(mocks.use).not.toHaveBeenCalled()
    expect(screen.queryByText(/# BUKAE 레퍼런스 기반/)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '요금제 안내 닫기' }))
    await waitFor(() => expect(document.activeElement).toBe(promptTrigger))

    const reportTrigger = screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' })
    fireEvent.click(reportTrigger)
    expect(await screen.findByRole('dialog', { name: 'Pro 구독이 필요한 기능이에요' })).toBeTruthy()
    expect(screen.getAllByRole('link', { name: '요금제 확인' })).toHaveLength(1)
    expect(mocks.use).not.toHaveBeenCalled()

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(document.activeElement).toBe(reportTrigger))
  })

  it('shows recovery guidance instead of Pro guidance while membership recovery is pending', async () => {
    mocks.membershipState = 'RECOVERY_PENDING'
    renderSidebar(false, false)

    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))

    expect(await screen.findByText('요금제 상태를 확인하고 있습니다. 결제 처리가 끝난 뒤 다시 시도해 주세요.')).toBeTruthy()
    expect(screen.queryByText('Pro 구독이 필요한 기능이에요')).toBeNull()
    expect(screen.queryByRole('link', { name: '요금제 확인' })).toBeNull()
    expect(mocks.use).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: '닫기' }))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' }))

    expect(await screen.findByRole('dialog', { name: '요금제 상태를 확인하고 있습니다' })).toBeTruthy()
    expect(screen.getByText('결제 처리가 끝난 뒤 다시 시도해 주세요.')).toBeTruthy()
    expect(screen.queryByRole('link', { name: '요금제 확인' })).toBeNull()
    expect(mocks.use).not.toHaveBeenCalled()
  })

  it('reuses the same action key when a prompt copy is retried', async () => {
    mocks.use
      .mockRejectedValueOnce(new ServiceResponseError('pending', 409, JSON.stringify({ code: 'PLAN003' })))
      .mockResolvedValueOnce({ referenceAnalysisId: response.referenceAnalysisId, artifactType: 'PROMPT', allowed: true })
    renderSidebar(true, true)
    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))

    fireEvent.click(await screen.findByRole('button', { name: '복사하기' }))
    await waitFor(() => expect(mocks.use).toHaveBeenCalledTimes(1))
    fireEvent.click(await screen.findByRole('button', { name: '복사하기' }))
    await waitFor(() => expect(mocks.use).toHaveBeenCalledTimes(2))

    expect(mocks.use.mock.calls[0]?.[2]).toBe(mocks.use.mock.calls[1]?.[2])
    expect(navigator.clipboard.writeText).toHaveBeenCalledOnce()
  })
  it('keeps the Beta exhaustion reason when an available artifact request is rejected', async () => {
    mocks.guide.mockRejectedValue(new ServiceResponseError('guide', 403, '{"code":"PLAN001"}'))
    renderSidebar(true, false)
    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    expect(await screen.findByRole('dialog', { name: 'Beta 체험을 모두 사용했어요' })).toBeTruthy()
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.getByRole('link', { name: '요금제 확인' })).toBeTruthy()
  })

})
