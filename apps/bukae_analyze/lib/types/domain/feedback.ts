export const FEEDBACK_CATEGORIES = {
  BUG: '오류가 있어요',
  IMPROVEMENT: '사용하기 불편해요',
  FEATURE_REQUEST: '기능을 제안해요',
  OTHER: '기타 의견이에요',
} as const

export const FEEDBACK_AREAS = {
  REFERENCE: '레퍼런스 분석',
  PLANNING: '콘텐츠 기획',
  PROJECTS: '프로젝트 관리',
  ACCOUNT_BILLING: '계정·결제',
  CONNECTED_APPS: '외부 서비스 연결',
  OTHER: '기타',
} as const

export const FEEDBACK_MESSAGE_LIMIT = 300
export type FeedbackCategory = keyof typeof FEEDBACK_CATEGORIES
export type FeedbackArea = keyof typeof FEEDBACK_AREAS
export type FeedbackSourcePage = 'HOME' | 'REFERENCE' | 'ANALYSIS' | 'PLANNING' | 'PROJECTS' | 'MY_PAGE' | 'PRICING' | 'OTHER'

export interface FeedbackPayload {
  category: FeedbackCategory
  areas: FeedbackArea[]
  message: string | null
  sourcePage: FeedbackSourcePage
}

export function feedbackNeedsMessage(category: FeedbackCategory | null, areas: FeedbackArea[]): boolean {
  return category === 'OTHER' || areas.includes('OTHER')
}

export function feedbackMessageLength(message: string): number {
  return Array.from(message.normalize('NFC')).length
}

export function feedbackSourcePage(pathname: string): FeedbackSourcePage {
  // Only a known route category crosses the submission boundary.
  switch (pathname.split('/')[1]) {
    case '': return 'HOME'
    case 'reference': return 'REFERENCE'
    case 'analysis': return 'ANALYSIS'
    case 'ai-planning':
    case 'planning-setup':
    case 'shooting-guide': return 'PLANNING'
    case 'projects': return 'PROJECTS'
    case 'my-page': return 'MY_PAGE'
    case 'pricing': return 'PRICING'
    default: return 'OTHER'
  }
}
