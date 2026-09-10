import type { ReferenceAnalysis } from '@/lib/types/domain/referenceIntelligence'
import type { ReferenceIdeation, ReferenceIdeationResult } from '@/lib/types/domain/referenceIdeation'
import { validateReferenceReportInput, type ReferenceReportData } from './referenceReport'

export interface ReferenceIdeationReportSource extends ReferenceReportData {
  label: 'A' | 'B'
  sourceId: string
  referenceAnalysisId: string
  platform: ReferenceAnalysis['platform']
  platformVideoId: string
  createdAt: string
  updatedAt: string
}

export interface ReferenceIdeationReportData {
  title: string
  ideas: ReferenceIdeationResult['ideas']
  sources: [ReferenceIdeationReportSource, ReferenceIdeationReportSource]
}

export function buildReferenceIdeationReport(
  ideation: ReferenceIdeation,
  analyses: [ReferenceAnalysis, ReferenceAnalysis],
): ReferenceIdeationReportData {
  if (ideation.status !== 'COMPLETED' || !ideation.result || ideation.result.ideas.length !== 4) {
    throw new Error('완료된 기획 인사이트의 4개 기획이 필요합니다.')
  }
  if (ideation.sources.length !== 2 || ideation.sourceIds.length !== 2 || analyses.length !== 2
    || ideation.sourceIds[0] === ideation.sourceIds[1]) {
    throw new Error('서로 다른 A·B 원본 분석이 모두 필요합니다.')
  }
  const [first, second, third, fourth] = ideation.result.ideas
  if (first.type !== 'TOPIC_STYLE_TRANSFER' || second.type !== 'TOPIC_STYLE_TRANSFER'
    || third.type !== 'FRAMEWORK_APPLICATION' || fourth.type !== 'FORMAT_CREATION'
    || first.topicSourceId !== ideation.sourceIds[0] || first.styleSourceId !== ideation.sourceIds[1]
    || second.topicSourceId !== ideation.sourceIds[1] || second.styleSourceId !== ideation.sourceIds[0]) {
    throw new Error('4개 기획의 순서 또는 A·B 출처가 일치하지 않습니다.')
  }

  const sources = ideation.sources.map((source, index): ReferenceIdeationReportSource => {
    const analysis = analyses[index]
    const label = index === 0 ? 'A' : 'B'
    if (!analysis || analysis.status !== 'COMPLETED' || !analysis.result) {
      throw new Error(`${label} 원본 분석이 완료되지 않았습니다.`)
    }
    if (source.sourceId !== ideation.sourceIds[index] || source.sourceId !== analysis.sourceId
      || source.referenceAnalysisId !== analysis.referenceAnalysisId) {
      throw new Error(`${label} 원본 분석의 출처가 기획 인사이트와 일치하지 않습니다.`)
    }
    const validation = validateReferenceReportInput(analysis)
    if (!validation.ok) throw new Error(`${label}: ${validation.message}`)
    if (!['http:', 'https:'].includes(new URL(validation.data.sourceUrl).protocol)) {
      throw new Error(`${label} 원본 URL을 확인할 수 없습니다.`)
    }
    const { result, durationSec } = validation.data
    const sceneIds = new Set(result.scenes.map((scene) => scene.id))
    const invalidScene = result.scenes.some((scene) => !Number.isFinite(scene.startSec)
      || !Number.isFinite(scene.endSec) || scene.startSec < 0 || scene.startSec >= scene.endSec
      || scene.endSec > durationSec)
    const invalidEvidence = result.frameworkStages.some((stage) =>
      stage.sceneIds.some((id) => !sceneIds.has(id))
      || stage.videoEvidence.some((evidence) => evidence.referenceAnalysisId !== analysis.referenceAnalysisId
        || evidence.startSec < stage.startSec || evidence.endSec > stage.endSec))
    if (invalidScene || invalidEvidence) {
      throw new Error(`${label} 원본 분석의 장면 또는 관찰 근거를 검증하지 못했습니다.`)
    }
    return {
      ...validation.data,
      label,
      sourceId: analysis.sourceId,
      referenceAnalysisId: analysis.referenceAnalysisId,
      platform: analysis.platform,
      platformVideoId: analysis.platformVideoId,
      createdAt: analysis.createdAt,
      updatedAt: analysis.updatedAt,
    }
  }) as ReferenceIdeationReportData['sources']

  return structuredClone({ title: '기획 인사이트 리포트', ideas: ideation.result.ideas, sources })
}
