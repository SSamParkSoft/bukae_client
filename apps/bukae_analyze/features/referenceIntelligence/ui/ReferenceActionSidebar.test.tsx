// @vitest-environment jsdom

import { StrictMode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ServiceResponseError } from '@/lib/services/apiError'
import type { ReferenceAnalysisResult } from '@/lib/types/domain/referenceIntelligence'
import type { ReferencePromptProjection } from '../lib/prompt'
import type { ReferenceReportInput } from '../lib/referenceReport'
import { ReferenceActionSidebar } from './ReferenceActionSidebar'

const mocks = vi.hoisted(() => ({
  openSubmissionModal: vi.fn(),
  createReportBlob: vi.fn(),
  unlockArtifact: vi.fn(),
  invalidateCreditCaches: vi.fn(),
  invalidateAccountRecoveryCaches: vi.fn(),
  onArtifactUnlocked: vi.fn(),
  onArtifactRecovery: vi.fn(),
  queryClient: {},
  buildPrompt: vi.fn(() => '준비 체크리스트\n[ ] 영상 주제'),
  copyPrompt: vi.fn(async () => true),
}))

vi.mock('../lib/referenceReportPdf', () => ({
  ReferenceReportError: class ReferenceReportError extends Error {},
  createReferenceReportBlob: mocks.createReportBlob,
}))

vi.mock('../lib/prompt', () => ({
  buildInteractiveReferencePrompt: mocks.buildPrompt,
  copyPromptText: mocks.copyPrompt,
}))

vi.mock('@/lib/services/referenceIntelligence', () => ({
  unlockReferenceArtifact: mocks.unlockArtifact,
}))

vi.mock('@/lib/services/creditQuery', () => ({
  invalidateCreditCaches: mocks.invalidateCreditCaches,
  invalidateAccountRecoveryCaches: mocks.invalidateAccountRecoveryCaches,
}))

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => mocks.queryClient,
}))

const result: ReferenceAnalysisResult = {
  schemaVersion: 'reference_analysis.v2',
  videoSummary: {
    content: '요약',
    flow: '흐름',
    threeLineSummary: ['하나', '둘', '셋'],
  },
  transcriptSegments: [],
  scenes: [],
  frameworkStages: [],
  overallStyle: {
    summary: '',
    visualTone: '',
    editingRhythm: '',
    captionStrategy: '',
    soundStrategy: '',
    emotionalArc: '',
  },
  exportPrompt: '',
}

const reportInput: ReferenceReportInput = {
  title: '한국어 레퍼런스',
  sourceUrl: 'https://example.com/reference',
  memo: null,
  durationSec: 5,
  result,
}

const projection: ReferencePromptProjection = {
  durationSec: 5,
  videoSummary: { content: '요약', flow: '흐름', threeLineSummary: ['하나', '둘', '셋'] as [string, string, string] },
  transcriptSegments: [],
  frameworkStages: [{
    name: '도입',
    timecode: '00:00 - 00:05',
    contentSummary: '관심을 여는 단계',
    transcript: [],
    styles: [
      { key: 'camera', label: '카메라', observations: [] },
      { key: 'composition', label: '구도', observations: [] },
      { key: 'editing', label: '편집', observations: [] },
      { key: 'caption', label: '자막', observations: [] },
      { key: 'bgm', label: '배경음악', observations: [] },
      { key: 'soundEffects', label: '효과음', observations: [] },
      { key: 'emotion', label: '감정', observations: [] },
    ],
  }],
  overallStyle: {
    summary: '요약',
    visualTone: '톤',
    editingRhythm: '리듬',
    captionStrategy: '자막',
    soundStrategy: '사운드',
    emotionalArc: '감정',
  },
}

function sidebar(
  input: ReferenceReportInput = reportInput,
  entitlements: { promptUnlocked: boolean; reportUnlocked: boolean } = { promptUnlocked: false, reportUnlocked: false }
) {
  return <ReferenceActionSidebar referenceAnalysisId="00000000-0000-4000-8000-000000000010" promptUnlocked={entitlements.promptUnlocked} reportUnlocked={entitlements.reportUnlocked} reportInput={input} projection={projection} onArtifactUnlocked={mocks.onArtifactUnlocked} onArtifactRecovery={mocks.onArtifactRecovery} onOpenSubmissionModal={mocks.openSubmissionModal} submissionTriggerRef={{ current: null }} />
}

