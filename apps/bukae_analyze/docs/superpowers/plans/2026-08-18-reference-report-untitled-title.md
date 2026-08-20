# 레퍼런스 리포트 빈 제목 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 제목 없는 레퍼런스도 웹 제목을 바꾸지 않고 PDF 제목만 `제목없음`으로 생성한다.

**Architecture:** `validateReferenceReportInput`이 PDF 경계에서만 제목을 정규화한다. 페이지는 API 원본 제목을 계속 전달하고, PDF 문서와 sidebar는 이미 정규화된 `ReferenceReportData`만 소비한다.

**Tech Stack:** TypeScript, Vitest, React, @react-pdf/renderer

## Global Constraints

- 웹 화면, 히스토리, API 응답, 저장 데이터의 제목은 변경하지 않는다.
- URL·분석 결과·렌더 가능 텍스트 검증은 변경하지 않는다.
- 새 의존성, 새 타입, 새 UI 상태를 추가하지 않는다.
- focused test는 `pnpm --filter bukae_analyze exec vitest run ...`으로 실행한다.

---

### Task 1: PDF 제목 정규화 계약

**Files:**
- Modify: `features/referenceIntelligence/lib/referenceReport.ts:17-24,141-170`
- Test: `features/referenceIntelligence/lib/referenceReport.test.ts:50-67`

**Interfaces:**
- Consumes: `ReferenceReportInput.title: string | null`
- Produces: `validateReferenceReportInput(input): ReferenceReportValidation`의 성공 `data.title: string`

- [ ] **Step 1: 실패 테스트 작성**

`referenceReport.test.ts`에서 제목 누락 오류 기대를 다음 성공 기대으로 바꾼다.

```ts
it('uses an untitled label only for blank PDF titles', () => {
  expect(validateReferenceReportInput({ ...input, title: null })).toMatchObject({
    ok: true,
    data: { title: '제목없음' },
  })
  expect(validateReferenceReportInput({ ...input, title: '  ' })).toMatchObject({
    ok: true,
    data: { title: '제목없음' },
  })
})
```

- [ ] **Step 2: 실패 확인**

Run:

```sh
pnpm --filter bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReport.test.ts
```

Expected: FAIL — blank title currently returns `TITLE_REQUIRED`.

- [ ] **Step 3: 최소 구현**

`ReferenceReportValidationCode`에서 `TITLE_REQUIRED`를 제거하고, validation 처음 부분을 아래처럼 바꾼다.

```ts
const title = trimText(input.title) || '제목없음'
```

이후 title-required early return은 삭제한다. `data.title`에는 이 `title`을 쓴다.

- [ ] **Step 4: 통과 확인**

Run:

```sh
pnpm --filter bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReport.test.ts
```

Expected: PASS.

- [ ] **Step 5: 커밋**

```sh
git add apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.ts apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.test.ts
git commit -m "[analyze] fix: 리포트 빈 제목 허용"
```

### Task 2: PDF·sidebar 성공 경로 회귀

**Files:**
- Test: `features/referenceIntelligence/lib/referenceReportPdf.test.tsx:91-95`
- Test: `features/referenceIntelligence/ui/ReferenceActionSidebar.test.tsx:106-119`

**Interfaces:**
- Consumes: `createReferenceReportBlob(input)`과 sidebar의 `reportInput`
- Produces: 빈 제목에서도 renderer·새 탭·다운로드를 사용하는 성공 경로

- [ ] **Step 1: 실패 테스트 작성**

PDF adapter 테스트를 빈 제목 Blob 성공으로 변경한다.

```ts
it('renders a PDF with the untitled fallback', async () => {
  await expect(createReferenceReportBlob({ ...input, title: '' })).resolves.toBeInstanceOf(Blob)
  expect(mocks.pdf).toHaveBeenCalledOnce()
})
```

Sidebar 테스트를 빈 제목에서 생성 함수·새 탭이 호출되고 다운로드 링크가 보이는 성공 경로로 변경한다.

```ts
renderSidebar({ ...reportInput, title: null })
fireEvent.click(screen.getByRole('button', { name: '레퍼런스 리포트 PDF 생성하기' }))
await waitFor(() => expect(screen.getByRole('link', { name: 'PDF 다운로드' })).toBeTruthy())
expect(mocks.createReportBlob).toHaveBeenCalledOnce()
expect(window.open).toHaveBeenCalledWith('', '_blank')
```

- [ ] **Step 2: 실패 확인**

Run:

```sh
pnpm --filter bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReportPdf.test.tsx features/referenceIntelligence/ui/ReferenceActionSidebar.test.tsx
```

Expected: FAIL — current validation blocks blank titles before renderer/sidebar success flow.

- [ ] **Step 3: 구현 연결 확인**

Task 1 validation 변경 외 product code는 수정하지 않는다. `createReferenceReportBlob`와 `ReferenceActionSidebar`가 기존 validation을 사용하므로 성공 흐름이 자동으로 연결된다.

- [ ] **Step 4: 통과 확인**

Run:

```sh
pnpm --filter bukae_analyze exec vitest run features/referenceIntelligence/lib/referenceReport.test.ts features/referenceIntelligence/lib/referenceReportPdf.test.tsx features/referenceIntelligence/ui/ReferenceActionSidebar.test.tsx features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts
pnpm --filter bukae_analyze exec tsc --noEmit
```

Expected: all focused tests PASS; typecheck exits 0.

- [ ] **Step 5: 커밋**

```sh
git add apps/bukae_analyze/features/referenceIntelligence/lib/referenceReportPdf.test.tsx apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceActionSidebar.test.tsx
git commit -m "[analyze] test: 빈 제목 리포트 생성 검증"
```

## Self-review

- Spec coverage: PDF 전용 fallback, 원본 웹 제목 보존, URL·결과 검증 보존, adapter/sidebar 회귀를 모두 포함한다.
- Placeholder scan: PASS.
- Type consistency: `ReferenceReportInput`과 `ReferenceReportValidation`의 기존 이름을 유지한다.
