# Plan: 레퍼런스 리포트 텍스트 PDF

## For agentic workers REQUIRED SUB-SKILL

Use the `superpowers:writing-plans` format: exact files and interfaces, bite-sized red-green-refactor steps, concrete commands and expected results, and an intentional commit boundary. This document is a plan only. It does not authorize product edits until a separate execution approval.

## Goal

`ReferenceActionSidebar`의 대상 액션만 `촬영가이드 생성하기`에서 `레퍼런스 리포트 PDF 생성하기`로 교체한다. 완료된 Reference 분석 응답을 브라우저에서 `@react-pdf/renderer`로 텍스트 PDF로 만들고, 원래 클릭에서 연 새 탭에 미리보기를 열며 같은 Blob을 브라우저 다운로드로 제공한다.

대상 액션은 `guide-generations` API, `/shooting-guide`, Step 4, 영상 다운로드, 프레임·이미지·FFmpeg를 사용하지 않는다. 기존 촬영가이드 진입점과 다른 Reference 액션은 변경하지 않는다.

## Baseline and current evidence

- Repository boundary: `/Users/phw/bukae_client/apps/bukae_analyze`
- Baseline: `develop@56fb487f5984f1857d536772d410f199c171f3dd`, upstream `origin/develop`, clean worktree.
- Approved design: `docs/superpowers/specs/2026-08-18-reference-report-text-pdf-design.md`
- Current target: `features/referenceIntelligence/ui/ReferenceActionSidebar.tsx` imports `useRouter` and `startReferenceGuideGeneration`; `startGuideGeneration` calls the guide API and pushes `/shooting-guide`.
- Current target test: `features/referenceIntelligence/ui/ReferenceActionSidebar.test.tsx` asserts the guide API, Step 4 route, credit table, and guide drawer. Those expectations must be replaced, not preserved.
- Current parent: `features/referenceIntelligence/ui/ReferenceIntelligencePage.tsx` has `status.title`, `status.sourceUrl`, `status.memo`, and `status.result`, but currently passes only `referenceAnalysisId` and the prompt projection to the sidebar.
- Current report-relevant domain: `lib/types/domain/referenceIntelligence.ts` exposes `ReferenceAnalysisResult`, which retains `exportPrompt`; the API result also retains framework `role`, transcript segments, and style observations. `ReferenceAnalysisResultView` is intentionally narrower for the existing prompt/display projection and will not be widened for this task.
- Existing browser infrastructure: `features/settings/hooks/useDialogFocus.ts` already supports `initialFocusRef`; `components/overlay/ModalPortal.tsx` is reusable but the target report panel does not need a new dialog abstraction.
- Existing PDF-like code in `features/shootingGuide` fetches a server artifact and prints HTML. It is not a dependency for this browser-only report and remains untouched.
- No `@react-pdf/renderer` dependency or Reference report PDF module exists in the app.

## Architecture and ownership

1. `features/referenceIntelligence/lib/referenceReport.ts` owns the browser-independent report input type, validation, normalization, time formatting, and optional-section mapping.
2. `features/referenceIntelligence/ui/ReferenceReportDocument.tsx` owns only `@react-pdf/renderer` text primitives, the one local NanumGothic registration, and document layout. It must not import media, fetch, API services, router utilities, or image primitives.
3. `features/referenceIntelligence/lib/referenceReportPdf.tsx` validates the input and calls `pdf(ReferenceReportDocument).toBlob()`. It is imported only by the client sidebar path.
4. `ReferenceActionSidebar` owns the click-time temporary preview tab, loading/error state, Blob URL lifetime, preview navigation, and explicit download link. It does not own API calls or route navigation.
5. `ReferenceIntelligencePage` passes the already-loaded metadata and domain result to the sidebar. The report action never refetches by `referenceAnalysisId`.
6. Existing prompt projection behavior stays separate: `projection` continues to serve the local prompt builder; `reportInput.result` uses the full domain result so transcript, stage style, role, and `exportPrompt` remain available to the PDF.

## Exact interfaces and rules

Create these types in `features/referenceIntelligence/lib/referenceReport.ts`:

