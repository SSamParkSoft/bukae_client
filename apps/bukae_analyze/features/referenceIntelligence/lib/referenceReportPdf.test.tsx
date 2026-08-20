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

function textContent(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textContent).join('')
  if (!isValidElement(node)) return ''
  return textContent((node as ReactElement<{ children?: ReactNode }>).props.children)
}

function hasDirectTextChild(element: ReactElement<Record<string, unknown>>, expected: string): boolean {
  const children = element.props.children
  if (!Array.isArray(children)) return false
  return children.some((child) => isValidElement(child) && textContent((child as ReactElement<{ children?: ReactNode }>).props.children) === expected)
}

function elementChildren(element: ReactElement<Record<string, unknown>> | undefined): ReactElement<Record<string, unknown>>[] {
  const children = element?.props.children
  if (Array.isArray(children)) return children.filter(isValidElement).map((child) => child as ReactElement<Record<string, unknown>>)
  return isValidElement(children) ? [children as ReactElement<Record<string, unknown>>] : []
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
    const observation = elements.find((element) => element.type === 'View'
      && textContent(element.props.children as ReactNode).includes('00:00 - 00:01')
      && hasDirectTextChild(element, '정면 구도'))
    const observationText = textContent(observation?.props.children as ReactNode)
    const observationRows = elementChildren(observation)

    expect(observation).toBeTruthy()
    expect(observationRows).toHaveLength(4)
    expect(textContent(observationRows[0]?.props.children as ReactNode)).toContain('카메라')
    expect(textContent(observationRows[0]?.props.children as ReactNode)).toContain('00:00 - 00:01')
    const headerChildren = elementChildren(observationRows[0])
    const effectRowChildren = elementChildren(observationRows[2])
    expect(headerChildren[0]?.props.style).toMatchObject({
      color: '#357d77',
      fontWeight: 700,
    })
    expect(headerChildren[0]?.props.style).not.toHaveProperty('backgroundColor')
    expect(headerChildren[0]?.props.style).not.toHaveProperty('borderColor')
    expect(headerChildren[0]?.props.style).not.toHaveProperty('borderWidth')
    expect(headerChildren[0]?.props.style).not.toHaveProperty('borderRadius')
    expect(headerChildren[0]?.props.style).not.toHaveProperty('paddingHorizontal')
    expect(headerChildren[0]?.props.style).not.toHaveProperty('paddingVertical')
    expect(effectRowChildren[0]?.props.style).toMatchObject({
      backgroundColor: '#f3f4f6',
      minWidth: 24,
      paddingHorizontal: 3,
      paddingVertical: 1,
      alignItems: 'center',
      justifyContent: 'center',
    })
    expect(effectRowChildren[0]?.type).toBe('View')
    expect(effectRowChildren[0]?.props.style).not.toHaveProperty('lineHeight')
    const effectLabelText = elementChildren(effectRowChildren[0])[0]
    expect(effectLabelText?.type).toBe('Text')
    expect(effectLabelText?.props.style).toMatchObject({ fontSize: 8, fontWeight: 700, textAlign: 'center' })
    expect(effectLabelText?.props.style).not.toHaveProperty('lineHeight')
    expect(textContent(observationRows[1]?.props.children as ReactNode)).toBe('정면 구도')
    expect(textContent(observationRows[2]?.props.children as ReactNode)).toContain('효과')
    expect(textContent(observationRows[2]?.props.children as ReactNode)).toContain('안정감')
    expect(textContent(observationRows[3]?.props.children as ReactNode)).toContain('패턴')
    expect(textContent(observationRows[3]?.props.children as ReactNode)).toContain('단일 피사체')
    expect(observationText).toContain('00:00 - 00:01')
    expect(observationText).toContain('카메라')
    expect(observationText).toContain('정면 구도')
    expect(observationText).not.toContain('•')
    expect(observationText).not.toContain('선택:')
    expect(observationText).not.toContain('효과:')
    expect(observationText).not.toContain('패턴:')
    expect(text).not.toContain('장면 ID:')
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
