import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ReferenceActionSidebar } from './ReferenceActionSidebar'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  start: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock('@/lib/services/referenceGuideGenerations', () => ({
  startReferenceGuideGeneration: mocks.start,
}))

vi.mock('../hooks/useReferenceIntelligence', () => ({
  requestReferencePrompt: vi.fn(),
}))

vi.mock('../lib/prompt', () => ({
  copyPromptText: vi.fn(),
  PROMPT_PHASE_LABELS: { PHASE_1: '1단계' },
}))

describe('ReferenceActionSidebar direct guide action', () => {
  it('starts one direct generation and navigates with the durable identities', async () => {
    mocks.start.mockResolvedValue({
      projectId: '00000000-0000-4000-8000-000000000002',
      generationRequestId: '00000000-0000-4000-8000-000000000003',
    })

    render(<ReferenceActionSidebar referenceAnalysisId="00000000-0000-4000-8000-000000000001" />)
    fireEvent.click(screen.getByRole('button', { name: '촬영가이드 생성하기' }))

    await waitFor(() => expect(mocks.start).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001'))
    expect(mocks.push).toHaveBeenCalledWith(
      '/shooting-guide?mode=reference&directGeneration=1&referenceAnalysisId=00000000-0000-4000-8000-000000000001&projectId=00000000-0000-4000-8000-000000000002&generationRequestId=00000000-0000-4000-8000-000000000003',
    )
  })

  it('keeps the completed result action in an advanced feature group', () => {
    render(<ReferenceActionSidebar referenceAnalysisId="00000000-0000-4000-8000-000000000001" />)

    expect(screen.getByText('고급 기능')).toBeTruthy()
    expect(screen.getByRole('button', { name: '촬영가이드 생성하기' })).toBeTruthy()
  })
})
