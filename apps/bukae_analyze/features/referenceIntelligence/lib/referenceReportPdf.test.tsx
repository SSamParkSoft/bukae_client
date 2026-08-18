import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReferenceAnalysisResult } from '@/lib/types/domain/referenceIntelligence'

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
  pdf: vi.fn(),
  toBlob: vi.fn(),
}))

vi.mock('@react-pdf/renderer', () => ({
  Document: 'Document',
  Font: { register: mocks.register },
  Page: 'Page',
  StyleSheet: { create: (value: unknown) => value },
  Text: 'Text',
  View: 'View',
  pdf: mocks.pdf,
}))

import { createReferenceReportBlob } from './referenceReportPdf'

const result: ReferenceAnalysisResult = {
  schemaVersion: 'reference_analysis.v1',
  videoSummary: {
    content: '핵심 메시지',
    flow: '도입 후 전개',
    threeLineSummary: ['첫 번째 요약', '', ''],
  },
  transcriptSegments: [{ id: 'segment-1', startSec: 0, endSec: 3, text: '한국어 대사' }],
  frameworkStages: [{
    id: 'stage-1',
    name: '도입',
    role: '관심 유도',
    contentSummary: '질문으로 시작',
    startSec: 0,
    endSec: 3,
    transcriptSegmentIds: ['segment-1'],
    style: {
      camera: [{ startSec: 0, endSec: 1, description: '정면 구도', role: 'framing', intensity: 'medium' }],
      composition: [],
      editing: [],
      caption: [],
      bgm: [],
      soundEffects: [],
      emotion: [],
    },
  }],
  overallStyle: {
    summary: '차분한 스타일',
    visualTone: '',
    editingRhythm: '',
    captionStrategy: '',
    soundStrategy: '',
    emotionalArc: '',
  },
  exportPrompt: '이 스타일로 촬영하세요.',
}

const input = {
  title: '한국어 레퍼런스',
  sourceUrl: 'https://example.com/reference',
  memo: '검토 메모',
  result,
}

describe('createReferenceReportBlob', () => {
  beforeEach(() => {
    mocks.pdf.mockReset()
    mocks.toBlob.mockReset()
    mocks.toBlob.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }))
    mocks.pdf.mockReturnValue({ toBlob: mocks.toBlob })
  })

  it('registers the local NanumGothic font contract', async () => {
    await createReferenceReportBlob(input)

    expect(mocks.register).toHaveBeenCalledWith({
      family: 'NanumGothic',
      src: '/fonts/NanumGothic-Regular.ttf',
    })
  })

  it('renders a valid report into a PDF blob', async () => {
    const blob = await createReferenceReportBlob(input)

    expect(blob.type).toBe('application/pdf')
    expect(mocks.pdf).toHaveBeenCalledTimes(1)
    expect(mocks.toBlob).toHaveBeenCalledTimes(1)
  })

  it('blocks PDF rendering when required report data is missing', async () => {
    await expect(createReferenceReportBlob({ ...input, title: '' })).rejects.toThrow('제목')

    expect(mocks.pdf).not.toHaveBeenCalled()
  })
})
