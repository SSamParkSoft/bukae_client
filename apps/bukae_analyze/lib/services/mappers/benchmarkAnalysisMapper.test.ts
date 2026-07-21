import { describe, expect, it } from 'vitest'
import type { BenchmarkAnalysisResponseDto } from '@/lib/types/api/benchmarkAnalysis'
import { mapBenchmarkAnalysisPollingState, mapBenchmarkAnalysisSnapshot } from './benchmarkAnalysisMapper'

function createBenchmarkAnalysisResponse(
  overrides: Partial<BenchmarkAnalysisResponseDto> = {}
): BenchmarkAnalysisResponseDto {
  return {
    submissionStatus: 'COMPLETED',
    analysisStatus: 'COMPLETED',
    projectStatus: 'ACTIVE',
    currentStep: null,
    readyForCategorySelection: false,
    lastErrorMessage: null,
    analysisProgress: null,
    failure: null,
    ...overrides,
  }
}

describe('mapBenchmarkAnalysisPollingState', () => {
  it('normalizes Korean thumbnail color names to hex colors', () => {
    const snapshot = mapBenchmarkAnalysisSnapshot(createBenchmarkAnalysisResponse({
      normalized_analysis_tabs: {
        thumbnail: {
          ctrGrade: 'A',
          evidence: [],
          colors: ['빨간색', '흰색', '#0f0', '빨간색'],
        },
      },
    }))

    expect(snapshot.result?.videoAnalysis.thumbnail.colors).toEqual([
      '#EF4444',
      '#FFFFFF',
      '#00FF00',
    ])
  })

  it('normalizes ActivityError userMessage for failed benchmark analysis', () => {
    const polling = mapBenchmarkAnalysisPollingState(createBenchmarkAnalysisResponse({
      analysisStatus: 'FAILED',
      failure: {
        userMessage: 'unknown:ActivityError:Activity task failed',
        summary: null,
        message: null,
      },
    }))

    expect(polling.errorMessage).toBe(
      '분석 작업 중 일시적인 오류가 발생했습니다. 새 프로젝트로 다시 시작해주세요.'
    )
  })

  it('normalizes video length limit messages for failed benchmark analysis', () => {
    const polling = mapBenchmarkAnalysisPollingState(createBenchmarkAnalysisResponse({
      analysisStatus: 'FAILED',
      failure: {
        userMessage: 'validation: 영상이 3분을 초과했습니다. 3분 이하 영상만 분석할 수 있습니다.',
        summary: null,
        message: null,
      },
    }))

    expect(polling.errorMessage).toBe(
      '영상이 3분을 초과했습니다. 3분 이하 영상만 분석할 수 있습니다.'
    )
  })

  it('uses the model-written scene title and keeps the free-form role in the description', () => {
    const snapshot = mapBenchmarkAnalysisSnapshot(createBenchmarkAnalysisResponse({
      normalized_analysis_tabs: {
        structure: {
          scenes: [{
            scene_number: 1,
            scene_title: '첫 입장부터 시선을 붙잡는 장면',
            scene_role: '매장에 들어서며 호기심을 만든다',
            time_range: '00:00-00:05',
            scene_point: '첫 장면에서 핵심 메뉴를 보여준다',
          }],
        },
      },
    }))

    expect(snapshot.result?.videoAnalysis.structure.storyStructure).toEqual([{
      timeframe: '00:00-00:05',
      title: '첫 입장부터 시선을 붙잡는 장면',
      description: '매장에 들어서며 호기심을 만든다\n첫 장면에서 핵심 메뉴를 보여준다',
    }])
  })
})
