# Plan: Project History Action Modals and Selection Controls

## For agentic workers REQUIRED SUB-SKILL

Use the superpowers:writing-plans format: make the implementation executable with exact files, interfaces, bite-sized TDD steps, concrete code examples, commands, expected results, and an intentional commit boundary. This document is a plan only; do not execute its product changes until separately approved.

## Goal

On `/projects`, replace browser `prompt()` rename and immediate deletion with accessible product dialogs while preserving the existing history API, `HIDDEN` soft-delete, five-second undo, filters, infinite loading, and normal card navigation. Remove the `전체 선택` control and helper completely. In selection mode, make the card selection surface the primary whole-card action with no result navigation, preserve the completed-only guard and checkbox indicator, and replace the native sort select with an immediately applied `최신순`/`오래된순` product dropdown.

## Architecture

`ProjectHistoryList` remains the owner of action state, mutation callbacks, selection transitions, sort/filter URL updates, query invalidation, undo items, and focus-return refs. A feature-local `ProjectHistoryActionModal` renders the shared rename/delete dialog through existing `ModalPortal`, `useDialogFocus`, and Framer Motion primitives. `CardMenu` requests rename/delete actions and never mutates directly.

The card has two mutually exclusive accessible surfaces. Normal mode renders the existing PROJECT/REFERENCE/COMMON `Link`. Selection mode renders a full-card `button` selection surface and keeps the checkbox indicator and vertical menu as sibling overlays, so no interactive control is nested inside the card button and no route activation can occur. The surface uses the existing `toggleGallerySelection`; an incomplete item emits `완료된 분석만 선택할 수 있어요` and remains unselected. No full-list selection action or `selectAllGalleryItems` helper remains.

The sort control is a local open/closed listbox anchored beside the selection button. Choosing either option calls the existing URL updater immediately, removes `page`, and closes the listbox. Outside pointer interaction and Escape close it without changing the current sort. Category/platform draft confirmation and the Backend `page`/`size=20` history contract remain unchanged.

## Tech Stack

Next.js App Router, React 19, strict TypeScript, existing Tailwind classes, installed `framer-motion`, `ModalPortal`, `useDialogFocus`, existing history mutation services, Vitest with Testing Library/jsdom, and the existing Webpack production build.

## Global Constraints

- Task: project-history-actions-replan-20260802
- Repository: `/Users/phw/bukae_client/apps/bukae_analyze`
- Approved design: `docs/superpowers/specs/2026-08-02-project-history-action-modals-design.md`
- Approved design SHA-256: `0f769ad1714870d1baadb99a6459e6da8d248aeb76b72c8102a5ba62564e4293`
- Read-only baseline: `develop@b6863741d998bbea99c49dcc2c0e11c964ac51f9`. The worktree also contains pre-existing untracked `docs/superpowers/plans/2026-08-01-home-reference-modal.md`; preserve it and all unrelated changes.
- This document authorizes no product code/test execution, API/DB change, commit, push, deploy, E2E run, SQL, or production mutation. A later execution approval must use this revised plan.
- Future execution is Frontend-only. Do not add endpoints, request fields, dependencies, a global confirm abstraction, or database changes.
- Preserve category/platform popovers, confirmation-gated filters, URL `page` removal, infinite-query `pageParam`/`size=20`, completed-only selection, floating actions, deletion/undo, normal PROJECT/REFERENCE/COMMON href navigation, and existing Common API behavior.
- Preserve exact user copy: `이 프로젝트를 정말 삭제하시겠어요?`, `선택한 N개 프로젝트를 정말 삭제하시겠어요?`, `이름 변경`, `삭제`, `취소`, `프로젝트를 삭제했어요`, `실행 취소`, and `완료된 분석만 선택할 수 있어요`.
- Remove all user-facing and code-level full-selection behavior: no `전체 선택` control, no `selectAllGalleryItems` import/export/caller/test, and no replacement full-selection control.
- E2E, push, deploy, SQL, production mutation, and changes outside the explicit file boundary are forbidden.