```ts
import type { ReferenceAnalysisResult } from '@/lib/types/domain/referenceIntelligence'

export interface ReferenceReportInput {
  title: string | null
  sourceUrl: string | null
  memo: string | null
  result: ReferenceAnalysisResult | null
}

export interface ReferenceReportData {
  title: string
  sourceUrl: string
  memo: string | null
  result: ReferenceAnalysisResult
}

export type ReferenceReportValidationCode =
  | 'TITLE_REQUIRED'
  | 'SOURCE_URL_REQUIRED'
  | 'SOURCE_URL_INVALID'
  | 'RESULT_REQUIRED'
  | 'RESULT_CONTENT_REQUIRED'

export type ReferenceReportValidation =
  | { ok: true; data: ReferenceReportData }
  | { ok: false; code: ReferenceReportValidationCode; message: string }

export interface ReferenceReportTranscriptItem {
  timecode: string
  text: string
}

export interface ReferenceReportFrameworkItem {
  name: string
  role: string
  contentSummary: string
  transcript: string[]
}

export interface ReferenceReportStyleItem {
  label: string
  values: string[]
}

export interface ReferenceReportSections {
  summary: string[]
  transcript: ReferenceReportTranscriptItem[]
  framework: ReferenceReportFrameworkItem[]
  style: ReferenceReportStyleItem[]
  prompt: string | null
}

export function validateReferenceReportInput(input: ReferenceReportInput): ReferenceReportValidation
export function buildReferenceReportSections(result: ReferenceAnalysisResult): ReferenceReportSections
export function formatReferenceTime(seconds: number): string
```

Validation and normalization are exact:

- Trim `title`; empty or `null` returns `TITLE_REQUIRED`.
- Trim `sourceUrl`; empty or `null` returns `SOURCE_URL_REQUIRED`; `new URL(trimmed)` failure returns `SOURCE_URL_INVALID`. Preserve the trimmed URL and do not fetch it.
- `result === null` returns `RESULT_REQUIRED`.
- Build sections from the result and require at least one nonblank item across summary, transcript, framework, style, or prompt; otherwise return `RESULT_CONTENT_REQUIRED`.
- Trim `memo`; represent blank or `null` as `null`.
- Summary maps `videoSummary.content`, `flow`, and the three summary lines, omitting blank values.
- Transcript maps nonblank segment text with `MM:SS–MM:SS` timecodes from `startSec` and `endSec`; an empty result hides the section.
- Framework maps each stage's `name`, `role`, `contentSummary`, and nonblank transcript text selected by `transcriptSegmentIds`; stages with no renderable value are omitted.
- Style maps nonblank `overallStyle` values and nonblank stage style observation descriptions. Empty groups are omitted.
- Prompt maps only the existing `result.exportPrompt`; blank text becomes `null`. No new recommendation text is generated.
- The mapping function never reads `thumbnailUrl`, embeds, source media, or any URL response.

Create `features/referenceIntelligence/ui/ReferenceReportDocument.tsx` with this public prop:

```ts
export interface ReferenceReportDocumentProps {
  data: ReferenceReportData
}

export function ReferenceReportDocument({ data }: ReferenceReportDocumentProps): JSX.Element
```

The document renders A4 text content in this order: title, source URL, optional memo, optional analysis summary, optional transcript, optional framework analysis, optional style analysis, and optional prompt/recommendation. It uses `Document`, `Page`, `View`, and `Text` only. It never renders `Image`, downloads an asset, or creates a fallback section. The document must contain title, URL, and at least one nonblank analysis item because validation runs before rendering.

At module scope, register the vendored font exactly once:

```ts
Font.register({
  family: 'NanumGothic',
  src: '/fonts/NanumGothic-Regular.ttf',
})
```

Set `fontFamily: 'NanumGothic'` on the page/text style base so every `Text` node uses the registered local font. Do not use a Latin-only react-pdf built-in font or a runtime remote font URL. The font and license files must match the pinned source, SHA-256, and byte count before the PDF implementation is enabled.

Create `features/referenceIntelligence/lib/referenceReportPdf.tsx` with:

```ts
export class ReferenceReportError extends Error {
  readonly code: ReferenceReportValidationCode

  constructor(code: ReferenceReportValidationCode, message: string) {
    super(message)
    this.name = 'ReferenceReportError'
    this.code = code
  }
}

export async function createReferenceReportBlob(input: ReferenceReportInput): Promise<Blob>
```

`createReferenceReportBlob` calls `validateReferenceReportInput`, throws `ReferenceReportError` with the exact validation code/message on failure, and otherwise returns the Blob from `pdf(React.createElement(ReferenceReportDocument, { data })).toBlob()`. It performs no network request.

