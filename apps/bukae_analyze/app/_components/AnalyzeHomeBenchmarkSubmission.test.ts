// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppError } from '@/lib/errors/appError'

const mocks = vi.hoisted(() => ({
  useBenchmarkUrlSubmission: vi.fn(),
  dismissSubmissionError: vi.fn(),
  replace: vi.fn(),
}))

vi.mock('@/app/_hooks/useBenchmarkUrlSubmission', () => ({
  useBenchmarkUrlSubmission: mocks.useBenchmarkUrlSubmission,
}))
vi.mock('@/app/_components/BenchmarkUrlSubmissionForm', () => ({
  BenchmarkUrlSubmissionForm: () => createElement('p', null, '홈 URL 입력 화면'),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}))

import { AnalyzeHomeBenchmarkSubmission } from './AnalyzeHomeBenchmarkSubmission'

function createSubmissionState() {
  return {
    benchmarkUrl: '',
    changeBenchmarkUrl: vi.fn(),
    submitBenchmarkUrl: vi.fn(),
    isSubmitting: false,
    submitError: null,
    submissionError: createAppError('insufficient_credit', 'benchmark_url_submit'),
    dismissSubmissionError: mocks.dismissSubmissionError,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useBenchmarkUrlSubmission.mockReturnValue(createSubmissionState())
})

afterEach(cleanup)

describe('AnalyzeHomeBenchmarkSubmission', () => {
  it('keeps the home input visible under the credit dialog', () => {
    render(createElement(AnalyzeHomeBenchmarkSubmission))

    expect(screen.getByText('홈 URL 입력 화면')).toBeTruthy()
    expect(screen.getByRole('dialog', { name: '크레딧이 부족해요' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '크레딧 구매하기' }).getAttribute('href')).toBe('/pricing')
  })

  it('renders the home input without a dialog when there is no submission error', () => {
    mocks.useBenchmarkUrlSubmission.mockReturnValue({
      ...createSubmissionState(),
      submissionError: null,
    })

    render(createElement(AnalyzeHomeBenchmarkSubmission))

    expect(screen.getByText('홈 URL 입력 화면')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
