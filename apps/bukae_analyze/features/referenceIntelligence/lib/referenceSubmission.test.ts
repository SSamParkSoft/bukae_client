import { describe, expect, it } from 'vitest'
import { parseReferenceSubmission } from './referenceSubmission'

const categoryA = '00000000-0000-4000-8000-000000000001'
const categoryB = '00000000-0000-4000-8000-000000000002'

describe('reference submission validation', () => {
  it.each([
    'tiktok.com/@creator/video/123',
    'https://www.tiktok.com/@creator/video/123',
    'https://vm.tiktok.com/abc/',
    'https://vt.tiktok.com/abc/',
    ' HTTP://WWW.TIKTOK.COM/@creator/video/123 ',
    '//www.tiktok.com/@creator/video/123',
    'https://tiktok.com./@creator/video/123',
  ])('accepts TikTok URL %s while the frontend pause is disabled', (sourceUrl) => {
    expect(parseReferenceSubmission({ sourceUrl })).toEqual({
      data: {
        sourceUrl: sourceUrl.trim(),
        title: null,
        categoryIds: [],
        memo: null,
      },
      error: null,
    })
  })

  it.each([
    'https://www.youtube.com/shorts/abc',
    'https://www.instagram.com/reel/abc/',
    'https://example.com/?url=tiktok.com',
    'https://tiktok.com.example.com/video',
  ])('does not block other URL hosts: %s', (sourceUrl) => {
    expect(parseReferenceSubmission({ sourceUrl }).error).toBeNull()
  })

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

  it('accepts a URL-only submission and normalizes optional values', () => {
    expect(parseReferenceSubmission({
      sourceUrl: 'https://example.com/video',
    })).toEqual({
      data: {
        sourceUrl: 'https://example.com/video',
        title: null,
        categoryIds: [],
        memo: null,
      },
      error: null,
    })
  })

  it('retains the missing URL validation error', () => {
    expect(parseReferenceSubmission({ sourceUrl: '  ' })).toEqual({
      data: null,
      error: '레퍼런스 URL을 입력해주세요',
    })
  })

  it('rejects invalid selected IDs defensively without exposing an ID input', () => {
    expect(parseReferenceSubmission({
      sourceUrl: 'https://example.com/video',
      title: '레퍼런스 제목',
      categoryIds: ['not-a-user-input-field'],
      memo: '',
    })).toEqual({ data: null, error: '선택한 카테고리를 확인해주세요' })
  })

  it('allows blank titles and enforces the Backend title and memo limits', () => {
    expect(parseReferenceSubmission({
      sourceUrl: 'https://example.com/video',
      title: '   ',
      categoryIds: [categoryA],
      memo: '',
    }).data?.title).toBeNull()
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
