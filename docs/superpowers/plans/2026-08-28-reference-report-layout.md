# Reference Report Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 레퍼런스 PDF 리포트를 요약형 표지, 프레임워크별 독립 A4 챕터, 전체 스크립트 부록 순서로 재배치한다.

**Architecture:** Keep the existing V3 report data source and PDF generation entrypoint. Change only report section shaping in `referenceReport.ts` and layout composition in `ReferenceReportDocument.tsx`: summary becomes `{ content, flow, points }`, each framework item renders on its own `Page`, empty sections are skipped, and transcript renders last only when present. Tests first lock mapper shape and rendered React-PDF document tree using existing mocks, without adding dependencies.

**Tech Stack:** TypeScript, React, `@react-pdf/renderer`, Vitest, Zod fixture parsing, pnpm, Next.js 16 Analyze app

## Global Constraints

- Repo scope: `/Users/phw/bukae_client`.
- App scope: `apps/bukae_analyze`.
- Product execution ownership is only:
  - `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.ts`
  - `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceReportDocument.tsx`
  - `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.test.ts`
  - `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReportPdf.test.tsx`
- Do not change API contracts, analysis response types, prompt generation, or analysis detail UI.
- Do not add dependencies.
- Keep current V3 data source; use only fields already present in `ReferenceAnalysisResult`.
- Preserve URL, duration, timestamp validation, and `RESULT_CONTENT_REQUIRED` behavior.
- Preserve A4 pages and fixed Bukae header.
- Keep timestamps visible but small for framework, evidence, scene, and transcript location context.
- Omit empty sections instead of rendering empty boxes or `기록 없음`.
- Do not commit product code unless separately requested during execution.

---

## Current Evidence

- `referenceReport.ts:59-63` currently defines `ReferenceReportSections.summary` as `string[]`.
- `referenceReport.ts:82-87` currently flattens `content`, `flow`, and `threeLineSummary` into one bullet array.
- `referenceReport.ts:98-135` already maps framework order from `result.frameworkStages` and scene order from `stage.sceneIds`.
- `referenceReport.ts:167-172` validates report content using `sections.summary.length`, transcript length, and framework length.
- `ReferenceReportDocument.tsx:325-339` currently renders exactly three pages: summary, all frameworks together, transcript.
- `ReferenceReportDocument.tsx:366-380` currently renders the summary as one bullet card.
- `ReferenceReportDocument.tsx:398-451` currently renders all frameworks in one `영상 프레임워크` section with old labels `통합 해석`, `영상 근거`, and `장면 근거`.
- `referenceReport.test.ts:16-31` currently verifies metadata plus integrated interpretation, evidence, scenes, and legacy-field absence.
- `referenceReportPdf.test.tsx:7-16` already mocks React-PDF components as string components and can support tree inspection without new libraries.

## Acceptance Criteria

- `buildReferenceReportSections(result).summary` returns `{ content: string; flow: string; points: string[] }`.
- Summary keeps `videoSummary.content`, `videoSummary.flow`, and `videoSummary.threeLineSummary` semantically separate.
- Content validation treats summary as present if any of `content`, `flow`, `points`, `transcript`, or `framework` has renderable content.
- Valid fixture PDF document renders first page as a summary cover with metadata plus `영상 한눈에 보기`, `전체 흐름`, and `핵심 포인트 3개`.
- Each framework item starts on its own A4 `Page`.
- Framework page vertical order is `FRAMEWORK NN` -> framework title/header -> `프레임워크 내용` -> `연출 해석` -> `관찰 근거` -> `사용된 장면 해석` -> `관련 대사`.
- Framework page keeps small timecode text in header/evidence/scene/transcript rows.
- Empty framework subsections are omitted completely.
- Full transcript renders as the last appendix page only when transcript rows exist.
- Existing API/types outside report-local view model, prompt, analysis UI, and report generation entrypoint remain unchanged.
- Focused report tests pass.
- Full current-tree Vitest excluding `.worktrees` passes.
- Lint, typecheck, and Analyze Webpack build pass.

---

### Task 1: Reshape Report Sections With Mapper Tests

**Files:**
- Modify: `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.test.ts`
- Modify: `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.ts`

**Interfaces:**
- Consumes: `ReferenceAnalysisResult`
- Produces: `ReferenceReportSections` with `summary: { content: string; flow: string; points: string[] }`

- [ ] **Step 1: Write failing summary structure assertions**

