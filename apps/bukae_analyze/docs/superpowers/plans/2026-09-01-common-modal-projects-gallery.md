# 홈 공통분석 모달 프로젝트 갤러리 구현 계획

> **For agentic workers:** Implement one task at a time with TDD. Do not change Basic analysis, backend contracts, `/projects`, iframe playback, or unrelated untracked paths.

**Goal:** 홈 공통분석 모달이 `/projects` History API의 완료된 REFERENCE 기록을 정적 9:16 thumbnail 갤러리로 표시하고, 카드 전체 클릭으로 2–5개를 선택해 기존 itemId 기반 Common 생성을 수행한다.

**Architecture:** 새 `CommonAnalysisHistoryGallery`는 `/projects`와 같은 `getHistory` + `useInfiniteQuery` + `mapHistoryPage` 경로를 사용하되, local platform/category/sort state와 paginated pages에서 `COMPLETED REFERENCE` 후보만 파생한다. 모달은 focus/create/error 책임을 유지하고 gallery가 전달한 selected itemId와 eligibility만 소비한다. 카드에는 이미지 또는 neutral placeholder만 렌더링하며 iframe을 import하지 않는다.

**Tech Stack:** Next.js App Router, React, TanStack Query, TypeScript, Vitest, Testing Library, lucide-react.

## Current state and guardrails

- Branch: `develop`, HEAD: `cae20c8848b905de87d1dfd5070148e165a785dd`.
- No tracked modifications. Existing untracked `.codex-worktrees/` and `output/` are unrelated and must remain untouched.
- Reuse: `getHistory`, `mapHistoryPage`, `useReferenceCategories`, `toggleGallerySelection`, `isCommonSelectionEligible`, and the existing Common `createCommonHistory` success route.
- Do not modify `ProjectHistoryList`, Basic analysis UI/schema/prompt, backend/API schemas, StrictMode handling, or reference iframe/embed helpers.

---

### Task 1: Write static gallery tests before implementation

**Files:**

- Create: `apps/bukae_analyze/features/projectHistory/ui/CommonAnalysisHistoryGallery.test.ts`
- Create: `apps/bukae_analyze/features/projectHistory/ui/CommonAnalysisHistoryGallery.tsx`

- [ ] **Step 1: Add a focused gallery test harness modeled on `ProjectHistoryList.test.ts`.**
  - Mock `useInfiniteQuery`, `useAuthStore`, `useReferenceCategories`, and `IntersectionObserver`; retain captured query options and `fetchNextPage`.
  - Supply mixed PROJECT, COMMON, non-terminal REFERENCE, and COMPLETED REFERENCE rows with nullable and present `reference.thumbnailUrl` values.
  - Expected: query uses `getHistory`/`mapHistoryPage` through the existing `project-history` query contract; only completed REFERENCE cards render.

- [ ] **Step 2: Add red tests for the frozen card and filter contract.**
  - Assert `grid-cols-2 md:grid-cols-3 xl:grid-cols-4`; each candidate is one whole-card button with `aria-pressed`, no checkbox, no nested selection button, and no iframe.
  - Assert `thumbnailUrl` uses an image; missing URL and `onError` both show a neutral 9:16 `플랫폼명 미리보기 없음` fallback.
  - Assert platform/category/sort local controls change the query inputs; item type and status controls do not render. Changing a filter clears selected IDs and reports ineligible selection.
  - Assert clicking cards toggles the exact `HistoryReferenceItem.itemId`, marks selected border/check state, caps Pro selection at five through `toggleGallerySelection`/`isCommonSelectionEligible`, and never uses nested `referenceAnalysisId` for selection.

- [ ] **Step 3: Add red tests for incremental data state.**
  - Assert loading, request error, empty eligible result, and next-page sentinel/loading states.
  - Invoke the captured `IntersectionObserver` callback and assert `fetchNextPage` runs only when `hasNextPage` and not already fetching.

- [ ] **Step 4: Implement `CommonAnalysisHistoryGallery` to pass Task 1 tests.**
  - Interface:
    ```ts
    export interface CommonAnalysisHistoryGalleryProps {
      selectedIds: string[]
      onSelectionChange: (selectedIds: string[], isEligible: boolean) => void
    }
    ```
  - Use `useInfiniteQuery` with the `/projects` query key/options and `getHistory({ page, size: 20, platform, categoryId, sort })`; apply `mapHistoryPage` in `select`, retain infinite next-page behavior, and scope to authenticated `user.id`.
  - Filter flattened pages strictly to `item.itemType === 'REFERENCE' && item.status === 'COMPLETED'`. Use local `platform`, `categoryId`, and `sort`, not `/projects` URL state.
  - Render a local static `HistoryReferenceGalleryCard` with aspect `[9/16]`, `thumbnailUrl`, on-error fallback, platform label, title, selected border, and check icon. Do not import `Link`, `ReferenceEmbed`, or `getTentativeEmbedUrl`.
  - Keep candidate selection as `item.itemId`; calculate eligibility with `isCommonSelectionEligible(candidateItems, nextIds, 'PRO')` before notifying the parent.

