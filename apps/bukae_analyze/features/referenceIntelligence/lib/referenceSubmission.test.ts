import { describe, expect, it } from 'vitest'
import { parseReferenceSubmission } from './referenceSubmission'

const categoryA = '00000000-0000-4000-8000-000000000001'
const categoryB = '00000000-0000-4000-8000-000000000002'

describe('reference submission validation', () => {
  it('builds the canonical request from selected category UUIDs', () => {
    expect(parseReferenceSubmission({
      sourceUrl: ' https://example.com/video ',
      title: ' 레퍼런스 제목 ',
      categoryIds: [categoryA, categoryB, categoryA],
      memo: ' 메모 ',
    })).toEqual({
      data: {
        sourceUrl: 'https://example.com/video',
        title: '레퍼런스 제목',
        categoryIds: [categoryA, categoryB],
        memo: '메모',
      },
      error: null,
    })
  })

  it('rejects a submission without selected categories', () => {
    expect(parseReferenceSubmission({
      sourceUrl: 'https://example.com/video',
      title: '레퍼런스 제목',
      categoryIds: [],
      memo: '',
    })).toEqual({ data: null, error: '카테고리를 1개 이상 선택해주세요' })
  })

  it('rejects invalid selected IDs defensively without exposing an ID input', () => {
    expect(parseReferenceSubmission({
      sourceUrl: 'https://example.com/video',
      title: '레퍼런스 제목',
      categoryIds: ['not-a-user-input-field'],
      memo: '',
    })).toEqual({ data: null, error: '선택한 카테고리를 확인해주세요' })
  })

  it('rejects blank titles and enforces the Backend title and memo limits', () => {
    expect(parseReferenceSubmission({
      sourceUrl: 'https://example.com/video',
      title: '   ',
      categoryIds: [categoryA],
      memo: '',
    }).error).toBe('제목을 입력해주세요')
    expect(parseReferenceSubmission({
      sourceUrl: 'https://example.com/video',
      title: 'x'.repeat(201),
      categoryIds: [categoryA],
      memo: '',
    }).error).toBe('제목은 200자 이내로 입력해주세요')
    expect(parseReferenceSubmission({
      sourceUrl: 'https://example.com/video',
      title: '제목',
      categoryIds: [categoryA],
      memo: 'x'.repeat(1001),
    }).error).toBe('메모는 1,000자 이내로 입력해주세요')
  })
})
