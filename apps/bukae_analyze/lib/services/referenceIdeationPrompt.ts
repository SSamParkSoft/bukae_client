import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import type { ReferenceAnalysis } from '@/lib/types/domain/referenceIntelligence'
import { mapReferenceAnalysis } from './mappers/referenceIntelligenceMapper'
import { getReferenceAnalysis } from './referenceIntelligence'

export async function getReferenceIdeationPromptSources(ideation: ReferenceIdeation): Promise<[ReferenceAnalysis, ReferenceAnalysis]> {
  if (ideation.status !== 'COMPLETED' || !ideation.result) throw new Error('기획 인사이트 결과를 사용할 수 없습니다.')
  const requests = new Map<string, Promise<ReferenceAnalysis>>()
  const sources = await Promise.all(ideation.sources.map(async (source) => {
    let request = requests.get(source.referenceAnalysisId)
    if (!request) {
      request = getReferenceAnalysis(source.referenceAnalysisId).then(mapReferenceAnalysis)
      requests.set(source.referenceAnalysisId, request)
    }
    const analysis = await request
    if (analysis.referenceAnalysisId !== source.referenceAnalysisId || analysis.sourceId !== source.sourceId || analysis.status !== 'COMPLETED' || !analysis.result) {
      throw new Error('원본 분석 결과를 사용할 수 없습니다.')
    }
    return analysis
  }))
  return [sources[0], sources[1]]
}