Change `ReferenceActionSidebar` props to:

```ts
export interface ReferenceActionSidebarProps {
  reportInput: ReferenceReportInput
  projection: ReferencePromptProjection
  onOpenSubmissionModal: () => void
  submissionTriggerRef: RefObject<HTMLButtonElement | null>
}
```

Remove `referenceAnalysisId`, `useRouter`, `startReferenceGuideGeneration`, and all guide credit/push state from this component. Keep `projection`, prompt copying, and the additional-reference action unchanged.

The target `ActionIcon` becomes:

- `aria-label="레퍼런스 리포트 PDF 생성하기"`
- description `분석 결과를 텍스트 PDF로 미리 보고 다운로드합니다.`
- no credit text
- text document icon
- click starts report generation immediately

The existing action drawer becomes a report status/download panel with `role="dialog"`, `aria-label="레퍼런스 리포트 PDF"`, a visible heading, and an accessible close button. The report panel state has no API or route state:

```ts
type ReportPanelState = 'idle' | 'generating' | 'ready' | 'error'
```

The sidebar lifecycle is:

1. Validate first. For missing title, URL, result, or renderable result text, open the report panel with `role="alert"`; do not call `window.open`, `createReferenceReportBlob`, `URL.createObjectURL`, or download.
2. For valid input, open `window.open('', '_blank')` synchronously in the original click handler, store the temporary tab handle, disable the target action, and render `role="status"` generation feedback.
3. Await `createReferenceReportBlob(reportInput)`. On success, create one object URL, expose an accessible `a` element with `download="reference-report.pdf"`, and navigate the still-open temporary tab to the same URL for preview.
4. If the popup is blocked or the user closed the temporary tab, keep the Blob URL and show an explicit second-gesture download link; never trigger a delayed automatic download.
5. On render/Blob failure, revoke any new object URL, close the still-open temporary tab, restore the target action, and show an explicit `role="alert"` message. No partial or empty PDF is treated as success.
6. While generating, disable the target action and the report-panel close controls; this prevents losing the temporary-tab lifecycle state during the asynchronous render. After ready/error, close is enabled.
7. Revoke the prior object URL before a new generation and on component unmount. Close an owned temporary tab on unmount or terminal render failure. Keep the ready URL alive while the preview/download panel or preview tab may use it.

## Exact file map

### Create

- `features/referenceIntelligence/lib/referenceReport.ts` — report input types, validation, normalization, timecodes, and optional-section mapping.
- `features/referenceIntelligence/lib/referenceReport.test.ts` — red-green coverage for required fields, URL validation, blank normalization, section mapping, and no-renderable-content rejection.
- `features/referenceIntelligence/ui/ReferenceReportDocument.tsx` — text-only `@react-pdf/renderer` document.
- `features/referenceIntelligence/lib/referenceReportPdf.tsx` — validated Blob creation adapter.
- `features/referenceIntelligence/lib/referenceReportPdf.test.tsx` — renderer invocation, Blob return, validation error propagation, and no network/media behavior.
- `public/fonts/NanumGothic-Regular.ttf` — vendored NanumGothic Regular font at the pinned source and byte count.
- `public/fonts/NanumGothic-OFL.txt` — vendored OFL license from the same pinned Google Fonts commit.

### Modify

- `apps/bukae_analyze/package.json` — add the runtime dependency through the filtered pnpm command in Step 1.
- `pnpm-lock.yaml` — record the resolved `@react-pdf/renderer` dependency and transitive packages.
- `features/referenceIntelligence/ui/ReferenceActionSidebar.tsx` — replace only the guide action with report generation, preview/download lifecycle, and accessible state.
- `features/referenceIntelligence/ui/ReferenceActionSidebar.test.tsx` — replace guide API/Step 4/credit expectations with report PDF behavior tests while retaining prompt and additional-reference coverage.
- `features/referenceIntelligence/ui/ReferenceIntelligencePage.tsx` — pass the loaded title, source URL, memo, and full domain result as `reportInput`; preserve all existing result/prompt/embed/history branches.
- `features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts` — assert the completed response metadata/result are handed to the sidebar without a new request or route.

### Explicitly reuse without modification