---

## 1. Evidence and current behavior

### 1.1 Current gallery action and selection paths

Evidence: `features/projectHistory/ui/ProjectHistoryList.tsx:103-213,215-447`.

- `ItemCard` currently always renders a `Link` for the card. Its click handler prevents navigation in selection mode and calls `onToggle`, while the checkbox remains a separate overlay. The revised implementation must make the selection-mode card body itself a button and keep checkbox/menu siblings, eliminating any route activation path in that mode.
- `CardMenu` currently owns open/pending state, calls `window.prompt('새 제목을 입력하세요', itemTitle(item))`, and directly sends single-item PATCH mutations. The revised modal plan moves these mutations to the parent and keeps the menu as an action opener.
- The batch bar currently calls `hideSelected`, and the floating `공통 분석`, `삭제`, `취소` behavior must remain. The former selection-mode row containing `전체 선택` at line 425 is removed entirely; the floating bar remains the only selection-mode action bar.
- `toggleItemSelection` already rejects non-`COMPLETED` items with the required bottom notice. This function becomes the sole card/checkbox selection path.
- The card representative status remains a background-free dot and text with `role="status"` and `aria-label`; execution changes its typography to `font-12-md`, preserves colors/ARIA, and removes the duplicate lower detail-status span if present in the executed tree.
- Current `selectAllItems`/`selectAll` at lines 300-301 and the `selectAllGalleryItems` import at line 17 are the direct callers to remove.
- Current sorting is native `<select aria-label="분석 기록 정렬">` at lines 403-408. It must become an accessible product dropdown with the same `ProjectHistorySort` URL/API values.

### 1.2 Selection helper and test callers

Evidence: `features/projectHistory/lib/gallerySelection.ts:4-27`, `features/projectHistory/lib/gallerySelection.test.ts:1-47`, `features/projectHistory/ui/ProjectHistoryList.test.ts:183-211,414-487`.

- `toggleGallerySelection`, `isCommonSelectionEligible`, and `selectionCountLabel` remain required by the card and floating-bar behavior.
- `selectAllGalleryItems` is exported only from `gallerySelection.ts`, imported only by `ProjectHistoryList.tsx`, and asserted only by `gallerySelection.test.ts`; delete that export, import, local caller, and obsolete test case.
- Existing list tests still assert the native combobox and a `전체 선택` button. Replace those assertions with product-dropdown open/option/close/immediate-router behavior and an explicit absence assertion for `전체 선택` in both normal and selection modes.
- Existing tests already cover normal hrefs, selection-mode click suppression, completed-only selection, deletion/undo, infinite observer loading, and status presentation. Extend those tests rather than creating a second gallery harness.

### 1.3 Existing modal/focus/motion/API contracts

- `components/overlay/ModalPortal.tsx:1-8` portals dialog content to `document.body`.
- `features/settings/hooks/useDialogFocus.ts:21-78` provides Escape, focus trap, initial focus, body-scroll lock, and focus restoration.
- `features/referenceIntelligence/ui/ReferenceSubmissionModal.tsx:1-108` is the closest Framer Motion pattern: `AnimatePresence`, reduced-motion duration, backdrop target guard, dialog semantics, and scale/y transitions.
- `lib/services/history.ts:56-88` exposes unchanged `updateHistoryItem` and `updateHistoryItems` services. Rename remains `{ title: trimmedTitle }`; single and batch delete remain `visibility: 'HIDDEN'`; undo remains batch `visibility: 'VISIBLE'`.
- No new API, DTO, backend, dependency, or database work is justified.

---

## 2. Exact future file boundary

Only these six product/test files may change after execution approval:

