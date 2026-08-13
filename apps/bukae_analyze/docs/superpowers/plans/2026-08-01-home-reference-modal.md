# Plan: 홈 레퍼런스 분석 입력 모달

## For agentic workers REQUIRED SUB-SKILL

Use the `superpowers:writing-plans` format: make the implementation executable with exact files, interfaces, bite-sized TDD steps, concrete code examples, commands, expected results, and an intentional commit boundary. This document is a plan only; do not execute its product changes until separately approved.

## Goal

Open the existing `/reference` input experience in a reusable animated home modal instead of navigating immediately, while preserving direct `/reference` access and handing successful submissions back to the existing query-driven status/polling route.

## Architecture

The home CTA owns only modal open/close and successful navigation. A feature-owned `ReferenceSubmissionModal` owns dialog semantics, motion, focus, and close guards. Both the modal and direct `ReferenceIntelligencePage` render one shared `ReferenceSubmissionForm`, which continues to use the existing category/submission hooks, parser, and API service. The modal never owns or renders analysis status/result state.

## Tech Stack

Next.js App Router, React 19, strict TypeScript, existing Tailwind classes, `framer-motion` `^12.23.24`, `ModalPortal`, `useDialogFocus`, Vitest with Testing Library/jsdom for UI tests, and the existing Webpack production build.

## Global Constraints

- Task: `home-reference-modal-plan-20260801`
- Repository: `/Users/phw/bukae_client/apps/bukae_analyze`
- Mode: investigation and implementation plan only; this artifact does not authorize product edits, tests, commit, push, deploy, API, DB, or E2E work.
- Baseline: `develop@7600cc2569455beb46c4cfe209b42456b27440dd` (`[analyze] feat: 레퍼런스 상태 어댑터 추가`), clean and ahead of `origin/develop` by 6 commits.
- Preserve the frozen UX: no immediate `/reference` navigation on CTA click; shared form reuse; desktop centered dialog; mobile bottom sheet; 200ms reduced-motion-aware transitions; accessible focus/close behavior; close/preserve values on failure; success close plus canonical `referenceAnalysisId` navigation.
- Keep `/analysis`, history, handoff, direct-generation, Backend/API/DB, push, deploy, and E2E out of scope.

---

## 1. Scope and baseline evidence

The prerequisite Frontend slice `reference-analysis-minimal-adapter-plan-20260801` is complete, verified, committed, and clean. Its commit `7600cc2569455beb46c4cfe209b42456b27440dd` includes the reference polling, history, mobile handoff, and `/reference` legacy-sidebar adapter. There are no uncommitted Frontend changes to preserve or rebase for this plan.

The current home and reference paths are:

- `app/(shell)/page.tsx:1-23` renders the only home entry component, `AnalyzeHomeBenchmarkSubmission`, at line 19.
- `app/_components/AnalyzeHomeBenchmarkSubmission.tsx:1-12` is the only caller-facing CTA implementation. It is currently a `next/link` to `/reference` with the label `레퍼런스 인텔리전스로 분석 시작하기`; it does not own form state.
- `app/_components/AnalyzeHomeBenchmarkSubmission.test.ts:11-21` currently asserts the old link/href contract and must be updated to the modal contract.
- `app/(shell)/reference/page.tsx:1-12` directly renders `ReferenceIntelligencePage`; direct `/reference` access must remain unchanged at the route boundary.
- `features/referenceIntelligence/ui/ReferenceIntelligencePage.tsx:59-161` currently owns the reference fields, parser call, submission call, retry draft state, query restoration, polling, result, history, and mobile rendering. Its inline form is at lines 114-130.
- `features/referenceIntelligence/hooks/useReferenceIntelligence.ts:42-108` already owns `useReferenceIntelligence` polling and `useReferenceSubmission`; the poll interval is `POLL_INTERVAL_MS = 2500` at lines 24-30. The new shared form will reuse these hooks, not create another request path or polling loop.
- `features/referenceIntelligence/lib/referenceSubmission.ts:8-47` is the single canonical trim/validation/UUID-only/memo-null parser. The shared form must call it once per submit and must not duplicate validation rules.
- `features/referenceIntelligence/ui/ReferenceCategorySelector.tsx:22-171` is already a reusable category selector with UUID-only selection, inline category creation, loading/empty/error states, and no nested form. It remains unchanged and is rendered inside the extracted outer form.
- `lib/services/referenceIntelligence.ts:37-48` remains the single analysis POST path and already sends one flat `JSON.stringify(request)` with `Content-Type: application/json` and generated `Idempotency-Key`. No service or Backend change is needed.
- `features/referenceIntelligence/ui/ReferenceIntelligencePage.tsx:60-76` keeps `referenceAnalysisId` as the canonical query key while accepting the existing `analysisId` alias. A successful home-modal submission must navigate to that same canonical key.
- `features/referenceIntelligence/ui/ReferenceIntelligencePage.tsx:132-159` and the existing hook/status components remain the status/result/history implementation. The modal must not render any of them.