- `features/settings/hooks/useDialogFocus.ts` — already supports `initialFocusRef`; no focus-hook refactor.
- `components/overlay/ModalPortal.tsx` — no new portal abstraction.
- `features/referenceIntelligence/lib/prompt.ts` — prompt builder projection remains unchanged.
- `lib/types/domain/referenceIntelligence.ts` and `lib/types/api/referenceIntelligence.ts` — use existing `ReferenceAnalysisResult`; no DTO/schema/API change.
- `features/shootingGuide/**`, `lib/services/referenceGuideGenerations.ts`, and `/shooting-guide` — unrelated guide behavior remains unchanged.

### Do not create or modify

- Backend, AI, API services, database, environment variables, download/materialization providers, FFmpeg, image/frame assets, or new routes.
- `ReferenceAnalysisResultView` or the prompt projection types; the report uses the full existing domain result instead.
- E2E/Playwright files, stores, global state, or unrelated refactors.

## Bite-sized TDD execution sequence

Each step is executed only after a separate implementation approval. Write the failing test first, make the smallest implementation change, then refactor only after the focused test is green. Keep the listed file ownership isolated per step.

### Step 1 — Install the renderer and freeze the report contract

Install the one approved runtime dependency before adding renderer imports:

```sh
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze add @react-pdf/renderer
```

Expected result: only `apps/bukae_analyze/package.json` and `pnpm-lock.yaml` receive dependency metadata; no product source file changes occur in this command.

Vendor the pinned font and license, then verify both before writing the renderer module:

```sh
cd /Users/phw/bukae_client/apps/bukae_analyze
mkdir -p public/fonts
curl --fail --location --silent --show-error \
  --output public/fonts/NanumGothic-Regular.ttf \
  https://raw.githubusercontent.com/google/fonts/e1118da94a8cb00cf6d06cdac9ef13eb1e5c6ab7/ofl/nanumgothic/NanumGothic-Regular.ttf
curl --fail --location --silent --show-error \
  --output public/fonts/NanumGothic-OFL.txt \
  https://raw.githubusercontent.com/google/fonts/e1118da94a8cb00cf6d06cdac9ef13eb1e5c6ab7/ofl/nanumgothic/OFL.txt
test "$(wc -c < public/fonts/NanumGothic-Regular.ttf | tr -d ' ')" = "2054744"
printf '%s  %s\n' \
  '76f45ef4a6bcff344c837c95a7dcc26e017e38b5846d5ae0cdcb5b86be2e2d31' \
  'public/fonts/NanumGothic-Regular.ttf' | shasum -a 256 --check -
printf '%s  %s\n' \
  'eeacf16032901d0ed0456876ec77b8f0fda6b3fecec7d972f8543eb602e6c30f' \
  'public/fonts/NanumGothic-OFL.txt' | shasum -a 256 --check -
```

Expected result: the font is exactly `2,054,744` bytes, both SHA-256 checks pass, and the OFL license is present beside the vendored asset. A mismatch blocks the implementation step; do not substitute another font, source commit, or license.

Red tests in `features/referenceIntelligence/lib/referenceReport.test.ts`:

1. A valid title, HTTP URL, memo, and populated result returns `ok: true` with trimmed title/URL/memo.
2. Missing or whitespace-only title returns `TITLE_REQUIRED`.
3. Missing URL returns `SOURCE_URL_REQUIRED`; malformed URL returns `SOURCE_URL_INVALID`.
4. Missing result returns `RESULT_REQUIRED`.
5. A result whose every renderable field is blank returns `RESULT_CONTENT_REQUIRED`.
6. Blank memo becomes `null`; populated memo remains trimmed.
7. Summary, transcript, framework, stage-linked transcript, overall style, stage style observations, and `exportPrompt` map to their exact sections.
8. Empty transcript/framework/style/prompt values produce absent sections, not empty headings or fallback text.

Implement `referenceReport.ts`, then run:

```sh
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm vitest run features/referenceIntelligence/lib/referenceReport.test.ts
```

Expected result: the contract test exits 0 and the module has no React, browser, network, or PDF dependency.

### Step 2 — Render the text-only document and Blob adapter

Red tests in `features/referenceIntelligence/lib/referenceReportPdf.test.tsx`:

- Mock `@react-pdf/renderer`'s `pdf` factory and capture the supplied document element.
- A valid `ReferenceReportData` returns the mocked Blob and calls `toBlob` once.
- Invalid input throws `ReferenceReportError` with the matching validation code and never calls `pdf`.
- The document tree contains text data only; no media URL, image element, or fetch call is introduced.

