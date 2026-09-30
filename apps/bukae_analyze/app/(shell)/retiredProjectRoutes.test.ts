import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ redirect: vi.fn(), bootstrap: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))
vi.mock('@/lib/server/authSession', () => ({ getServerAccessToken: vi.fn() }))
vi.mock('@/lib/server/analysisBootstrap', () => ({ fetchAnalysisBootstrap: mocks.bootstrap }))
vi.mock('@/features/analysisPage', () => ({
  AnalysisPageContent: () => null,
  AnalysisPageProvider: () => null,
  AnalysisReferenceUrlBar: () => null,
}))
vi.mock('@/components/feedback/FeedbackPrompt', () => ({ FeedbackPrompt: () => null }))

import AnalysisPage from './analysis/page'
import PlanningSetupPage from './planning-setup/page'
import AiPlanningPage from './ai-planning/page'
import ShootingGuidePage from './shooting-guide/page'

vi.mock('@/features/shootingGuide', () => ({ ShootingGuidePageClient: () => null }))
vi.mock('@/lib/server/generationBootstrap', () => ({ fetchGenerationBootstrap: vi.fn() }))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.redirect.mockImplementation((path: string) => { throw new Error(`redirect:${path}`) })
})

describe('retired project execution routes', () => {
  it('redirects a legacy handoff before any project fetch or client execution', async () => {
    await expect(AnalysisPage({ searchParams: Promise.resolve({ handoff: 'old-handoff' }) }))
      .rejects.toThrow('redirect:/projects')
    expect(mocks.bootstrap).not.toHaveBeenCalled()
  })

  it.each([PlanningSetupPage, AiPlanningPage])('redirects the retired planning route', async (Page) => {
    await expect(Page())
      .rejects.toThrow('redirect:/projects')
  })

  it('redirects a brief-only shooting link instead of bootstrapping generation', async () => {
    await expect(ShootingGuidePage({ searchParams: Promise.resolve({ projectId: 'old-project' }) }))
      .rejects.toThrow('redirect:/projects')
  })

  it('retains an explicit historical generation link', async () => {
    await ShootingGuidePage({ searchParams: Promise.resolve({ projectId: 'old-project', generationRequestId: 'old-generation' }) })
    expect(mocks.redirect).not.toHaveBeenCalled()
  })

  it('keeps the existing analysis result read route', async () => {
    await AnalysisPage({ searchParams: Promise.resolve({ projectId: 'old-project' }) })
    expect(mocks.redirect).not.toHaveBeenCalled()
  })
})
