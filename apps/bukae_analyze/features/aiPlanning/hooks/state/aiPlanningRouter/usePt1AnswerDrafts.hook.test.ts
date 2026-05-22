// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAnalyzeWorkflowStore, type Pt1AnswerDraftCache } from '@/store/useAnalyzeWorkflowStore'
import { usePt1AnswerDrafts } from './usePt1AnswerDrafts'

const emptyDraft: Pt1AnswerDraftCache = {
  selectedAnswers: {},
  customAnswers: {},
  fieldAnswers: {},
}

describe('usePt1AnswerDrafts', () => {
  beforeEach(() => {
    useAnalyzeWorkflowStore.setState({
      pt1AnswerDraftByKey: {},
    })
  })

  it('hydrates from initial draft', () => {
    const { result } = renderHook(() => usePt1AnswerDrafts('project-a', {
      ...emptyDraft,
      selectedAnswers: {
        questionId: 'option-a',
      },
    }))

    expect(result.current.selectedAnswers.questionId).toBe('option-a')
  })

  it('updates local draft and caches it by key', async () => {
    const { result } = renderHook(() => usePt1AnswerDrafts('project-a', emptyDraft))

    act(() => {
      result.current.selectAnswer('question-1', 'option-a')
      result.current.changeCustomAnswer('question-2', 'custom answer')
      result.current.changeFieldAnswer('question-3', 'field-a', 'field answer')
    })

    expect(result.current.selectedAnswers['question-1']).toBe('option-a')
    expect(result.current.customAnswers['question-2']).toBe('custom answer')
    expect(result.current.fieldAnswers['question-3']?.['field-a']).toBe('field answer')

    await waitFor(() => {
      expect(
        useAnalyzeWorkflowStore.getState().getCachedPt1AnswerDraft('project-a')
      ).toEqual({
        selectedAnswers: {
          'question-1': 'option-a',
          'question-2': 'custom',
        },
        customAnswers: {
          'question-1': '',
          'question-2': 'custom answer',
        },
        fieldAnswers: {
          'question-3': {
            'field-a': 'field answer',
          },
        },
      })
    })
  })
})