Implement `ReferenceReportDocument.tsx` with deterministic A4 styles, the one exact `Font.register` call for `/fonts/NanumGothic-Regular.ttf`, and `fontFamily: 'NanumGothic'` on every PDF text style. Implement `referenceReportPdf.tsx` with the validated `pdf(...).toBlob()` call. Runtime font loading remains local; this slice adds no second PDF library or media asset.

Add the focused Korean render smoke in `features/referenceIntelligence/lib/referenceReportPdf.test.tsx`:

- Use Korean title, memo, summary, transcript, framework, style, and `exportPrompt` fixture text.
- Assert the document module registers `family: 'NanumGothic'` exactly once with `src: '/fonts/NanumGothic-Regular.ttf'`.
- Assert the renderer receives the Korean document and returns a nonzero Blob; assert no Latin-only font registration, image node, media URL, or fetch is used.

Run:

```sh
pnpm vitest run \
  features/referenceIntelligence/lib/referenceReport.test.ts \
  features/referenceIntelligence/lib/referenceReportPdf.test.tsx
```

Expected result: a valid full-text document produces one Blob through `@react-pdf/renderer`; missing/empty data cannot reach the renderer.

### Step 3 — Replace the sidebar guide path with report lifecycle

Update `features/referenceIntelligence/ui/ReferenceActionSidebar.test.tsx` first. Remove the guide-service/router mocks and add a deterministic `createReferenceReportBlob` mock plus browser spies for `window.open`, `URL.createObjectURL`, `URL.revokeObjectURL`, and an owned anchor click.

Add focused cases:

1. Clicking `레퍼런스 리포트 PDF 생성하기` starts one Blob render, does not call any guide service, does not call a router, opens one synchronous temporary tab, navigates it to the object URL, and exposes `reference-report.pdf` download.
2. Missing title, URL, or result shows an alert without opening a window, creating a Blob URL, or calling the Blob renderer.
3. Missing optional memo/transcript/framework/style/prompt sections still renders a nonempty title/URL/summary report; no empty section heading or `기록 없음` replacement appears.
4. A deferred Blob promise disables the target action, exposes generation status, and prevents duplicate render calls.
5. A renderer rejection closes the owned temporary tab, revokes the object URL if one exists, restores the target action, and exposes an alert.
6. `window.open` returning `null` preserves the ready Blob URL and exposes an explicit second-gesture download link; clicking it uses `reference-report.pdf` and does not auto-download before that click.
7. Unmount revokes the owned object URL and closes an owned temporary tab; existing prompt-copy and additional-reference tests remain green.

Implement only `ReferenceActionSidebar.tsx` for this slice. Remove the `useRouter`, `startReferenceGuideGeneration`, `Video`, guide credit table, guide panel, and guide dialog text. Keep the prompt dialog and additional-reference action unchanged. Use `FileText` or another existing text-document icon, no credit label, and the exact report ARIA label.

Run:

```sh
pnpm vitest run features/referenceIntelligence/ui/ReferenceActionSidebar.test.tsx
```

Expected result: report preview/download behavior is green; no `/shooting-guide` route or guide API call is possible from the target action.

### Step 4 — Pass the loaded result envelope from the page

Extend `features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts` with a completed status fixture containing non-null title, URL, memo, and the full result including transcript, stage style, and `exportPrompt`. Mock or inspect `ReferenceActionSidebar` props and assert:

- `reportInput.title`, `sourceUrl`, and `memo` equal the completed response metadata.
- `reportInput.result` is the same full domain result, including `exportPrompt` and stage role/style fields.
- The page still uses `createReferencePromptProjection(completedResult)` for the existing prompt action.
- No new `getReferenceAnalysis`, API service, router call, or URL change is introduced by rendering the sidebar.

Implement the smallest parent change in `ReferenceIntelligencePage.tsx`: pass `reportInput={{ title: status.title, sourceUrl: status.sourceUrl, memo: status.memo, result: status.result }}` only inside the existing desktop completed branch. Do not change status polling, mobile behavior, embeds, history, submission, or route composition.

Run the page and sidebar regression tests:

```sh
pnpm vitest run \
  features/referenceIntelligence/ui/ReferenceActionSidebar.test.tsx \
  features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts
```

