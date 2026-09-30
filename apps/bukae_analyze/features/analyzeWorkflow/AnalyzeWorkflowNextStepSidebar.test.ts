// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnalyzeWorkflowNextStepSidebar } from './AnalyzeWorkflowNextStepSidebar'

const mocks = vi.hoisted(() => ({ pathname: '/projects', download: vi.fn() }))
vi.mock('next/navigation', () => ({
  usePathname: () => mocks.pathname,
  useSearchParams: () => new URLSearchParams('projectId=project-a&generationRequestId=generation-a'),
}))
vi.mock('@/store/useShootingGuideDocumentStore', () => ({
  useShootingGuideDocumentStore: (selector: (state: { viewModel: null }) => unknown) => selector({ viewModel: null }),
}))
vi.mock('@/features/shootingGuide/ui/ShootingGuideDocumentDownloadButton', () => ({
  ShootingGuideDocumentDownloadButton: mocks.download,
}))
afterEach(cleanup)

describe('historical guide sidebar', () => {
  it.each(['/projects', '/', '/analysis', '/planning-setup', '/ai-planning'])('has no execution button on %s', (pathname) => {
    mocks.pathname = pathname
    const { container } = render(createElement(AnalyzeWorkflowNextStepSidebar))
    expect(container.innerHTML).toBe('')
  })

  it('keeps the historical PDF download with explicit result identifiers', () => {
    mocks.pathname = '/shooting-guide'
    mocks.download.mockImplementation(() => createElement('button', null, 'PDF 다운로드'))
    render(createElement(AnalyzeWorkflowNextStepSidebar))
    expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeTruthy()
    expect(mocks.download.mock.calls[0][0]).toEqual(expect.objectContaining({ projectId: 'project-a', generationRequestId: 'generation-a' }))
  })
})
