// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAppError } from '@/lib/errors/appError'
import AiPlanningLoading from '@/app/(shell)/ai-planning/loading'
import { PlanningSessionLoading } from './PlanningSessionLoading'
import { PlanningSessionError } from './PlanningSessionError'

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh }),
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('planning session page states', () => {
  it.each([
    ['session loading', PlanningSessionLoading],
    ['route loading', AiPlanningLoading],
  ] as const)('centers %s within the shell viewport and preserves PT1 loading copy', (_, Component) => {
    render(createElement(Component))

    const label = screen.getByText('PT1 질문을 준비하고 있습니다')
    expect(label.closest('[data-page-state]')).not.toBeNull()
    expect(screen.getByText('분석 결과를 바탕으로 필요한 추가 질문을 생성하고 있어요.')).toBeTruthy()
    expect(screen.getByRole('img', { name: '분석 중' }).getAttribute('width')).toBe('160')
  })

  it('centers session errors and keeps refresh recovery', () => {
    render(createElement(PlanningSessionError, { message: '질문 요청 실패' }))

    expect(screen.getByRole('heading', { name: '질문을 불러오지 못했습니다' }).closest('[data-page-state]')).not.toBeNull()
    expect(screen.getByText('질문 요청 실패')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '새로고침' }))
    expect(refresh).toHaveBeenCalledOnce()
    expect(screen.getByRole('link', { name: '새 프로젝트 시작' }).getAttribute('href')).toBe('/')
  })

  it('preserves the structured error message and login recovery', () => {
    const appError = createAppError('auth_expired', 'planning_session_fetch')
    render(createElement(PlanningSessionError, { message: '기본 오류', appError }))

    expect(screen.getByRole('heading', { name: appError.title }).closest('[data-page-state]')).not.toBeNull()
    expect(screen.getByText(appError.message)).toBeTruthy()
    expect(screen.getByRole('link', { name: '다시 로그인' }).getAttribute('href')).toBe('/login')
  })
})