Expected result: the report receives already-loaded data, while direct `/reference`, prompt building, history, mobile, and status compatibility remain green.

### Step 5 — Refactor and freeze the focused slice

Review the implementation against the exact interfaces. Remove duplicate trimming/section logic, ensure the object URL is created once per successful generation, ensure every owned temporary tab is closed on failure/unmount, and confirm no obsolete `startGuideGeneration`, `guide-generations`, or `/shooting-guide` reference remains in `ReferenceActionSidebar` or its test.

Run the complete focused gate:

```sh
pnpm vitest run \
  features/referenceIntelligence/lib/referenceReport.test.ts \
  features/referenceIntelligence/lib/referenceReportPdf.test.tsx \
  features/referenceIntelligence/ui/ReferenceActionSidebar.test.tsx \
  features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts \
  features/referenceIntelligence/lib/prompt.test.ts \
  lib/services/mappers/referenceIntelligenceMapper.test.ts
```

Expected result: every named test passes; no API, Backend, AI, image, frame, video, or E2E test is added to this frontend-only slice.

## Final verification gates

Run after all implementation files stop changing:

```sh
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm typecheck
pnpm lint
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze exec next build --webpack
cd /Users/phw/bukae_client/apps/bukae_analyze
test "$(wc -c < public/fonts/NanumGothic-Regular.ttf | tr -d ' ')" = "2054744"
printf '%s  %s\n' '76f45ef4a6bcff344c837c95a7dcc26e017e38b5846d5ae0cdcb5b86be2e2d31' 'public/fonts/NanumGothic-Regular.ttf' | shasum -a 256 --check -
printf '%s  %s\n' 'eeacf16032901d0ed0456876ec77b8f0fda6b3fecec7d972f8543eb602e6c30f' 'public/fonts/NanumGothic-OFL.txt' | shasum -a 256 --check -
git diff --check
git status --short --branch
```

Expected results:

- `pnpm typecheck` exits 0 with the full domain result and renderer types aligned.
- `pnpm lint` exits 0 without new errors from the report slice.
- The explicit Webpack build exits 0. Do not use the known-risk Turbopack `pnpm build:analyze` as the final gate.
- The font byte count and both font/license SHA-256 checks pass again immediately before handoff.
- `git diff --check` is clean and status contains only the planned implementation files plus the approved dependency lock changes.
- No E2E, push, deploy, SQL, Backend, AI, or production operation is run.

## Proposed implementation files and future commit boundary

The following are the only product/dependency files a later execution task may change:

```text
apps/bukae_analyze/package.json
pnpm-lock.yaml
apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.ts
apps/bukae_analyze/features/referenceIntelligence/lib/referenceReport.test.ts
apps/bukae_analyze/features/referenceIntelligence/lib/referenceReportPdf.tsx
apps/bukae_analyze/features/referenceIntelligence/lib/referenceReportPdf.test.tsx
apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceReportDocument.tsx
apps/bukae_analyze/public/fonts/NanumGothic-Regular.ttf
apps/bukae_analyze/public/fonts/NanumGothic-OFL.txt
apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceActionSidebar.tsx
apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceActionSidebar.test.tsx
apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIntelligencePage.tsx
apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIntelligencePage.test.ts
```

The current task commits only this plan document. A later execution task may use one implementation commit after the focused and final gates pass; it must not stage this plan, the approved spec, unrelated dirty files, generated output, or any excluded product boundary.

## Self-review

- Spec coverage: PASS — required title/URL/result validation, hidden optional sections, text-only sections, no-empty-PDF rule, NanumGothic registration, pinned asset/license checksum and byte verification, Korean render smoke, loading/errors, new-tab preview, explicit download, object-URL cleanup, and target-only route/API replacement each have an interface, implementation step, and focused assertion.
- Incomplete-value scan: PASS — no unfinished marker, unresolved decision, or incomplete value is present.
- Type consistency: PASS — report input uses the existing full `ReferenceAnalysisResult` domain type; the existing narrower prompt projection remains unchanged; page metadata handoff is explicit; renderer props and validation unions are closed; the static font and license are explicit file-map entries.
- Scope scan: PASS — only the Frontend app, its dependency metadata, the required static font/license assets, focused tests, and the plan are in scope; no Backend, AI, API, FFmpeg, images, routes, E2E, or unrelated refactor is planned.