- [ ] **Step 5: Run focused gallery tests.**
  - Run: `pnpm exec vitest run --exclude '**/.worktrees/**' features/projectHistory/ui/CommonAnalysisHistoryGallery.test.ts`
  - Expected: all gallery rendering, filter, selection, fallback, and pagination-state assertions pass.

- [ ] **Step 6: Commit the gallery slice.**
  - Commit only `CommonAnalysisHistoryGallery.tsx` and its test.
  - Suggested message: `[analyze] feat: 공통 분석 기록 갤러리 추가`

### Task 2: Integrate gallery with the existing home Common modal

**Files:**

- Modify: `apps/bukae_analyze/app/_components/AnalyzeHomeCommonAnalysisModal.tsx`
- Modify: `apps/bukae_analyze/app/_components/AnalyzeHomeCommonAnalysisModal.test.ts`
- Modify: `apps/bukae_analyze/app/_components/AnalyzeHomeBenchmarkSubmission.test.ts` only if its mocked modal contract needs an assertion update

- [ ] **Step 1: Replace the old Reference-history selector test doubles with gallery contract tests.**
  - Mock the new gallery boundary where needed and prove modal loading/error/create coverage remains owned by the correct layer.
  - Expected: modal never renders `ReferenceHistorySelector`, an iframe, a checkbox, or a separate selection-entry control.

- [ ] **Step 2: Add red modal integration tests.**
  - Assert the gallery’s selected itemIds control the existing bottom `공통 분석 시작하기` CTA: disabled below two, enabled at 2–5.
  - Assert submit calls exactly `createCommonHistory({ items: selectedIds.map((itemId) => ({ itemType: 'REFERENCE', itemId })), title: null })`; success calls the existing callback with `commonAnalysisId`, failure remains visible in the modal, and no Basic route/control changes.
  - Assert modal dialog semantics, focus return, Escape/backdrop close, and submit-time close prevention still pass with gallery content.

- [ ] **Step 3: Integrate without changing creation semantics.**
  - Remove only `useReferenceHistory`, `ReferenceHistorySelector`, and count-only selection imports/state from `AnalyzeHomeCommonAnalysisModal`.
  - Keep `ModalPortal`, `useDialogFocus`, existing transition, `createCommonHistory`, request error copy, and `onSubmitted` callback.
  - Store gallery-provided itemIds/eligibility; keep the current strict `title: null` request and parent canonical `/reference?commonAnalysisId=...` routing unchanged.

- [ ] **Step 4: Run focused modal tests.**
  - Run: `pnpm exec vitest run --exclude '**/.worktrees/**' app/_components/AnalyzeHomeCommonAnalysisModal.test.ts app/_components/AnalyzeHomeBenchmarkSubmission.test.ts features/projectHistory/ui/CommonAnalysisHistoryGallery.test.ts`
  - Expected: gallery and modal contracts pass together, including create failure and focus behavior.

- [ ] **Step 5: Commit the modal integration slice.**
  - Commit only the modal and affected focused tests.
  - Suggested message: `[analyze] feat: 홈 공통 분석 갤러리 연결`

### Task 3: Final verification

**Files:** no additional product files.

- [ ] **Step 1: Run required static checks.**
  - `pnpm lint`
  - `pnpm typecheck`
  - `git diff --check`
  - Expected: lint has no new warnings/errors (record pre-existing warnings separately), typecheck succeeds, and diff check is clean.

- [ ] **Step 2: Review scope and worktree.**
  - Verify only Task 1/2 scoped files are committed; confirm `.codex-worktrees/` and `output/` remain unmodified/untracked.
  - Do not push, deploy, alter `/projects`, or add API/backend changes.

## Final acceptance checklist

- [ ] `/projects` history query, mapping, pagination, platform/category/sort, and gallery eligibility primitives are reused.
- [ ] Candidates are only COMPLETED REFERENCE records.
- [ ] Cards are static 9:16 thumbnails; no iframe/playback/checkbox/separate selection control exists.
- [ ] Whole-card click toggles 2–5 selected History `itemId`s with visual border/check state.
- [ ] Grid is `grid-cols-2 md:grid-cols-3 xl:grid-cols-4`; missing/broken thumbnails use the neutral platform fallback.
- [ ] Existing Common create payload, error path, result route, dialog focus behavior, and Basic-analysis boundary remain unchanged.
