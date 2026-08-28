import { Children, createElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'

const mocks = vi.hoisted(() => ({ register: vi.fn(), pdf: vi.fn(), toBlob: vi.fn() }))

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
import { validateReferenceReportInput } from './referenceReport'
import { ReferenceReportDocument } from '../ui/ReferenceReportDocument'

const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
const input = {
  title: response.title,
  sourceUrl: response.sourceUrl,
  memo: response.memo,
  durationSec: response.durationSec,
  result: response.result,
}
const reportTitle = response.title ?? '제목없음'

type RenderedNode = {
  type: unknown
  props: Record<string, unknown>
  children: Array<RenderedNode | string | number>
}

function renderElement(element: unknown): RenderedNode | string | number | null {
  if (element == null || typeof element === 'boolean') return null
  if (typeof element === 'string' || typeof element === 'number') return element
  if (!isValidElement(element)) return null

  if (typeof element.type === 'function') {
    const Component = element.type as (props: Record<string, unknown>) => unknown
    return renderElement(Component(element.props as Record<string, unknown>))
  }

  const children = Children.toArray((element as ReactElement<{ children?: ReactNode }>).props.children)
    .map(renderElement)
    .filter((child): child is RenderedNode | string | number => child != null)

  return { type: element.type, props: element.props as Record<string, unknown>, children }
}

function findAll(node: RenderedNode | string | number | null, type: string): RenderedNode[] {
  if (!node || typeof node !== 'object') return []
  return [
    ...(node.type === type ? [node] : []),
    ...node.children.flatMap((child) => findAll(child, type)),
  ]
}

function textContent(node: RenderedNode | string | number | null): string {
  if (node == null) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  return node.children.map(textContent).join('')
}

function expectTextOrder(text: string, labels: string[]) {
  const positions = labels.map((label) => text.indexOf(label))
  positions.forEach((position, index) => {
    expect(position, `missing ${labels[index]}`).toBeGreaterThanOrEqual(0)
  })
  for (let index = 1; index < positions.length; index += 1) {
    expect(positions[index - 1]).toBeLessThan(positions[index])
  }
}

function renderReportPages(result = response.result!) {
  const validation = validateReferenceReportInput({ ...input, result })
  if (!validation.ok) throw new Error(validation.message)
  const tree = renderElement(createElement(ReferenceReportDocument, { data: validation.data }))
  const pageNodes = findAll(tree, 'Page')
  return { tree, pageNodes, pages: pageNodes.map(textContent) }
}

function expectNormalPageHeaders(tree: RenderedNode | string | number | null, count: number) {
  const headers = findAll(tree, 'View').filter((node) => {
    const style = node.props.style as { backgroundColor?: string } | undefined
    return style?.backgroundColor === '#171717'
  })

  expect(headers).toHaveLength(count)
  headers.forEach((header) => {
    expect(header.props.fixed).toBe(true)
    expect(header.props.style).not.toMatchObject({ position: 'absolute' })
  })
}

describe('V3 reference report PDF', () => {
  beforeEach(() => {
    mocks.pdf.mockReset()
    mocks.toBlob.mockReset()
    mocks.toBlob.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }))
    mocks.pdf.mockReturnValue({ toBlob: mocks.toBlob })
  })

  it('renders a valid V3 report into a PDF blob', async () => {
    await expect(createReferenceReportBlob(input)).resolves.toMatchObject({ type: 'application/pdf' })
    expect(mocks.pdf).toHaveBeenCalledOnce()
    expect(mocks.toBlob).toHaveBeenCalledOnce()
  })

  it('does not render when duration is unavailable', async () => {
    await expect(createReferenceReportBlob({ ...input, durationSec: null })).rejects.toMatchObject({ code: 'DURATION_REQUIRED' })
    expect(mocks.pdf).not.toHaveBeenCalled()
  })

  it('lays out summary cover, one page per framework, and transcript appendix', () => {
    const { tree, pages } = renderReportPages()

    expect(pages).toHaveLength(3)
    expectNormalPageHeaders(tree, 3)
    pages.forEach((page) => {
      expect(page).toContain(reportTitle)
      expect(page).toContain(input.sourceUrl)
    })
    expect(pages[0]).toContain('영상 한눈에 보기')
    expect(pages[0]).toContain(response.result!.videoSummary.content)
    expect(pages[0]).toContain('전체 흐름')
    expect(pages[0]).toContain(response.result!.videoSummary.flow)
    expect(pages[0]).toContain('핵심 포인트 3개')
    response.result!.videoSummary.threeLineSummary.forEach((point) => {
      expect(pages[0]).toContain(point)
    })
    expect(pages[0]).not.toContain('영상 프레임워크')

    expect(pages[1]).toContain('FRAMEWORK 01')
    expect(pages[1]).toContain(response.result!.frameworkStages[0]!.name)
    expectTextOrder(pages[1], [
      'FRAMEWORK 01',
      '프레임워크 내용',
      '연출 해석',
      '관찰 근거',
      '사용된 장면 해석',
      '관련 대사',
    ])
    expect(pages[1]).toContain('00:00 - 00:01')
    expect(pages[1]).toContain(response.result!.frameworkStages[0]!.integratedInterpretation)
    expect(pages[1]).toContain(response.result!.frameworkStages[0]!.videoEvidence[0]!.observation)
    expect(pages[1]).toContain(response.result!.scenes[0]!.visibleContent)
    expect(pages[1]).toContain(response.result!.transcriptSegments[0]!.text)

    expect(pages[2]).toContain('전체 스크립트')
    expect(pages[2]).toContain(response.result!.transcriptSegments[0]!.text)
  })

  it('omits empty framework subsections and transcript appendix', () => {
    const result = structuredClone(response.result!)
    result.transcriptSegments = []
    result.frameworkStages[0]!.transcriptSegmentIds = []
    result.frameworkStages[0]!.videoEvidence = []
    result.frameworkStages[0]!.sceneIds = []

    const { tree, pages } = renderReportPages(result)

    expect(pages).toHaveLength(2)
    expectNormalPageHeaders(tree, 2)
    pages.forEach((page) => {
      expect(page).toContain(reportTitle)
      expect(page).toContain(input.sourceUrl)
    })
    expect(pages[1]).toContain('FRAMEWORK 01')
    expect(pages[1]).toContain('프레임워크 내용')
    expect(pages[1]).toContain('연출 해석')
    expect(pages[1]).not.toContain('관찰 근거')
    expect(pages[1]).not.toContain('사용된 장면 해석')
    expect(pages[1]).not.toContain('관련 대사')
    expect(pages.join('\n')).not.toContain('전체 스크립트')
    expect(pages.join('\n')).not.toContain('기록 없음')
  })

  it('renders every framework as an independent page with its own header', () => {
    const result = structuredClone(response.result!)
    const secondStage = {
      ...structuredClone(result.frameworkStages[0]!),
      id: 'framework-stage-second',
      name: '전개',
      startSec: 0,
      endSec: 1,
    }
    secondStage.videoEvidence = secondStage.videoEvidence.map((evidence) => ({
      ...evidence,
      frameworkStageId: secondStage.id,
    }))
    result.frameworkStages.push({
      ...secondStage,
    })

    const { tree, pageNodes, pages } = renderReportPages(result)

    expect(pageNodes).toHaveLength(4)
    expectNormalPageHeaders(tree, 4)
    expect(pages[1]).toContain('FRAMEWORK 01')
    expect(pages[1]).not.toContain('FRAMEWORK 02')
    expect(pages[2]).toContain('FRAMEWORK 02')
  })
})
