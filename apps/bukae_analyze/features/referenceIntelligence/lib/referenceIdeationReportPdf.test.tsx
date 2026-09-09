import { Children, createElement, isValidElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import ideationResponse from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import type { ReferenceAnalysis } from '@/lib/types/domain/referenceIntelligence'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'

const mocks = vi.hoisted(() => ({ pdf: vi.fn(), toBlob: vi.fn() }))
vi.mock('@react-pdf/renderer', () => ({
  Document: 'Document', Page: 'Page', Text: 'Text', View: 'View', Image: 'Image', Link: 'Link',
  Font: { register: vi.fn() }, StyleSheet: { create: (styles: unknown) => styles }, pdf: mocks.pdf,
}))

import { buildReferenceIdeationReport } from './referenceIdeationReport'
import { createReferenceIdeationReportBlob } from './referenceIdeationReportPdf'
import { ReferenceIdeationReportDocument } from '../ui/ReferenceIdeationReportDocument'

type Node = { type: unknown; props: Record<string, unknown>; children: Array<Node | string> }
function render(value: unknown): Node | string | null {
  if (value == null || typeof value === 'boolean') return null
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (!isValidElement<{ children?: ReactNode }>(value)) return null
  if (typeof value.type === 'function') {
    return render((value.type as (props: unknown) => unknown)(value.props))
  }
  return { type: value.type, props: value.props, children: Children.toArray(value.props.children).map(render).filter((node): node is Node | string => node != null) }
}
function nodes(node: Node | string | null, type: string): Node[] {
  return !node || typeof node === 'string' ? [] : [...(node.type === type ? [node] : []), ...node.children.flatMap((child) => nodes(child, type))]
}
function text(node: Node | string | null): string {
  return node == null ? '' : typeof node === 'string' ? node : node.children.map(text).join('')
}
function data() {
  const ideation = structuredClone(ideationResponse) as ReferenceIdeation
  const analyses = ideation.sources.map((source, index) => {
    const analysis = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    analysis.sourceId = source.sourceId
    analysis.referenceAnalysisId = source.referenceAnalysisId
    analysis.sourceUrl = source.sourceUrl!
    analysis.title = `${index === 0 ? 'A' : 'B'} 영상 제목`
    analysis.result!.frameworkStages[0]!.videoEvidence[0]!.referenceAnalysisId = source.referenceAnalysisId
    analysis.result!.scenes.push({ ...analysis.result!.scenes[0]!, id: 'unlinked', visibleContent: `${index} 미연결 장면` })
    return analysis
  }) as [ReferenceAnalysis, ReferenceAnalysis]
  return buildReferenceIdeationReport(ideation, analyses)
}

describe('common analysis PDF', () => {
  it('renders all four narratives before summary-only A/B appendices with links and numbered A4 pages', () => {
    const report = data()
    report.ideas[0].explanation = '긴 기획 설명. '.repeat(3_000)
    const tree = render(createElement(ReferenceIdeationReportDocument, { data: report }))
    const pages = nodes(tree, 'Page')
    const content = text(tree)
    const strings = (value: unknown): string[] => typeof value === 'string' ? [value]
      : Array.isArray(value) ? value.flatMap(strings)
        : value && typeof value === 'object' ? Object.entries(value).filter(([key]) => !['type', 'topicSourceId', 'styleSourceId'].includes(key)).flatMap(([, child]) => strings(child)) : []
    report.ideas.forEach((idea) => strings(idea).forEach((value) => expect(content).toContain(value)))
    expect(text(pages[0]!)).toContain('A 주제 × B 표현')
    expect(text(pages[1]!)).toContain('B 주제 × A 표현')
    expect(text(pages[2]!)).toContain('공통 프레임워크 활용')
    expect(text(pages[3]!)).toContain('새로운 포맷')
    expect(pages).toHaveLength(6)
    expect(text(pages[4]!)).toContain('부록 A')
    expect(content.indexOf('부록 A')).toBeLessThan(content.indexOf('부록 B'))
    expect(text(pages[0]!)).not.toContain(`A: ${report.sources[0].title}`)
    expect(text(pages[0]!)).not.toContain(`B: ${report.sources[1].title}`)
    expect(content).not.toContain('다음 4개 기획은 원본 분석을 바탕으로 만든 창작 제안입니다.')
    expect(content).not.toContain('원본 분석 전체')
    for (const [index, source] of report.sources.entries()) {
      const result = source.result
      const appendix = text(pages[index + 4]!)
      expect(appendix).toContain(source.title)
      for (const title of ['영상 한눈에 보기', '전체 흐름', '핵심 포인트 3개']) expect(appendix).toContain(title)
      strings(result.videoSummary).forEach((value) => expect(appendix).toContain(value))
      result.scenes.forEach((scene) => expect(appendix).not.toContain(scene.visibleContent))
      result.transcriptSegments.forEach((segment) => expect(appendix).not.toContain(segment.text))
      result.frameworkStages.forEach((stage) => {
        expect(appendix).not.toContain(stage.integratedInterpretation)
        stage.videoEvidence.forEach((evidence) => expect(appendix).not.toContain(evidence.observation))
      })
      expect(nodes(tree, 'Link').some((link) => link.props.src === source.sourceUrl)).toBe(true)
    }
    expect(content).not.toContain(report.sources[0].referenceAnalysisId)
    pages.forEach((page) => {
      expect(page.props).toMatchObject({ size: 'A4', wrap: true })
      expect(page.props.style).toMatchObject({ paddingTop: 84, paddingBottom: 40 })
      expect(page.props.style).not.toHaveProperty('lineHeight')
      const header = nodes(page, 'View').find((node) => node.props.fixed)!
      expect(header.props.style).toMatchObject({ position: 'absolute', top: 0, height: 60 })
      const footer = nodes(page, 'Text').find((node) => typeof node.props.render === 'function')!
      const footerContainer = nodes(page, 'View').find((node) => node.children.includes(footer))!
      expect(footerContainer.props.fixed).toBe(true)
      expect(footerContainer.props.style).toMatchObject({ position: 'absolute', bottom: 10, height: 24 })
      expect(footerContainer.props.style).not.toHaveProperty('lineHeight')
      expect(footer.props.style).toBeUndefined()
      expect((footer.props.render as (args: { pageNumber: number; totalPages: number }) => string)({ pageNumber: 2, totalPages: 10 })).toBe('2 / 10')
    })
    expect(nodes(tree, 'View').some((view) => view.props.wrap === false)).toBe(false)
  })

  it('groups format applications in one numbered card and distinguishes examples from plain explanations', () => {
    const report = data()
    const tree = render(createElement(ReferenceIdeationReportDocument, { data: report }))
    const pages = nodes(tree, 'Page')
    const applicationCard = nodes(pages[3]!, 'View').find((view) =>
      view.children.some((child) => typeof child !== 'string' && child.type === 'Text' && text(child) === '적용 예시'))!
    expect(applicationCard).toBeDefined()
    expect(applicationCard.props.style).toMatchObject({ borderRadius: 8, backgroundColor: '#f4f9f8' })
    report.ideas[3].applicationExamples.forEach((example, index) => {
      expect(text(applicationCard)).toContain(example)
      expect(nodes(applicationCard, 'Text').some((node) => text(node) === String(index + 1).padStart(2, '0'))).toBe(true)
    })
    expect(nodes(pages[3]!, 'Text').filter((node) => text(node).startsWith('적용 예시'))).toHaveLength(1)
    for (const page of pages.slice(0, 4)) {
      const derivation = nodes(page, 'View').find((view) =>
        view.children.some((child) => typeof child !== 'string' && child.type === 'Text' && text(child) === '기획 도출 과정'))!
      expect(derivation.props.style).toMatchObject({ backgroundColor: '#edf5f3' })
    }
    const explanation = nodes(pages[0]!, 'Text').find((node) => text(node) === '기획 설명')!
    expect(explanation.props.style).toMatchObject({ borderBottomWidth: 1 })
    const production = nodes(pages[0]!, 'View').find((view) =>
      view.children.some((child) => typeof child !== 'string' && child.type === 'Text' && text(child) === '제작 예시'))!
    expect(production.props.style).toMatchObject({ borderRadius: 8, backgroundColor: '#f4f9f8' })
    const hook = nodes(pages[0]!, 'View').find((view) =>
      view.children.some((child) => typeof child !== 'string' && child.type === 'Text' && text(child) === '후킹 예시'))!
    expect(hook.props.style).toMatchObject({ borderLeftWidth: 3 })
  })

  it('returns renderer blob and propagates render failure for a safe retry', async () => {
    const blob = new Blob(['pdf'], { type: 'application/pdf' })
    mocks.pdf.mockReturnValue({ toBlob: mocks.toBlob })
    mocks.toBlob.mockResolvedValueOnce(blob).mockRejectedValueOnce(new Error('render failed'))
    const report = data()
    await expect(createReferenceIdeationReportBlob(report)).resolves.toBe(blob)
    expect(mocks.pdf.mock.calls[0]![0].type).toBe(ReferenceIdeationReportDocument)
    await expect(createReferenceIdeationReportBlob(report)).rejects.toThrow('render failed')
  })
})
