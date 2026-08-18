# 레퍼런스 리포트 페이지 헤더 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PDF의 모든 물리 페이지에 로고·제목·메모·URL 헤더를 반복하고 섹션을 고정 페이지로 나눈다.

**Architecture:** `ReferenceReportDocument`에 `ReportHeader`와 세 개의 페이지 조합 컴포넌트를 둔다. 각 명시적 `Page`는 동일한 fixed header와 단일 섹션 조합을 갖고, transcript page의 자동 wrap도 header를 반복한다.

**Tech Stack:** React, @react-pdf/renderer, TypeScript, Vitest

## Global Constraints

- 기존 `public/logo.svg`만 `Image`로 사용한다.
- 로고 이미지 외 새 미디어, 외부 URL, 네트워크 요청을 추가하지 않는다.
- NanumGothic과 데이터 mapping·API·웹 UI·다운로드 흐름을 유지한다.
- 페이지 구성은 1페이지 분석 요약+영상 스타일, 2페이지 영상 프레임워크, 3페이지 이후 전체 스크립트다.

---

### Task 1: 반복 헤더와 페이지 분할

**Files:**
- Modify: `features/referenceIntelligence/ui/ReferenceReportDocument.tsx:1-280`
- Test: `features/referenceIntelligence/lib/referenceReportPdf.test.tsx:1-100`

**Interfaces:**
- Consumes: `ReferenceReportData`와 `ReferenceReportSections`
- Produces: `ReferenceReportDocument({ data })`가 세 명시적 `Page`와 fixed `ReportHeader`를 렌더링

- [ ] **Step 1: 실패 테스트 작성**

`referenceReportPdf.test.tsx`의 renderer mock에 `Image: 'Image'`를 추가하고, `ReferenceReportDocument` element tree를 순회하는 `findElements` helper를 만든다. 다음을 기대한다.

```ts
expect(findElements(document, 'Page')).toHaveLength(3)
expect(findElements(document, 'Image')).toContainEqual(expect.objectContaining({ props: expect.objectContaining({ src: '/logo.svg' }) }))
expect(findText(document)).toEqual(expect.arrayContaining([
  '분석 요약',
  '영상 스타일',
  '영상 프레임워크',
  '전체 스크립트',
]))
```

- [ ] **Step 2: 실패 확인**

Run:

```sh
pnpm --filter bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReportPdf.test.tsx
```

Expected: FAIL — current document has one `Page` and no `Image`.

- [ ] **Step 3: 최소 구현**

`ReferenceReportDocument.tsx`에 `Image`를 import하고 다음 컴포넌트를 만든다.

```tsx
function ReportHeader({ data }: { data: ReferenceReportData }) {
  return <View fixed style={styles.header}>
    <Image src="/logo.svg" style={styles.logo} />
    <View style={styles.headerMetadata}>
      <Text style={styles.headerTitle}>{data.title}</Text>
      {data.memo ? <Text style={styles.headerMeta}>{data.memo}</Text> : null}
      <Text style={styles.headerMeta}>{data.sourceUrl}</Text>
    </View>
  </View>
}
```

Replace the one document page with three pages. Set `paddingTop` on each page high enough for the fixed header. The first contains `SummarySection` then `StyleSection`; second contains `FrameworkSection`; third contains `TranscriptSection`. Give each `Page` a `ReportHeader` so overflow pages repeat it through `fixed`.

- [ ] **Step 4: 통과 확인**

Run:

```sh
pnpm --filter bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReportPdf.test.tsx
pnpm --filter bukae_analyze exec tsc --noEmit
```

Expected: header/page renderer assertions pass; typecheck exits 0.

- [ ] **Step 5: 커밋**

```sh
git add apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceReportDocument.tsx apps/bukae_analyze/features/referenceIntelligence/lib/referenceReportPdf.test.tsx
git commit -m "[analyze] feat: 리포트 PDF 페이지 헤더 추가"
```

## Self-review

- Spec coverage: fixed header, local logo, header metadata, 1/2/3-page placement, transcript overflow, and existing constraints are covered.
- Placeholder scan: PASS.
- Type consistency: header receives existing `ReferenceReportData`; section components receive existing section arrays.
