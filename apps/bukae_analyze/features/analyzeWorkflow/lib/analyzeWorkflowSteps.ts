import { getStoredGenerationRequestId } from '@/lib/storage/generationRequestStorage'

export const ANALYZE_WORKFLOW_STEPS = [
  { label: 'AI 분석', path: '/analysis' },
  { label: '기획 프리세팅', path: '/planning-setup' },
  { label: 'AI 기획', path: '/ai-planning' },
  { label: '촬영가이드 & 스크립트', path: '/shooting-guide' },
] as const

export type AnalyzeWorkflowStep = (typeof ANALYZE_WORKFLOW_STEPS)[number]

export function isDirectGenerationRoute(
  pathname: string,
  params: {
    directGeneration: string | null
    projectId: string | null
    generationRequestId: string | null
  }
): boolean {
  return pathname.startsWith('/shooting-guide') &&
    params.directGeneration === '1' &&
    Boolean(params.projectId && params.generationRequestId)
}

export function buildAnalyzeWorkflowStepPath(
  path: string,
  options: {
    projectId: string | null
    briefVersionId?: string | null
    generationRequestId?: string | null
    mode?: string | null
  }
): string {
  const params = new URLSearchParams()
  const generationRequestId =
    options.generationRequestId ??
    (path === '/shooting-guide' ? getStoredGenerationRequestId(options.projectId) : null)

  if (options.projectId) {
    params.set('projectId', options.projectId)
  }

  if (generationRequestId) {
    params.set('generationRequestId', generationRequestId)
  }

  if (options.briefVersionId) {
    params.set('briefVersionId', options.briefVersionId)
  }

  if (options.mode) {
    params.set('mode', options.mode)
  }

  const query = params.toString()
  return query ? `${path}?${query}` : path
}

export function getAnalyzeWorkflowStepIndex(pathname: string): number {
  for (let i = ANALYZE_WORKFLOW_STEPS.length - 1; i >= 0; i--) {
    const step = ANALYZE_WORKFLOW_STEPS[i]
    if (!step) continue
    if (pathname.startsWith(step.path)) return i
  }
  return 0
}