The former URL-only home form symbols are not present in the current tree: `rg` found no `BenchmarkUrlSubmissionForm` or `useBenchmarkUrlSubmission` definition or caller. `AnalyzeHomeBenchmarkSubmission` is not dead code because the home page and its test still call it; retain the file and name to keep the home composition diff small, changing its behavior from link trigger to modal trigger.

## 2. Frozen behavior and ownership contract

### Shared reference submission unit

Extract the current form fields and submission state into one feature-owned component. Both direct `/reference` and the home modal render this component; neither path duplicates URL/title/category/memo state, parser invocation, category loading, or the POST call.

Create the following UI-local types in `ReferenceSubmissionForm.tsx` so the component does not import API DTOs directly:

```ts
export interface ReferenceSubmissionInitialValues {
  sourceUrl?: string
  title?: string
  categoryIds?: string[]
  memo?: string
}

export interface ReferenceSubmissionFormProps {
  initialValues?: ReferenceSubmissionInitialValues
  onSubmitted: (referenceAnalysisId: string) => void
  onSubmittingChange?: (isSubmitting: boolean) => void
  firstInputRef?: RefObject<HTMLInputElement | null>
  submitLabel?: string
  className?: string
}
```

The component will:

1. Initialize local fields from `initialValues` and otherwise use empty values.
2. Reuse `useReferenceCategories()` and `useReferenceSubmission()` from the existing hook module.
3. On the outer form `onSubmit`, call `preventDefault()`, pass the current values once to `parseReferenceSubmission`, and stop without POST on validation failure.
4. Call `onSubmittingChange?.(true)` immediately before awaiting the existing `submit` function and reset it in `finally`; the immediate callback closes the modal-submit race. The hook's `isSubmitting` remains the duplicate-submit guard and disables the submit button.
5. Call `onSubmitted(response.referenceAnalysisId)` only for a successful response. A failed response leaves all field/category values and the error visible.
6. Render the existing `ReferenceCategorySelector` inside the one outer `<form>`. Category creation remains a button/semantic group, never a nested form.
7. Accept `firstInputRef` on the URL input so the modal can guarantee first-input focus.

The direct page will pass the history retry draft as `initialValues` and increment a `formInstanceKey` when a retry is selected. This preserves the current behavior of restoring URL/title, clearing categories/memo, and requiring the user to choose categories again; it avoids adding missing category IDs to the history API.

### Home modal

Create a feature-specific `ReferenceSubmissionModal` rather than a generic new dialog abstraction:

```ts
export interface ReferenceSubmissionModalProps {
  open: boolean
  returnFocusRef: RefObject<HTMLElement | null>
  onClose: () => void
  onSubmitted: (referenceAnalysisId: string) => void
}
```

The modal will:

- Render through the existing `ModalPortal` (`components/overlay/ModalPortal.tsx:1-8`) and use `AnimatePresence`/`motion` from the already-installed `framer-motion` dependency (`package.json:47`); no dependency change.
- Use a backdrop `motion.div` with opacity fade and a panel `motion.section` with `opacity`, `scale: 0.96 -> 1`, and a short vertical `y` transition. Normal duration is exactly `0.2` seconds; `useReducedMotion()` changes duration to `0` and removes perceptible movement.
- Use responsive CSS for one DOM dialog: desktop classes center the panel; mobile classes use `items-end`, a full-width panel, a top-rounded bottom-sheet surface, and a bounded scroll area. Do not add another JS mobile detector; `lib/device/mobileBrowser.ts:30-43` remains the existing result/handoff detector.
- Set `role="dialog"`, `aria-modal="true"`, an accessible `aria-labelledby`, and a visible title such as `레퍼런스 인텔리전스로 분석 시작`.
- Use the existing `useDialogFocus` hook (`features/settings/hooks/useDialogFocus.ts:12-78`) for body-scroll lock, Tab trapping, Escape handling, and CTA focus restoration. Add only an optional `initialFocusRef` to that hook so the first URL input—not the close button—is focused on open; existing callers keep the current first-focusable fallback.
- Expose an accessible X button and backdrop close. The modal's close guard must reject X, Escape, and backdrop close while `isSubmitting` is true. The submit button is disabled by the shared form during the same interval.
- Keep the shared form mounted and its values intact when submission returns an error. The modal has no status/result/polling UI and does not call `useReferenceIntelligence`.
- On success, invoke `onSubmitted(referenceAnalysisId)` exactly once. The home owner closes the modal and performs `router.push('/reference?referenceAnalysisId=<encoded id>')`.

Because `useDialogFocus` currently depends on `onClose`, the modal will keep its close callback stable and read the current submitting state from a ref. That prevents a submitting-state update from causing focus restoration while the dialog is still open.

### Home trigger and navigation

`AnalyzeHomeBenchmarkSubmission` becomes a client component with a `button` trigger, a stable `ref`, local `isOpen`, and `useRouter`:

```tsx
<button
  ref={triggerRef}
  type="button"
  aria-haspopup="dialog"
  aria-expanded={isOpen}
  onClick={() => setIsOpen(true)}
>
  레퍼런스 인텔리전스로 분석 시작하기
</button>
<ReferenceSubmissionModal
  open={isOpen}
  returnFocusRef={triggerRef}
  onClose={handleClose}
  onSubmitted={(referenceAnalysisId) => {
    setIsOpen(false)
    router.push(`/reference?referenceAnalysisId=${encodeURIComponent(referenceAnalysisId)}`)
  }}
/>
```

The click itself must not navigate. The only navigation is after a successful POST, and it uses the existing `/reference` query-driven polling surface. Direct `/reference` entry, `/analysis`, project history, handoff storage, and direct-generation compatibility paths are not changed.

## 3. Exact file ownership and change matrix

### Create

- `features/referenceIntelligence/ui/ReferenceSubmissionForm.tsx` — shared fields, category selector composition, parser invocation, existing submission hook wiring, error/pending preservation, retry initial values.
- `features/referenceIntelligence/ui/ReferenceSubmissionForm.test.ts` — shared form focused DOM/wire behavior.
- `features/referenceIntelligence/ui/ReferenceSubmissionModal.tsx` — portal, motion, responsive dialog/bottom sheet, close guard, focus contract, and success callback; no polling/result logic.
- `features/referenceIntelligence/ui/ReferenceSubmissionModal.test.ts` — dialog semantics, focus, close paths, pending guard, failure retention, and reduced-motion-safe rendering.

### Modify

- `app/_components/AnalyzeHomeBenchmarkSubmission.tsx` — replace the direct `Link` with the accessible modal trigger and success navigation owner.
- `app/_components/AnalyzeHomeBenchmarkSubmission.test.ts` — replace href assertions with no-navigation-open, dialog, success route, and focus-restoration assertions.
- `features/referenceIntelligence/ui/ReferenceIntelligencePage.tsx` — remove inline form state/parser/submission wiring and render `ReferenceSubmissionForm`; preserve query selection, polling/result/history/mobile branches and retry draft semantics.
- `features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts` — retain canonical UUID-only and category-create isolation coverage through the shared form, add direct-route preservation and retry initial-value coverage.
- `features/settings/hooks/useDialogFocus.ts` — add optional `initialFocusRef`; preserve existing fallback behavior and all current callers.
- `features/settings/hooks/useDialogFocus.test.ts` — add the initial-target focus case while retaining Escape, Tab, body-scroll, and restoration tests.