1. `features/projectHistory/ui/ProjectHistoryActionModal.tsx` — new shared rename/delete dialog.
2. `features/projectHistory/ui/ProjectHistoryActionModal.test.ts` — dialog semantics, validation, focus, close, pending, and motion tests.
3. `features/projectHistory/ui/ProjectHistoryList.tsx` — parent modal state, animated menu callbacks, selection-mode card surface, sort dropdown, status typography, and preserved mutations.
4. `features/projectHistory/ui/ProjectHistoryList.test.ts` — action modal integration, no-full-selection regression, card-mode routing, and sort dropdown tests.
5. `features/projectHistory/lib/gallerySelection.ts` — remove only the obsolete `selectAllGalleryItems` export; retain toggle/common/count helpers.
6. `features/projectHistory/lib/gallerySelection.test.ts` — remove only the obsolete full-selection import/assertion and retain toggle/common eligibility coverage.

Do not modify `lib/services/history.ts`, API/domain types, `ModalPortal`, `useDialogFocus`, backend code, design specs, the pre-existing `docs/superpowers/plans/2026-08-01-home-reference-modal.md`, or unrelated files.

---

## 3. Interfaces and state transitions

### 3.1 Shared action modal

Define a UI-local union in `ProjectHistoryActionModal.tsx` without API DTO imports:

    export type ProjectHistoryAction =
      | {
          type: 'rename'
          item: HistoryItem
          returnFocusRef: RefObject<HTMLElement | null>
        }
      | {
          type: 'delete'
          items: HistoryItem[]
          returnFocusRef: RefObject<HTMLElement | null>
        }

    export interface ProjectHistoryActionModalProps {
      action: ProjectHistoryAction | null
      onClose: () => void
      onRename: (item: HistoryItem, nextTitle: string) => Promise<void>
      onDelete: (items: HistoryItem[]) => Promise<void>
    }

Rename starts with the current title, rejects blank/unchanged trimmed values, submits once on Enter/save, retains value and accessible error on failure, and closes only after the parent mutation/invalidation succeeds. Delete uses the exact singular/plural copy, performs no request on cancel/X/backdrop/Escape, and delegates HIDDEN mutation, undo capture, selection cleanup, and invalidation to the parent. Pending actions disable confirm and ignore close paths.

### 3.2 Selection-mode card contract

Keep normal navigation unchanged:

    <Link href={item.href}>{cardContent}</Link>

Use a separate full-card selection surface in selection mode, with sibling overlays for checkbox and menu:

    {selectionMode ? (
      <button
        type="button"
        aria-label={`${title} ${selected ? '선택 해제' : '선택'}`}
        onClick={onToggle}
        onKeyDown={handleCardKeyDown}
      >
        {cardContent}
      </button>
    ) : (
      <Link href={item.href}>{cardContent}</Link>
    )}

The exact implementation may use the existing card markup helper, but it must not nest checkbox/menu buttons inside the card button. The checkbox remains a visible selected-state indicator and accessible control; its change calls the same `onToggle`. The card hover overlay says `선택` or `선택 해제` in selection mode and `열어보기` only in normal mode. Incomplete cards call the existing notice and never change `selectedIds`.

### 3.3 Sort dropdown contract

Replace the native select with local state and a listbox-like product control:

    const [isSortOpen, setIsSortOpen] = useState(false)
    const sortOptions: Array<{ value: ProjectHistorySort; label: string }> = [
      { value: 'NEWEST', label: '최신순' },
      { value: 'OLDEST', label: '오래된순' },
    ]

The trigger and options use `font-12-md`, expose `aria-expanded`, `aria-haspopup="listbox"`, and `aria-selected`, and close on outside pointer or Escape. Option click calls the existing `updateFilterUrl({ sort: value })` immediately, which preserves `page` deletion and existing `sort` query/API contract, then closes. Opening/closing alone must not call the router.

### 3.4 Parent mutation ownership

