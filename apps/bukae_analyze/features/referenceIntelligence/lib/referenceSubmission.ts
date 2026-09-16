import type { CreateReferenceAnalysisRequestDto } from '@/lib/types/api/referenceIntelligence'

const MAX_SOURCE_URL_LENGTH = 2_000
const MAX_TITLE_LENGTH = 200
const MAX_CATEGORY_COUNT = 10
const MAX_MEMO_LENGTH = 1_000

// Set to true to re-enable the existing temporary frontend TikTok submission block.
export const TIKTOK_SUBMISSION_PAUSED = false

export interface ReferenceSubmissionInput {
  sourceUrl: string
  title?: string
  categoryIds?: string[]
  memo?: string | null
}

export interface ReferenceSubmissionValidation {
  data: CreateReferenceAnalysisRequestDto | null
  error: string | null
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function parseReferenceSubmission(input: ReferenceSubmissionInput): ReferenceSubmissionValidation {
  const sourceUrl = input.sourceUrl.trim()
  const title = input.title?.trim() ?? ''
  const memo = input.memo?.trim() ?? ''
  const categoryIds = [...new Set(input.categoryIds ?? [])]

  if (!sourceUrl) return { data: null, error: '레퍼런스 URL을 입력해주세요' }
  if (sourceUrl.length > MAX_SOURCE_URL_LENGTH) return { data: null, error: '레퍼런스 URL은 2,000자 이내로 입력해주세요' }
  try {
    const url = sourceUrl.startsWith('//') ? `https:${sourceUrl}`
      : /^[a-z][a-z\d+.-]*:\/\//i.test(sourceUrl) ? sourceUrl : `https://${sourceUrl}`
    const hostname = new URL(url).hostname.toLowerCase().replace(/\.$/, '')
    if (TIKTOK_SUBMISSION_PAUSED && (hostname === 'tiktok.com' || hostname.endsWith('.tiktok.com'))) {
      return { data: null, error: '현재 틱톡은 불가능해요' }
    }
  } catch {
    // Keep other URL validation on the existing server path.
  }
  if (title.length > MAX_TITLE_LENGTH) return { data: null, error: '제목은 200자 이내로 입력해주세요' }
  if (categoryIds.length > MAX_CATEGORY_COUNT) return { data: null, error: '카테고리는 최대 10개까지 선택할 수 있어요' }
  if (categoryIds.some((categoryId) => !UUID_PATTERN.test(categoryId))) {
    return { data: null, error: '선택한 카테고리를 확인해주세요' }
  }
  if (memo.length > MAX_MEMO_LENGTH) return { data: null, error: '메모는 1,000자 이내로 입력해주세요' }

  return {
    data: {
      sourceUrl,
      title: title || null,
      categoryIds,
      memo: memo || null,
    },
    error: null,
  }
}
