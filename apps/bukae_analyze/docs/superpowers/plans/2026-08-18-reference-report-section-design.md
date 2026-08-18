# 레퍼런스 리포트 섹션 디자인 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PDF 리포트의 분석 섹션을 정보 성격별 독립 디자인으로 렌더링한다.

**Architecture:** `ReferenceReportDocument.tsx`의 기존 섹션 컴포넌트와 `StyleSheet`만 바꾼다. 데이터 mapping과 PDF 생성 adapter는 그대로 두고, 문서 트리의 텍스트와 순서를 보존한다.

**Tech Stack:** React, @react-pdf/renderer, TypeScript, Vitest

## Global Constraints

- 데이터 mapping, API, 웹 UI, 생성·다운로드 흐름을 변경하지 않는다.
- 새 의존성, 이미지, 외부 글꼴, 네트워크 요청을 추가하지 않는다.
- NanumGothic과 텍스트 전용 PDF 규칙을 유지한다.
- 분석 섹션 순서는 분석 요약, 영상 프레임워크, 영상 스타일, 전체 스크립트다.

---

### Task 1: PDF 섹션 시각 계층 적용

**Files:**
- Modify: `features/referenceIntelligence/ui/ReferenceReportDocument.tsx:15-156`
- Test: `features/referenceIntelligence/lib/referenceReportPdf.test.tsx:70-96`

**Interfaces:**
- Consumes: `ReferenceReportSections`의 `summary`, `framework`, `style`, `transcript`
- Produces: 기존 `ReferenceReportDocument` props와 동일한 문서 트리; 섹션별 PDF 전용 레이아웃

- [ ] **Step 1: 실패 테스트 작성**

`referenceReportPdf.test.tsx`의 renderer mock이 받는 React element tree를 검사한다. `ReferenceReportDocument`를 직접 호출해 다음 텍스트가 순서대로 존재하는지 확인한다.

```ts
expect(extractText(ReferenceReportDocument({ data: validation.data }))).toContain('분석 요약')
expect(extractText(ReferenceReportDocument({ data: validation.data }))).toContain('영상 프레임워크')
expect(extractText(ReferenceReportDocument({ data: validation.data }))).toContain('영상 스타일')
expect(extractText(ReferenceReportDocument({ data: validation.data }))).toContain('전체 스크립트')
```

- [ ] **Step 2: 실패 확인**

Run:

```sh
pnpm --filter bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReportPdf.test.tsx
```

Expected: FAIL until the test helper can inspect the section text sequence.

- [ ] **Step 3: 최소 구현**

`ReferenceReportDocument.tsx`에서 기존 섹션 컴포넌트를 유지하면서 스타일만 분화한다.

```tsx
function SummarySection({ items }: { items: string[] }) {
  return <View style={styles.summaryCard}>{/* eyebrow, title, bullet text */}</View>
}

function FrameworkSection({ items }: { items: ReferenceReportFrameworkItem[] }) {
  return <ReportSection title="영상 프레임워크">{/* numbered left-accent rows */}</ReportSection>
}

function StyleSection({ items }: { items: ReferenceReportStyleItem[] }) {
  return <ReportSection title="영상 스타일">{/* two-column property cards */}</ReportSection>
}

function TranscriptSection({ items }: { items: ReferenceReportTranscriptItem[] }) {
  return <ReportSection title="전체 스크립트">{/* borderless fixed-time rows */}</ReportSection>
}
```

Use local PDF colors only: mint summary `#e7f7f5`, border `#bce8e2`, accent `#5fbdb5`, and text colors already compatible with NanumGothic. Keep each section conditional and preserve the document render order.

- [ ] **Step 4: 통과 확인**

Run:

```sh
pnpm --filter bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReportPdf.test.tsx
pnpm --filter bukae_analyze exec tsc --noEmit
```

Expected: PDF renderer tests PASS; typecheck exits 0.

- [ ] **Step 5: 커밋**

```sh
git add apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceReportDocument.tsx apps/bukae_analyze/features/referenceIntelligence/lib/referenceReportPdf.test.tsx
git commit -m "[analyze] feat: 리포트 PDF 섹션 디자인 적용"
```

## Self-review

- Spec coverage: 민트 요약 카드, 단계 흐름, 2열 스타일 카드, 시간축 스크립트, 기존 순서와 PDF 제약을 포함한다.
- Placeholder scan: PASS.
- Type consistency: 기존 section props와 domain item types를 그대로 사용한다.