Keep the existing mutation semantics in `ProjectHistoryList`:

    const renameHistoryItem = async (item, nextTitle) => {
      await updateHistoryItem(item.itemType, item.itemId, { title: nextTitle })
      await queryClient.invalidateQueries({ queryKey: ['project-history', userKey] })
    }

    const deleteHistoryItems = async (items) => {
      if (items.length === 1) {
        await updateHistoryItem(items[0].itemType, items[0].itemId, { visibility: 'HIDDEN' })
      } else {
        await updateHistoryItems({
          items: items.map(({ itemType, itemId }) => ({ itemType, itemId })),
          visibility: 'HIDDEN',
        })
      }
      setUndoItems(items)
      if (items.length > 1) {
        setSelectedIds([])
        setIsSelectionMode(false)
      }
      await queryClient.invalidateQueries({ queryKey: ['project-history', userKey] })
    }

The modal closes only after these callbacks resolve. Undo remains the existing five-second VISIBLE mutation.

---

## 4. Bite-sized TDD slices

### Slice A — Remove obsolete full-selection helper coverage first

1. In `gallerySelection.test.ts`, remove the `selectAllGalleryItems` import and assertion while retaining toggle, duplicate prevention, and Beta/Pro Common eligibility tests.
2. In `gallerySelection.ts`, delete only `selectAllGalleryItems`; keep all other exports unchanged.
3. Expected result: the helper test remains green and TypeScript has no dead export/import; no selection behavior is broadened.

### Slice B — Modal contract tests first

1. Create `ProjectHistoryActionModal.test.ts` with jsdom and stable Framer Motion/portal mocks following `ReferenceSubmissionModal.test.ts`.
2. Cover `role=dialog`, `aria-modal`, labelled heading, current-title input, exact save/cancel controls, blank/unchanged validation with zero rename calls, one trimmed Enter/save request, idle X/backdrop/Escape/cancel, exact singular/plural delete copy, zero delete calls on close, pending duplicate/close guards, reduced-motion duration, initial focus, and trigger focus restoration.
3. Expected result before implementation: this file fails because the component does not exist; after Slice C it passes without direct service calls.

### Slice C — Implement shared modal and animated menu

1. Create `ProjectHistoryActionModal.tsx` using `ModalPortal`, `AnimatePresence`, `motion`, `useReducedMotion`, `useDialogFocus`, and installed Lucide icons.
2. Render one accessible dialog selected by the action union, with exact copy and backdrop target guard.
3. Move CardMenu to callback-only action requests. Add a trigger ref, vertical ellipsis hover scale `1.08`, press scale `0.96`, and an `AnimatePresence` popover with opacity/y/scale. Reduced motion omits transforms and uses zero duration.
4. Expected result: Slice B passes; no service/API file changes.

### Slice D — List integration tests before wiring

Extend `ProjectHistoryList.test.ts` before implementation to cover:

1. Menu rename opens the prefilled modal; Enter sends one trimmed `updateHistoryItem`; blank/unchanged input sends none; failed mutation keeps the dialog and error.
2. Single delete exact copy, cancel/backdrop/Escape no-op, confirm sends one existing single HIDDEN PATCH, success shows `프로젝트를 삭제했어요`, and undo sends VISIBLE.
3. Multi-delete from the floating bar opens the same plural modal, confirms one existing batch HIDDEN payload, exits selection mode, and retains undo.
4. `전체 선택` is absent in normal and selection modes; no `selectAllGalleryItems` behavior or test remains.
5. Normal card retains its PROJECT/REFERENCE/COMMON href. In selection mode, clicking the whole card toggles completed items, never invokes router navigation or href activation, changes hover accessible copy between `선택`/`선택 해제`, and rejects incomplete items with the existing notice. Checkbox state remains accurate.
6. Sort trigger and options use `font-12-md`; opening does not route, selecting `오래된순`/`최신순` immediately routes with the existing query and removes `page`, then closes. Outside click and Escape close without a route update.
7. Preserve category/platform confirmation, infinite observer/skeleton, status mapping/font-12-md/background-free badge, Common eligibility, deletion/undo, and no route-level footer.
8. Expected result before list wiring: the revised tests fail against the current prompt/direct-delete, native-select, and full-selection implementation.

### Slice E — Integrate selection/sort state and preserve behavior

