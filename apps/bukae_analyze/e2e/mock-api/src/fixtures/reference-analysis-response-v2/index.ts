import type { ReferenceAnalysisStatusResponseDto } from '../../../../../lib/types/api/referenceIntelligence'

const ids = {
  analysis: '00000000-0000-4000-8000-000000000101',
  source: '00000000-0000-4000-8000-000000000102',
}

const timestamps = {
  createdAt: '2026-08-19T00:00:00.000Z',
  updatedAt: '2026-08-19T00:00:01.000Z',
}

const emptyStyle = {
  camera: [],
  composition: [],
  editing: [],
  caption: [],
  bgm: [],
  soundEffects: [],
  emotion: [],
}

const completedResult = {
  schemaVersion: 'reference_analysis.v2' as const,
  videoSummary: {
    content: '제품의 핵심 장점을 보여주는 레퍼런스입니다.',
    flow: '문제 제기 후 사용 장면과 결과를 연결합니다.',
    threeLineSummary: ['첫 번째 요약', '두 번째 요약', '세 번째 요약'] as [string, string, string],
  },
  transcriptSegments: [{ id: 'segment-1', startSec: 0, endSec: 4, text: '이 제품으로 문제를 해결해보세요.' }],
  frameworkStages: [{
    id: 'stage-1',
    name: '도입',
    startSec: 0,
    endSec: 4,
    role: 'HOOK',
    contentSummary: '문제를 짧게 제시합니다.',
    transcriptSegmentIds: ['segment-1'],
    style: {
      ...emptyStyle,
      camera: [{ startSec: 0, endSec: 2, description: '정면 클로즈업', role: 'framing', intensity: 'medium' as const }],
    },
  }],
  overallStyle: {
    summary: '명확하고 빠른 소개',
    visualTone: '밝은 톤',
    editingRhythm: '빠른 리듬',
    captionStrategy: '짧은 자막',
    soundStrategy: '효과음 중심',
    emotionalArc: '호기심에서 확신으로',
  },
  exportPrompt: '문제를 먼저 보여주고 사용 결과로 전환하세요.',
}

function baseResponse(status: ReferenceAnalysisStatusResponseDto['status']): ReferenceAnalysisStatusResponseDto {
  return {
    schemaVersion: 'reference-analysis-response.v2',
    referenceAnalysisId: ids.analysis,
    sourceId: ids.source,
    sourceUrl: 'https://example.com/reference-v2',
    platform: 'YOUTUBE',
    platformVideoId: 'reference-v2-video',
    durationSec: null,
    title: 'V2 레퍼런스 fixture',
    memo: 'Task Owner shared fixture',
    status,
    failure: null,
    ...timestamps,
    result: null,
  }
}

export const referenceAnalysisV2Fixtures = {
  completed: {
    ...baseResponse('COMPLETED'),
    durationSec: 12,
    result: completedResult,
  },
  nonterminal: {
    QUEUED: baseResponse('QUEUED'),
    METADATA_PENDING: baseResponse('METADATA_PENDING'),
    ANALYZING: { ...baseResponse('ANALYZING'), durationSec: 12 },
    PERSISTING: { ...baseResponse('PERSISTING'), durationSec: 12 },
  },
  failedExpired: {
    FAILED: {
      ...baseResponse('FAILED'),
      failure: { code: 'INTERNAL' as const, message: 'fixture failure', retryable: false },
    },
    EXPIRED: {
      ...baseResponse('EXPIRED'),
      failure: { code: 'EXPIRED' as const, message: 'fixture expired', retryable: false },
    },
  },
  legacyV1Unavailable: {
    ...baseResponse('FAILED'),
    durationSec: 12,
    failure: {
      code: 'REFERENCE_ANALYSIS_VERSION_UNSUPPORTED' as const,
      message: 'The stored V1 result is unavailable in the V2 public contract.',
      retryable: false,
    },
  },
  invalidLinkage: {
    ...baseResponse('COMPLETED'),
    durationSec: 12,
    result: {
      ...completedResult,
      frameworkStages: [{
        ...completedResult.frameworkStages[0]!,
        transcriptSegmentIds: ['missing-segment'],
      }],
    },
  },
} as const

export type ReferenceAnalysisV2FixtureName = keyof typeof referenceAnalysisV2Fixtures