function renderSidebar(
  input: ReferenceReportInput = reportInput,
  entitlements: { promptUnlocked: boolean; reportUnlocked: boolean } = { promptUnlocked: false, reportUnlocked: false }
) {
  return render(sidebar(input, entitlements))
}

function confirmReportGeneration() {
  fireEvent.click(screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' }))
  fireEvent.click(screen.getByRole('button', { name: '만들기' }))
}

function createPreviewWindow(closed = false) {
  return {
    closed,
    location: { href: '' },
    close: vi.fn(),
  } as unknown as Window
}

describe('ReferenceActionSidebar report action', () => {
  beforeEach(() => {
    mocks.openSubmissionModal.mockClear()
    mocks.createReportBlob.mockReset()
    mocks.unlockArtifact.mockReset()
    mocks.invalidateCreditCaches.mockReset()
    mocks.invalidateAccountRecoveryCaches.mockReset()
    mocks.onArtifactUnlocked.mockReset()
    mocks.onArtifactRecovery.mockReset()
    mocks.buildPrompt.mockClear()
    mocks.copyPrompt.mockClear()
    mocks.createReportBlob.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }))
    mocks.unlockArtifact.mockImplementation(async (referenceAnalysisId: string, artifactType: 'PROMPT' | 'REPORT') => ({
      referenceAnalysisId,
      artifactType,
      unlocked: true,
      chargedNow: true,
      chargedCredits: artifactType === 'PROMPT' ? 200 : 100,
      remainingBalance: 800,
      promptUnlocked: artifactType === 'PROMPT',
      reportUnlocked: artifactType === 'REPORT',
      idempotentReplay: false,
    }))
    mocks.invalidateCreditCaches.mockResolvedValue(undefined)
    vi.spyOn(window, 'open').mockReturnValue(createPreviewWindow())
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:reference-report')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders one report blob, previews it, and exposes the same URL for download', async () => {
    renderSidebar()

    confirmReportGeneration()

    await waitFor(() => expect(screen.getByRole('link', { name: 'PDF 다운로드' })).toBeTruthy())
    await waitFor(() => expect(mocks.createReportBlob).toHaveBeenCalledOnce())
    expect(mocks.createReportBlob).toHaveBeenCalledWith(reportInput)
    expect(mocks.unlockArtifact).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000010', 'REPORT')
    expect(mocks.invalidateCreditCaches).toHaveBeenCalledWith(mocks.queryClient)
    expect(window.open).toHaveBeenCalledWith('', '_blank')
    expect(screen.getByRole('link', { name: 'PDF 다운로드' }).getAttribute('href')).toBe('blob:reference-report')
    expect(screen.getByRole('link', { name: 'PDF 다운로드' }).getAttribute('download')).toBe('reference-report.pdf')
  })

  it('opens a report confirmation before unlocking and does not unlock when it is cancelled', () => {
    renderSidebar()

    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' }))

    expect(screen.getByRole('dialog', { name: '리포트를 만들까요?' })).toBeTruthy()
    expect(screen.getByText('진행하면 100 크레딧이 차감됩니다.')).toBeTruthy()
    expect(mocks.unlockArtifact).not.toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: '취소' }))

    expect(mocks.unlockArtifact).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog', { name: '리포트를 만들까요?' })).toBeNull()
  })

  it('generates a report when its title is missing', async () => {
    renderSidebar({ ...reportInput, title: null })

    confirmReportGeneration()

    await waitFor(() => expect(screen.getByRole('link', { name: 'PDF 다운로드' })).toBeTruthy())
    await waitFor(() => expect(mocks.createReportBlob).toHaveBeenCalledOnce())
    expect(window.open).toHaveBeenCalledWith('', '_blank')
  })

  it('fails closed without opening a popup or creating a Blob URL when the result is missing', async () => {
    renderSidebar({ ...reportInput, result: null })

    confirmReportGeneration()

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('분석 결과가 없어'))
    expect(mocks.createReportBlob).not.toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })

  it('disables duplicate generation while the renderer is pending', async () => {
    let resolveBlob: (blob: Blob) => void = () => undefined
    mocks.createReportBlob.mockReturnValue(new Promise<Blob>((resolve) => { resolveBlob = resolve }))
    renderSidebar()

    const button = screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' })
    confirmReportGeneration()
    fireEvent.click(button)

    expect((button as HTMLButtonElement).disabled).toBe(true)
    await waitFor(() => expect(mocks.createReportBlob).toHaveBeenCalledOnce())
    expect(screen.getByRole('status').textContent).toContain('만드는 중')
    expect(window.open).not.toHaveBeenCalled()

    resolveBlob(new Blob(['pdf'], { type: 'application/pdf' }))
    await waitFor(() => expect(screen.getByRole('link', { name: 'PDF 다운로드' })).toBeTruthy())
  })

  it('shows a report preparation status instead of an empty panel while confirmation is pending', async () => {
    let resolveUnlock: (value: Awaited<ReturnType<typeof mocks.unlockArtifact>>) => void = () => undefined
    mocks.unlockArtifact.mockReturnValue(new Promise((resolve) => { resolveUnlock = resolve }))
    renderSidebar()

    confirmReportGeneration()

    expect(screen.getByRole('status').textContent).toContain('리포트를 준비')
    expect(screen.getByRole('button', { name: '레퍼런스 리포트 생성하기 모달 닫기' })).toHaveProperty('disabled', true)

    resolveUnlock({
      referenceAnalysisId: '00000000-0000-4000-8000-000000000010', artifactType: 'REPORT', unlocked: true,
      chargedNow: true, chargedCredits: 100, remainingBalance: 900, promptUnlocked: false, reportUnlocked: true, idempotentReplay: false,
    })
    await waitFor(() => expect(screen.getByRole('link', { name: 'PDF 다운로드' })).toBeTruthy())
  })

  it('reports a renderer failure without opening a blank preview', async () => {
    const previewWindow = createPreviewWindow()
    vi.mocked(window.open).mockReturnValue(previewWindow)
    mocks.createReportBlob.mockRejectedValue(new Error('render failed'))
    renderSidebar()

    confirmReportGeneration()

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('만들지 못했습니다'))
    expect(window.open).not.toHaveBeenCalled()
    expect(previewWindow.close).not.toHaveBeenCalled()
    expect((screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('keeps the ready URL for an explicit download when the popup is blocked', async () => {
    vi.mocked(window.open).mockReturnValue(null)
    renderSidebar()

    confirmReportGeneration()

    await waitFor(() => expect(screen.getByRole('link', { name: 'PDF 다운로드' })).toBeTruthy())
    expect(screen.getByRole('status').textContent).toContain('미리보기 탭을 열지 못했습니다')
    expect(screen.getByRole('link', { name: 'PDF 다운로드' }).getAttribute('download')).toBe('reference-report.pdf')
  })

  it('releases the ready object URL and owned preview on unmount', async () => {
    const previewWindow = createPreviewWindow()
    vi.mocked(window.open).mockReturnValue(previewWindow)
    const view = renderSidebar()

    confirmReportGeneration()
    await waitFor(() => expect(screen.getByRole('link', { name: 'PDF 다운로드' })).toBeTruthy())
    view.unmount()

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:reference-report')
    expect(previewWindow.close).toHaveBeenCalledOnce()
  })

  it('opens a confirmation before unlocking and builds the local prompt only after confirmation', async () => {
    renderSidebar()

    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))

    expect(screen.getByRole('dialog', { name: '프롬프트를 만들까요?' })).toBeTruthy()
    expect(screen.getByText('진행하면 200 크레딧이 차감됩니다.')).toBeTruthy()
    expect(mocks.unlockArtifact).not.toHaveBeenCalled()
    expect(mocks.buildPrompt).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: '만들기' }))

    await waitFor(() => expect(mocks.buildPrompt).toHaveBeenCalledWith(projection))
    expect(mocks.unlockArtifact).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000010', 'PROMPT')
    expect(mocks.onArtifactUnlocked).toHaveBeenCalledWith(expect.objectContaining({ promptUnlocked: true, reportUnlocked: false }))
    expect(mocks.invalidateCreditCaches).toHaveBeenCalledWith(mocks.queryClient)
    expect(screen.getByRole('dialog', { name: '프롬프트 만들기' })).toBeTruthy()
    expect(screen.getByText(/준비 체크리스트/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '복사하기' }))
    await waitFor(() => expect(mocks.copyPrompt).toHaveBeenCalledWith('준비 체크리스트\n[ ] 영상 주제'))
    expect(screen.queryByText('프롬프트를 복사했어요.')).toBeNull()
    expect(screen.getByText('복사한 프롬프트를 내 에이전트에 붙여넣어 보세요.')).toBeTruthy()
    expect(screen.getByRole('button', { name: '복사 완료' }).className).toContain('bg-white')
    expect(screen.getByRole('link', { name: 'ChatGPT' })).toHaveProperty('href', 'https://chatgpt.com/')
  })

  it('does not unlock when the prompt confirmation is cancelled', () => {
    renderSidebar()

    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    fireEvent.click(screen.getByRole('button', { name: '취소' }))

    expect(mocks.unlockArtifact).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog', { name: '프롬프트를 만들까요?' })).toBeNull()
  })

  it('opens already unlocked artifacts immediately without requesting another unlock', async () => {
    renderSidebar(reportInput, { promptUnlocked: true, reportUnlocked: true })

    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))

    await waitFor(() => expect(mocks.buildPrompt).toHaveBeenCalledWith(projection))
    expect(mocks.unlockArtifact).not.toHaveBeenCalled()
    expect(screen.queryByText('진행하면 200 크레딧이 차감됩니다.')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기 모달 닫기' }))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' }))

    await waitFor(() => expect(mocks.createReportBlob).toHaveBeenCalledWith(reportInput))
    expect(mocks.unlockArtifact).not.toHaveBeenCalled()
    expect(screen.queryByText('진행하면 100 크레딧이 차감됩니다.')).toBeNull()
  })

  it('keeps already unlocked prompt and report actions available in Strict Mode', async () => {
    render(<StrictMode>{sidebar(reportInput, { promptUnlocked: true, reportUnlocked: true })}</StrictMode>)

    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    await waitFor(() => expect(screen.getByRole('dialog', { name: '프롬프트 만들기' })).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기 모달 닫기' }))

    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' }))
    await waitFor(() => expect(screen.getByRole('link', { name: 'PDF 다운로드' })).toBeTruthy())
    expect(mocks.unlockArtifact).not.toHaveBeenCalled()
  })

  it('allows a free local retry after an entitlement succeeds', async () => {
    mocks.createReportBlob.mockRejectedValueOnce(new Error('render failed')).mockResolvedValueOnce(new Blob(['pdf'], { type: 'application/pdf' }))
    const view = renderSidebar()

    confirmReportGeneration()
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('만들지 못했습니다'))
    expect(mocks.onArtifactUnlocked).toHaveBeenCalledWith(expect.objectContaining({ reportUnlocked: true }))

    view.rerender(sidebar(reportInput, { promptUnlocked: false, reportUnlocked: true }))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' }))

    await waitFor(() => expect(screen.getByRole('link', { name: 'PDF 다운로드' })).toBeTruthy())
    expect(mocks.unlockArtifact).toHaveBeenCalledOnce()
    expect(mocks.createReportBlob).toHaveBeenCalledTimes(2)
  })

  it('keeps the final prompt closed and exposes an unlock failure for retry', async () => {
    mocks.unlockArtifact.mockRejectedValueOnce(new ServiceResponseError('unlock', 402, '{"code":"U003"}'))
    renderSidebar()

    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    fireEvent.click(screen.getByRole('button', { name: '만들기' }))

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('크레딧이 부족'))
    expect(screen.getByRole('dialog', { name: '프롬프트를 만들까요?' })).toBeTruthy()
    expect(mocks.buildPrompt).not.toHaveBeenCalled()
  })

  it.each([
    [409, '{"code":"P007"}', '현재 상태를 확인하고 있어요.'],
    [500, '{"code":"C500"}', '일시적인 문제가 발생했습니다.'],
  ])('refetches state without reposting after %i', async (status, body, message) => {
    mocks.unlockArtifact.mockRejectedValueOnce(new ServiceResponseError('unlock', status, body))
    renderSidebar()

    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    fireEvent.click(screen.getByRole('button', { name: '만들기' }))

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain(message))
    expect(mocks.unlockArtifact).toHaveBeenCalledOnce()
    expect(mocks.invalidateAccountRecoveryCaches).toHaveBeenCalledWith(mocks.queryClient)
    expect(mocks.onArtifactRecovery).toHaveBeenCalledOnce()
  })

  it('opens another reference submission without routing', () => {
    renderSidebar()

    fireEvent.click(screen.getByRole('button', { name: '추가 레퍼런스 분석하기' }))

    expect(mocks.openSubmissionModal).toHaveBeenCalledOnce()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })
})