1. Remove `selectAllGalleryItems` import/helper/caller and the entire selection-mode full-selection row from `ProjectHistoryList.tsx`.
2. Change `ItemCard` to switch between normal `Link` and selection-mode full-card button surface without nested interactive controls or route activation. Retain checkbox, menu, completed-only guard, floating four-action bar, and normal card links.
3. Add local sort dropdown state, outside/Escape close listeners, product trigger/options, immediate existing URL update, and `page` deletion. Do not alter `useInfiniteQuery` page parameters or `getHistory` request.
4. Add modal action state and parent mutation callbacks. Replace `window.prompt`/direct CardMenu deletion with shared dialogs. Preserve HIDDEN, VISIBLE undo, invalidation, and selection cleanup ordering.
5. Apply `font-12-md` to the representative status and remove duplicate detail status text without changing status labels, dot colors, ARIA, failure explanation, or hover overlay semantics.
6. Expected result: all Slice B/D tests and retained helper tests pass; only the six files in Section 2 change.

### Slice F — Final gates and intentional commit

After all slices, run Section 5. Stage only the six files in Section 2 and create exactly one local commit with:

    [analyze] feat: 프로젝트 기록 액션 모달 추가

Do not stage or alter the pre-existing untracked home-reference plan, generated files, or unrelated changes.

---

## 5. Exact verification commands

Run from `/Users/phw/bukae_client/apps/bukae_analyze` after separate execution approval:

    pnpm vitest run features/projectHistory/ui/ProjectHistoryActionModal.test.ts features/projectHistory/ui/ProjectHistoryList.test.ts features/projectHistory/lib/gallerySelection.test.ts
    pnpm typecheck
    pnpm lint
    pnpm exec next build --webpack
    git diff --check

Expected results:

- The three named Vitest files pass, including dialog copy/focus/close/validation, single/batch mutation call counts, no-full-selection regression, selection-mode card routing guard, custom sort behavior, preserved filters/observer/undo, and helper eligibility.
- TypeScript exits 0 with no obsolete `selectAllGalleryItems` import/export.
- ESLint exits 0 with no new warning attributable to changed files; compare repository warnings with the pre-change baseline.
- Webpack production build completes successfully.
- `git diff --check` emits no whitespace errors.
- Final `git status --short --untracked-files=all` shows only the intentional product commit plus the pre-existing untracked `docs/superpowers/plans/2026-08-01-home-reference-modal.md` and no generated artifacts.

Do not execute E2E, push, deploy, SQL, or production mutation.

---

## 6. Acceptance criteria and risks

- Vertical ellipsis scales `1.08` on hover and `0.96` on press; menu uses `AnimatePresence`; reduced motion disables transforms.
- Browser prompt is gone. Rename validates and submits once; failed mutations keep the modal open.
- Single and batch deletion share one confirmation modal with exact copy, no request on close, existing HIDDEN mutation, and existing five-second VISIBLE undo.
- Normal cards retain existing result links. Selection mode has no `전체 선택` control, uses the whole card as the selection/selection-toggle action, keeps checkbox state as an indicator/control, never navigates, rejects incomplete cards with the existing notice, and updates hover copy.
- Sort is a custom accessible dropdown with only `최신순`/`오래된순`, immediate URL/list application, page removal, and outside/Escape close. Category/platform and backend pagination contracts are unchanged.
- Representative status uses `font-12-md`, dot colors, background-free markup, correct ARIA, and no duplicate status detail.
- Focused tests, typecheck, lint, Webpack, and diff check pass; E2E remains unrun.

Risks are focus restoration if a menu trigger unmounts after invalidation, Framer Motion exit timing in jsdom, event propagation between the card selection surface and sibling controls, and sort outside-click races. Mitigate with stable trigger refs, reduced-motion test mocks, explicit `stopPropagation`/sibling markup, keyboard tests, and router call-count assertions. If API payloads, a global modal abstraction, or history/undo semantics must change, stop and request renewed scope review.