In `referenceReport.test.ts`, replace the current flat summary assertion:

```ts
expect(sections.summary).toContain(response.result!.videoSummary.content)
```

with:

```ts
expect(sections.summary).toEqual({
  content: response.result!.videoSummary.content,
  flow: response.result!.videoSummary.flow,
  points: response.result!.videoSummary.threeLineSummary,
})
```

Keep the existing framework assertions:

```ts
expect(sections.framework[0]).toMatchObject({
  integratedInterpretation: response.result!.frameworkStages[0]!.integratedInterpretation,
  evidence: [{ observation: response.result!.frameworkStages[0]!.videoEvidence[0]!.observation }],
  scenes: [{ visibleContent: response.result!.scenes[0]!.visibleContent }],
})
expect(JSON.stringify(sections)).not.toContain('overallStyle')
expect(JSON.stringify(sections)).not.toContain('exportPrompt')
```

- [ ] **Step 2: Add empty summary validation coverage**

Add this test case to prove `RESULT_CONTENT_REQUIRED` still works with the new summary shape when every renderable section is empty.

```ts
it('fails when summary, framework, and transcript content are empty', () => {
  const emptyResult = structuredClone(response.result!)
  emptyResult.videoSummary.content = ''
  emptyResult.videoSummary.flow = ''
  emptyResult.videoSummary.threeLineSummary = ['', '', '']
  emptyResult.transcriptSegments = []
  emptyResult.scenes = []
  emptyResult.frameworkStages = []

  expect(validateReferenceReportInput({ ...input, result: emptyResult })).toMatchObject({
    ok: false,
    code: 'RESULT_CONTENT_REQUIRED',
  })
})
```

- [ ] **Step 3: Run mapper test and confirm failure**

Run:

```bash
pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReport.test.ts --exclude '.worktrees/**'
```

Expected before implementation: FAIL because `sections.summary` is still `string[]`.

- [ ] **Step 4: Update report summary types and mapper**

In `referenceReport.ts`, add a summary interface and update `ReferenceReportSections`.

```ts
export interface ReferenceReportSummary {
  content: string
  flow: string
  points: string[]
}

export interface ReferenceReportSections {
  summary: ReferenceReportSummary
  transcript: ReferenceReportTranscriptItem[]
  framework: ReferenceReportFrameworkItem[]
}
```

Replace the flat summary array in `buildReferenceReportSections()`.

```ts
const summary = {
  content: trimText(result.videoSummary.content),
  flow: trimText(result.videoSummary.flow),
  points: result.videoSummary.threeLineSummary.map(trimText).filter(nonEmpty),
}
```

Update `hasRenderableContent` in `validateReferenceReportInput()`.

```ts
const hasRenderableSummary = Boolean(
  sections.summary.content
    || sections.summary.flow
    || sections.summary.points.length
)
const hasRenderableContent = hasRenderableSummary
  || sections.transcript.length > 0
  || sections.framework.length > 0
```

- [ ] **Step 5: Run mapper test**

Run:

```bash
pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReport.test.ts --exclude '.worktrees/**'
```

Expected after implementation: PASS.

---

### Task 2: Lock PDF Document Layout With Tree Tests