### Explicitly reuse without modification

- `components/overlay/ModalPortal.tsx` — existing body portal.
- `features/referenceIntelligence/hooks/useReferenceIntelligence.ts` — existing categories/submission/polling hooks; no new API call or poller.
- `features/referenceIntelligence/lib/referenceSubmission.ts` — existing canonical parser.
- `features/referenceIntelligence/ui/ReferenceCategorySelector.tsx` and its test — existing UUID-only category UI and nested-form regression.
- `lib/device/mobileBrowser.ts` — existing mobile result/handoff detector; modal layout uses CSS responsiveness.
- `components/loading/AnalysisLoadingOverlay.tsx` — unrelated status overlay; the modal must not place it inside the input dialog.

### Do not change or delete

- `app/(shell)/page.tsx` and `app/(shell)/reference/page.tsx` route composition.
- `lib/services/referenceIntelligence.ts`, API types, Backend/API contracts, DB, and environment values.
- `/analysis`, history compatibility, handoff storage, direct-generation, `ReferenceActionSidebar`, and legacy route behavior.
- E2E specs, Playwright runner/config, and any stale unrelated tests/plans.

## 4. Bite-sized TDD execution sequence

The following is the implementation order after a separate execution approval. Each step writes only its listed files and must remain green before the next step.

### Step 1 — Extract the shared form

Test first in `features/referenceIntelligence/ui/ReferenceSubmissionForm.test.ts`:

- Render with one named category and mock `useReferenceSubmission`/`useReferenceCategories`.
- Fill URL/title, open `카테고리`, select the named category, submit, and assert the hook receives exactly `{ sourceUrl, title, categoryIds: [UUID], memo: null }`; assert no category-name or category-ID text input is present.
- Assert category creation click/Enter does not call the analysis submit mock and the DOM contains only one outer form.
- Resolve a failed submission and assert URL/title/memo/selected category values and an accessible error remain.
- Render with `initialValues` and assert the retry draft is visible while categories remain selectable.

Implement `ReferenceSubmissionForm.tsx` by moving the current `ReferenceIntelligencePage` form state/handler at lines 62-130 into the shared component, preserving `ReferenceCategorySelector` callbacks and `parseReferenceSubmission`. Do not alter `useReferenceSubmission` or the service. Run:

```sh
pnpm vitest run features/referenceIntelligence/ui/ReferenceSubmissionForm.test.ts features/referenceIntelligence/ui/ReferenceCategorySelector.test.ts
```

Expected result: the new form and existing category regression tests pass; the request mock sees one canonical UUID-only payload and no duplicate submit.

### Step 2 — Add deterministic first-input focus support

Extend `features/settings/hooks/useDialogFocus.test.ts` first with a harness that supplies both a close button and an `initialFocusRef`, then assert the supplied input receives focus on open. Keep assertions for Escape close, body overflow restoration, return focus, and Tab wrapping.

Implement the smallest optional hook change in `features/settings/hooks/useDialogFocus.ts`:

```ts
interface UseDialogFocusOptions {
  open: boolean
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
  initialFocusRef?: RefObject<HTMLElement | null>
}

const target = initialFocusRef?.current ?? focusable()[0]
target?.focus()
```

The current first-focusable behavior remains when no target is supplied, so settings, withdrawal, and credit dialogs preserve their contract. Run the existing focus test plus the new focused case before moving on.

### Step 3 — Build the feature-specific animated modal

Test first in `features/referenceIntelligence/ui/ReferenceSubmissionModal.test.ts` using jsdom and deterministic Framer Motion mocks only if required by the test environment:

1. `open` renders a portal dialog with `role=dialog`, `aria-modal=true`, an accessible title, and the shared URL input; `closed` renders no dialog.
2. After open, the URL input is focused, Escape/X/backdrop call `onClose`, and clicking inside the panel does not close it. Closing restores the trigger focus.
3. A pending/deferred submit disables the submit button and makes X, Escape, and backdrop inert; resolving success calls `onSubmitted` once.
4. A rejected/`null` submission leaves the dialog and entered values visible with `role=alert`.
5. The rendered panel has the desktop-centering/mobile-bottom-sheet class contract; mocking `useReducedMotion()` to true still renders without a motion-dependent assertion or timer race.

Implement `ReferenceSubmissionModal.tsx` with `ModalPortal`, `AnimatePresence`, `motion.div/section`, `useReducedMotion`, the stable close guard, `useDialogFocus({ initialFocusRef })`, and the shared form. Use `transition.duration = shouldReduceMotion ? 0 : 0.2`; do not add another dialog package, status component, or API behavior.

Run:

```sh
pnpm vitest run features/referenceIntelligence/ui/ReferenceSubmissionModal.test.ts features/settings/hooks/useDialogFocus.test.ts
```

Expected result: all dialog/focus tests pass, and no status/result/polling request is made by the modal.

### Step 4 — Connect the home CTA

Update `app/_components/AnalyzeHomeBenchmarkSubmission.test.ts` first:

- Assert the CTA is an accessible `button`, not a link, retains the exact label, and clicking it leaves the router untouched while opening one dialog.
- Complete the shared form with a mocked successful status and assert one route call to `/reference?referenceAnalysisId=<encoded UUID>`; assert the dialog closes.
- Close the dialog without submitting and assert focus returns to the CTA.

Implement the trigger/router integration in `AnalyzeHomeBenchmarkSubmission.tsx` using the stable `triggerRef`, `aria-haspopup`, `aria-expanded`, and the exact encoded query route. Keep `app/(shell)/page.tsx` unchanged. Run:

```sh
pnpm vitest run app/_components/AnalyzeHomeBenchmarkSubmission.test.ts
```

Expected result: CTA click opens the modal with no immediate navigation; only successful submission navigates to the existing status route.

### Step 5 — Replace only the direct-page form usage

Update `features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts` first to prove:

- Direct `/reference` with no query still renders the shared form and its current validation/category behavior.
- A successful direct submission still supplies its returned `referenceAnalysisId` to the existing polling hook/state branch.
- A history retry restores URL/title, clears categories/memo, and does not alter the existing status/result/history components.
- `/reference?referenceAnalysisId=<UUID>` still skips the input form and uses the existing query identity; the `analysisId` compatibility alias remains accepted.

Implement the page change by deleting only the duplicated field state/`handleSubmit`/inline `<form>` block and replacing it with `ReferenceSubmissionForm`. Keep `requestedId`, `analysisId`, `useReferenceIntelligence`, `useReferenceHistory`, mobile gating, result rendering, and retry draft transition unchanged. Use a remount key for retry initial values rather than adding a new store or API field.

Run the complete focused UI slice:

```sh
pnpm vitest run \
  app/_components/AnalyzeHomeBenchmarkSubmission.test.ts \
  features/referenceIntelligence/ui/ReferenceSubmissionForm.test.ts \
  features/referenceIntelligence/ui/ReferenceSubmissionModal.test.ts \
  features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts \
  features/referenceIntelligence/ui/ReferenceCategorySelector.test.ts \
  features/settings/hooks/useDialogFocus.test.ts \
  features/referenceIntelligence/hooks/useReferenceIntelligence.test.ts \
  lib/services/referenceIntelligence.test.ts
```

Expected result: all listed focused tests pass; existing polling/service/category regressions remain green; no E2E is run.

## 5. Final verification gates

Run from `/Users/phw/bukae_client/apps/bukae_analyze` after all implementation files stop changing:

```sh
pnpm vitest run \
  app/_components/AnalyzeHomeBenchmarkSubmission.test.ts \
  features/referenceIntelligence/ui/ReferenceSubmissionForm.test.ts \
  features/referenceIntelligence/ui/ReferenceSubmissionModal.test.ts \
  features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts \
  features/referenceIntelligence/ui/ReferenceCategorySelector.test.ts \
  features/settings/hooks/useDialogFocus.test.ts \
  features/referenceIntelligence/hooks/useReferenceIntelligence.test.ts \
  lib/services/referenceIntelligence.test.ts
pnpm typecheck
pnpm lint
pnpm --filter bukae_analyze exec next build --webpack
git diff --check
git status --short --branch
```

Expected results:

- Focused Vitest exits 0 with all named files passing, including modal accessibility/interaction and direct `/reference` compatibility.
- `pnpm typecheck` exits 0.
- `pnpm lint` exits 0; the known baseline warnings may remain, but no new error or warning attributable to this slice is accepted.
- The explicit Webpack build exits 0 and produces the existing routes; do not use the known-risk Turbopack `pnpm build:analyze` as the gate.
- `git diff --check` produces no whitespace errors.
- Final status contains only the intentional implementation files from Section 3; no generated `.next-e2e` or unrelated `tsconfig` changes are retained.
- Do not run `pnpm e2e`, `pnpm e2e:final`, `pnpm e2e:ci`, browser tests, push, deploy, SQL, or Backend/API checks for this Frontend-only plan.

## 6. Intentional commit boundary and handoff

After all gates pass, create one local Frontend commit containing only:

- `features/referenceIntelligence/ui/ReferenceSubmissionForm.tsx`
- `features/referenceIntelligence/ui/ReferenceSubmissionForm.test.ts`
- `features/referenceIntelligence/ui/ReferenceSubmissionModal.tsx`
- `features/referenceIntelligence/ui/ReferenceSubmissionModal.test.ts`
- `app/_components/AnalyzeHomeBenchmarkSubmission.tsx`
- `app/_components/AnalyzeHomeBenchmarkSubmission.test.ts`
- `features/referenceIntelligence/ui/ReferenceIntelligencePage.tsx`
- `features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts`
- `features/settings/hooks/useDialogFocus.ts`
- `features/settings/hooks/useDialogFocus.test.ts`

Use the repository convention and Korean imperative summary, for example:

```sh
git add \
  app/_components/AnalyzeHomeBenchmarkSubmission.tsx \
  app/_components/AnalyzeHomeBenchmarkSubmission.test.ts \
  features/referenceIntelligence/ui/ReferenceSubmissionForm.tsx \
  features/referenceIntelligence/ui/ReferenceSubmissionForm.test.ts \
  features/referenceIntelligence/ui/ReferenceSubmissionModal.tsx \
  features/referenceIntelligence/ui/ReferenceSubmissionModal.test.ts \
  features/referenceIntelligence/ui/ReferenceIntelligencePage.tsx \
  features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts \
  features/settings/hooks/useDialogFocus.ts \
  features/settings/hooks/useDialogFocus.test.ts
git commit -m "[analyze] feat: 홈 레퍼런스 분석 모달 추가"
```

Do not push or deploy. The final execution report must include the commit SHA, clean worktree, focused/static/build evidence, and confirmation that `/analysis`, history, handoff, direct-generation, Backend/API/DB, and E2E were untouched.

## 7. Blockers and risks

- Implementation precondition: satisfied. The prior Frontend adapter is committed and clean at `7600cc2569455beb46c4cfe209b42456b27440dd`.
- Blockers: none found. The existing category, analysis POST, status query, and result contracts are sufficient; no Backend coordination or Main review is required for this single-repository plan.
- Focus risk: the existing focus hook would focus the first dialog button rather than the first input if reused unchanged; the optional `initialFocusRef` is therefore part of the minimal plan and must retain all existing dialog behavior.
- Motion/test risk: Framer Motion can add asynchronous animation behavior in jsdom. Tests must assert semantic state and callbacks, using deterministic motion mocks only where needed; the Webpack gate remains the production integration check.
- Retry risk: reference history does not carry original category IDs/memo. Preserve the current safe behavior of restoring URL/title and requiring fresh category selection; do not expand the API to make exact replay part of this task.
