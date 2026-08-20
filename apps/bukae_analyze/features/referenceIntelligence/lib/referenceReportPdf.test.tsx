import { isValidElement, type ReactElement, type ReactNode } from 'react'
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
  Image: 'Image',
  Page: 'Page',
  StyleSheet: { create: (value: unknown) => value },
  Text: 'Text',
  View: 'View',
  pdf: mocks.pdf,
}))

import { createReferenceReportBlob } from './referenceReportPdf'
import { ReferenceReportDocument } from '../ui/ReferenceReportDocument'

const result: ReferenceAnalysisResult = {
  schemaVersion: 'reference_analysis.v2',
  videoSummary: {
    content: '핵심 메시지',
    flow: '도입 후 전개',
    threeLineSummary: ['첫 번째 요약', '', ''],
  },
  transcriptSegments: [{ id: 'segment-1', startSec: 0, endSec: 3, text: '한국어 대사' }],
  scenes: [],
  frameworkStages: [{
    id: 'stage-1',
    name: '도입',
    role: '관심 유도',
    contentSummary: '질문으로 시작',
    startSec: 0,
    endSec: 3,
    sceneIds: [],
    transcriptSegmentIds: ['segment-1'],
    style: {
      camera: [{ startSec: 0, endSec: 1, role: 'framing', intensity: 'medium', choice: '정면 구도', effect: '안정감', pattern: '단일 피사체', sceneIds: ['scene-1'] }],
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
  durationSec: 3,
  result,
}

function collectElements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(collectElements)
  if (!isValidElement(node)) return []

  const element = node as ReactElement<Record<string, unknown>>
  const rendered = typeof element.type === 'function'
    ? (element.type as (props: Record<string, unknown>) => ReactNode)(element.props)
    : element.props.children as ReactNode

  return [element, ...collectElements(rendered)]
}

describe('createReferenceReportBlob', () => {
  beforeEach(() => {
    mocks.pdf.mockReset()
    mocks.toBlob.mockReset()
    mocks.toBlob.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }))
    mocks.pdf.mockReturnValue({ toBlob: mocks.toBlob })
  })

  it('registers local regular and bold NanumGothic fonts', async () => {
    await createReferenceReportBlob(input)

    expect(mocks.register).toHaveBeenNthCalledWith(1, {
      family: 'NanumGothic',
      src: '/fonts/NanumGothic-Regular.ttf',
      fontWeight: 400,
    })
    expect(mocks.register).toHaveBeenNthCalledWith(2, {
      family: 'NanumGothic',
      src: '/fonts/NanumGothic-Bold.ttf',
      fontWeight: 700,
    })
  })

  it('renders a valid report into a PDF blob', async () => {
    const blob = await createReferenceReportBlob(input)

    expect(blob.type).toBe('application/pdf')
    expect(mocks.pdf).toHaveBeenCalledTimes(1)
    expect(mocks.toBlob).toHaveBeenCalledTimes(1)
  })

  it('includes every V2 style observation field in the PDF document', () => {
    const elements = collectElements(ReferenceReportDocument({ data: input }))
    const text = JSON.stringify(elements.map((element) => element.props.children))

    expect(text).toContain('선택: 정면 구도')
    expect(text).toContain('효과: 안정감')
    expect(text).toContain('패턴: 단일 피사체')
    expect(text).toContain('장면 ID: scene-1')
  })

  it('renders a PDF with the untitled fallback', async () => {
    await expect(createReferenceReportBlob({ ...input, title: '' })).resolves.toBeInstanceOf(Blob)

    expect(mocks.pdf).toHaveBeenCalledOnce()
  })

  it('fails closed without creating a Blob when duration is unavailable', async () => {
    await expect(createReferenceReportBlob({ ...input, durationSec: null })).rejects.toMatchObject({ code: 'DURATION_REQUIRED' })

    expect(mocks.pdf).not.toHaveBeenCalled()
    expect(mocks.toBlob).not.toHaveBeenCalled()
  })

  it('splits report sections across pages with a repeated local-logo header', () => {
    const elements = collectElements(ReferenceReportDocument({ data: input }))

    expect(elements.filter((element) => element.type === 'Page')).toHaveLength(3)
    expect(elements.some((element) => element.type === 'Image' && element.props.src === '/logo.svg')).toBe(true)
    expect(elements.filter((element) => element.type === 'Image')).toHaveLength(3)
  })
})