**Files:**
- Modify: `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReportPdf.test.tsx`
- Modify: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceReportDocument.tsx`

**Interfaces:**
- Consumes: `ReferenceReportDocument`, validated report input, existing React-PDF mock string components
- Produces: tests for summary cover, per-framework pages, vertical order, empty-section omission, and transcript appendix

- [ ] **Step 1: Add React element tree helpers to the PDF test**

In `referenceReportPdf.test.tsx`, add imports:

```ts
import { Children, createElement, isValidElement, type ReactElement } from 'react'
import { validateReferenceReportInput } from './referenceReport'
import { ReferenceReportDocument } from '../ui/ReferenceReportDocument'
```

Add these helpers below `input`.

```ts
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
    return renderElement(element.type(element.props))
  }

  const children = Children.toArray((element as ReactElement).props.children)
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
  return findAll(tree, 'Page').map(textContent)
}
```

- [ ] **Step 2: Add summary cover and page order test**

Add this test to `referenceReportPdf.test.tsx`.

```ts
it('lays out summary cover, one page per framework, and transcript appendix', () => {
  const pages = renderReportPages()

  expect(pages).toHaveLength(3)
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
```

- [ ] **Step 3: Add empty-section omission test**

Add this test to prove no empty boxes or `기록 없음` placeholders are rendered.

```ts
it('omits empty framework subsections and transcript appendix', () => {
  const result = structuredClone(response.result!)
  result.transcriptSegments = []
  result.frameworkStages[0]!.transcriptSegmentIds = []
  result.frameworkStages[0]!.videoEvidence = []
  result.frameworkStages[0]!.sceneIds = []

  const pages = renderReportPages(result)

  expect(pages).toHaveLength(2)
  expect(pages[1]).toContain('FRAMEWORK 01')
  expect(pages[1]).toContain('프레임워크 내용')
  expect(pages[1]).toContain('연출 해석')
  expect(pages[1]).not.toContain('관찰 근거')
  expect(pages[1]).not.toContain('사용된 장면 해석')
  expect(pages[1]).not.toContain('관련 대사')
  expect(pages.join('\n')).not.toContain('전체 스크립트')
  expect(pages.join('\n')).not.toContain('기록 없음')
})
```

- [ ] **Step 4: Run PDF test and confirm failure**

Run:

```bash
pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReportPdf.test.tsx --exclude '.worktrees/**'
```

Expected before implementation: FAIL because current document has one combined framework page, flat summary labels, and old section labels.

---

### Task 3: Implement Summary Cover And Framework Pages

**Files:**
- Modify: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceReportDocument.tsx`

**Interfaces:**
- Consumes: `ReferenceReportData`, `ReferenceReportSections`, `ReferenceReportFrameworkItem`, `ReferenceReportTranscriptItem`
- Produces: A4 summary cover, per-framework pages, and optional transcript appendix

- [ ] **Step 1: Update imports**

Import the new summary type and existing time formatter.

```ts
formatReferenceTime,
type ReferenceReportSummary,
```

- [ ] **Step 2: Replace three fixed pages with dynamic page sequence**

Replace the current `ReferenceReportDocument()` body with this structure.

```tsx
export function ReferenceReportDocument({ data }: ReferenceReportDocumentProps) {
  const sections = buildReferenceReportSections(data.result)

  return (
    <Document title={`레퍼런스 리포트 - ${data.title}`} author="Bukae" creationDate={PDF_CREATION_DATE} modificationDate={PDF_CREATION_DATE}>
      {hasSummaryContent(sections.summary) ? (
        <ReportPage data={data}>
          <SummaryCoverSection data={data} summary={sections.summary} />
        </ReportPage>
      ) : null}
      {sections.framework.map((item, index) => (
        <ReportPage key={`${item.name}-${item.timecode}-${index}`} data={data}>
          <FrameworkPage item={item} index={index} />
        </ReportPage>
      ))}
      {sections.transcript.length > 0 ? (
        <ReportPage data={data}>
          <TranscriptSection items={sections.transcript} />
        </ReportPage>
      ) : null}
    </Document>
  )
}
```

Add the helper:

```ts
function hasSummaryContent(summary: ReferenceReportSummary): boolean {
  return Boolean(summary.content || summary.flow || summary.points.length)
}
```

- [ ] **Step 3: Replace flat `SummarySection` with cover sections**

Replace `SummarySection({ items })` with `SummaryCoverSection`.

```tsx
function SummaryCoverSection({ data, summary }: { data: ReferenceReportData; summary: ReferenceReportSummary }) {
  return (
    <View style={styles.summaryCover}>
      <Text style={styles.summaryEyebrow}>REFERENCE ANALYSIS REPORT</Text>
      <Text style={styles.summaryTitle}>{data.title}</Text>
      <View style={styles.summaryMetaList}>
        {data.sourceUrl ? <Text style={styles.small}>원본 URL: {data.sourceUrl}</Text> : null}
        {data.memo ? <Text style={styles.small}>메모: {data.memo}</Text> : null}
        <Text style={styles.small}>러닝타임: {formatReferenceTime(data.durationSec)}</Text>
      </View>
      {summary.content ? <SummaryBlock title="영상 한눈에 보기" text={summary.content} emphasis /> : null}
      {summary.flow ? <SummaryBlock title="전체 흐름" text={summary.flow} /> : null}
      {summary.points.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>핵심 포인트 3개</Text>
          {summary.points.map((point, index) => (
            <View key={`${point}-${index}`} style={styles.summaryBulletRow}>
              <Text style={styles.summaryBulletMarker}>{index + 1}.</Text>
              <Text style={styles.summaryBullet}>{point}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}

function SummaryBlock({ title, text, emphasis = false }: { title: string; text: string; emphasis?: boolean }) {
  return (
    <View style={emphasis ? styles.summaryCard : styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.body}>{text}</Text>
    </View>
  )
}
```

Use the existing report formatter for the cover duration.

```ts
<Text style={styles.small}>러닝타임: {formatReferenceTime(data.durationSec)}</Text>
```

- [ ] **Step 4: Replace combined framework list with per-framework page component**

Replace `FrameworkSection({ items })` with `FrameworkPage({ item, index })`.

```tsx
function FrameworkPage({ item, index }: { item: ReferenceReportFrameworkItem; index: number }) {
  return (
    <View>
      <View style={styles.frameworkChapterHeader} wrap={false}>
        <Text style={styles.summaryEyebrow}>FRAMEWORK {String(index + 1).padStart(2, '0')}</Text>
        {item.name ? <Text style={styles.summaryTitle}>{item.name}</Text> : null}
        <View style={styles.frameworkTitleRow}>
          {item.role ? <Text style={styles.small}>역할: {item.role}</Text> : null}
          <Text style={styles.frameworkTimecode}>{item.timecode}</Text>
        </View>
      </View>
      {item.contentSummary ? <ReportTextSection title="프레임워크 내용" text={item.contentSummary} /> : null}
      {item.integratedInterpretation ? <ReportTextSection title="연출 해석" text={item.integratedInterpretation} emphasis /> : null}
      {item.evidence.length > 0 ? <EvidenceSection items={item.evidence} /> : null}
      {item.scenes.length > 0 ? <SceneSection items={item.scenes} /> : null}
      {item.transcript.length > 0 ? <RelatedTranscriptSection items={item.transcript} /> : null}
    </View>
  )
}
```

Add small focused section components:

```tsx
function ReportTextSection({ title, text, emphasis = false }: { title: string; text: string; emphasis?: boolean }) {
  return (
    <View style={emphasis ? styles.interpretationSection : styles.section} wrap={false}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.body}>{text}</Text>
    </View>
  )
}

function EvidenceSection({ items }: { items: ReferenceReportFrameworkItem['evidence'] }) {
  return (
    <ReportSection title="관찰 근거">
      {items.map((item, index) => (
        <View key={`${item.timecode}-${index}`} style={styles.evidenceCard} wrap={false}>
          <Text style={styles.frameworkTimecode}>{item.timecode}</Text>
          <Text style={styles.body}>{item.observation}</Text>
        </View>
      ))}
    </ReportSection>
  )
}

function SceneSection({ items }: { items: ReferenceReportFrameworkItem['scenes'] }) {
  return (
    <ReportSection title="사용된 장면 해석">
      {items.map((scene, index) => (
        <View key={`${scene.timecode}-${index}`} style={styles.sceneCard} wrap={false}>
          <Text style={styles.frameworkTimecode}>{scene.timecode}</Text>
          <Text style={styles.body}>장면 내용: {scene.subject} · {scene.action} · {scene.visibleContent}</Text>
          <Text style={styles.body}>촬영 방식: {scene.camera} · {scene.framing} · {scene.composition}</Text>
          {scene.captionSignals.length > 0 ? <Text style={styles.body}>자막: {scene.captionSignals.join(', ')}</Text> : null}
          {scene.audioSignals.length > 0 ? <Text style={styles.body}>오디오: {scene.audioSignals.join(', ')}</Text> : null}
          <Text style={styles.body}>서사 역할: {scene.narrativeFunction}</Text>
        </View>
      ))}
    </ReportSection>
  )
}

function RelatedTranscriptSection({ items }: { items: string[] }) {
  return (
    <ReportSection title="관련 대사">
      {items.map((line, index) => (
        <View key={`${line}-${index}`} style={styles.quoteBlock} wrap={false}>
          <Text style={styles.body}>{line}</Text>
        </View>
      ))}
    </ReportSection>
  )
}
```

- [ ] **Step 5: Add or reuse styles minimally**

Add only styles needed by the new components. Reuse existing `section`, `sectionTitle`, `body`, `small`, `frameworkTimecode`, `summaryCard`, and `summaryTitle` where possible.

```ts
summaryCover: {
  fontFamily: FONT_FAMILY,
},
summaryMetaList: {
  marginTop: 8,
  marginBottom: 12,
},
frameworkChapterHeader: {
  marginBottom: 12,
  paddingBottom: 8,
  borderBottomWidth: 1,
  borderBottomColor: '#d1d5db',
},
interpretationSection: {
  marginTop: 10,
  borderLeftWidth: 4,
  borderLeftColor: '#5fbdb5',
  padding: 10,
  backgroundColor: '#e7f7f5',
  fontFamily: FONT_FAMILY,
},
evidenceCard: {
  marginBottom: 6,
  borderWidth: 1,
  borderColor: '#d7efec',
  borderRadius: 4,
  padding: 7,
  backgroundColor: '#f5fbfa',
},
sceneCard: {
  marginBottom: 6,
  borderWidth: 1,
  borderColor: '#e5e7eb',
  borderRadius: 4,
  padding: 7,
  backgroundColor: '#ffffff',
},
quoteBlock: {
  marginBottom: 6,
  borderLeftWidth: 3,
  borderLeftColor: '#a8d8d2',
  paddingLeft: 8,
},
```

- [ ] **Step 6: Run PDF test**

Run:

```bash
pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReportPdf.test.tsx --exclude '.worktrees/**'
```

Expected after implementation: PASS.

---

### Task 4: Final Verification

**Files:**
- Verify: `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.ts`
- Verify: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceReportDocument.tsx`
- Verify: `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.test.ts`
- Verify: `apps/bukae_analyze/features/referenceIntelligence/lib/referenceReportPdf.test.tsx`

- [ ] **Step 1: Run focused report tests**

Run:

```bash
pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReport.test.ts features/referenceIntelligence/lib/referenceReportPdf.test.tsx --exclude '.worktrees/**'
```

Expected: PASS.

- [ ] **Step 2: Run full current-tree Vitest excluding worktrees**

Run:

```bash
pnpm --filter bukae_analyze exec vitest run --exclude '.worktrees/**'
```

Expected: PASS.

- [ ] **Step 3: Run lint**

Run:

```bash
pnpm --filter bukae_analyze lint
```

Expected: exit code 0.

- [ ] **Step 4: Run typecheck**

Run:

```bash
pnpm --filter bukae_analyze typecheck
```

Expected: exit code 0.

- [ ] **Step 5: Run Analyze Webpack build**

Run:

```bash
pnpm --filter bukae_analyze exec next build --webpack
```

Expected: exit code 0.

- [ ] **Step 6: Confirm execution diff scope**

Run:

```bash
git -C /Users/phw/bukae_client diff -- apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.ts apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceReportDocument.tsx apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.test.ts apps/bukae_analyze/features/referenceIntelligence/lib/referenceReportPdf.test.tsx
git -C /Users/phw/bukae_client status --short
```

Expected: product execution changes only the four listed files. Existing unrelated `.worktrees` or other user/agent changes may remain and must not be reverted.

## Risks And Mitigations

- React-PDF tree inspection can be brittle if tests inspect styling internals. Mitigation: assert page count and text order, not exact style objects.
- Changing `summary` from `string[]` can break all callers. Mitigation: `rg` shows current callers are `ReferenceReportDocument.tsx` and `referenceReport.test.ts`; update both in the same task.
- Per-framework pages can add empty pages when no summary or transcript exists. Mitigation: render summary/transcript pages conditionally and framework pages only from `sections.framework`.
- Empty subsection omission can accidentally hide required content. Mitigation: mapper keeps all trimmed values; document omits only empty arrays/strings.
- Long framework headings can orphan at page bottom. Mitigation: use `wrap={false}` on header and small section blocks where practical; let long body content wrap naturally.
- Existing untracked `.worktrees` are outside this task. Mitigation: do not touch or clean them.

## Self-Review

- Spec coverage: Covers summary cover, per-framework pages, vertical section order, small timestamps, empty omission, transcript appendix, data assembly, no API/UI/prompt changes, and verification gates.
- Placeholder scan: No unfilled placeholders; code snippets include exact labels, assertions, commands, and file paths.
- Type consistency: `ReferenceReportSummary` is introduced once and consumed by `ReferenceReportSections` plus `SummaryCoverSection`.

## Stop Rule

Stop after focused report tests, full current-tree Vitest excluding `.worktrees`, lint, typecheck, and Analyze Webpack build pass. Do not modify files outside the four execution-owned files.
