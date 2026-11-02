import { ReferencePlanningGuideSchema } from '@/lib/types/api/referencePlanningGuide'
import type { ReferencePlanningGuide } from '@/lib/types/domain/referencePlanningGuide'
import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'

/** Fetch the current guide under the analysis owner's existing artifact policy. */
export async function getReferencePlanningGuide(referenceAnalysisId: string): Promise<ReferencePlanningGuide> {
  const response = await apiFetch(API_ENDPOINTS.referenceIntelligence.planningGuide(referenceAnalysisId), { cache: 'no-store' })
  await throwServiceResponseError(response, '기획 지침 조회 실패')
  return ReferencePlanningGuideSchema.parse(await response.json())
}
