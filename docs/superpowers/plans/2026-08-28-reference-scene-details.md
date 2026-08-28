# Reference Evidence And Scene Details Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `ReferenceIndividualView`에서 `연출 해석`와 `사용된 장면 해석`을 각각 독립적인 기본 닫힘 native `<details>` 섹션으로 제공한다.

**Architecture:** Keep existing framework-stage data flow: `scenesById` maps `result.scenes`, `linkedScenes` follows `stage.sceneIds`, and framework card order remains `통합 해석 -> 연출 해석 -> 사용된 장면 해석`. Wrap evidence and scene lists in separate native details elements, keep each summary independent, change evidence card icon from `ScanEye` to `SearchCheck`, and do not reintroduce count or numbered labels.

**Tech Stack:** React 19, TypeScript, Tailwind CSS, Lucide React, Vitest, Testing Library, Next.js 16 Webpack build

## Global Constraints

- Scope is only `/Users/phw/bukae_client`.
- Do not modify backend or AI repositories.
- Execution may modify only `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx` and `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.test.ts`.
- Keep original API response, mapper behavior, and view types unchanged.
- Preserve framework card order: `통합 해석 -> 연출 해석 -> 사용된 장면 해석`.
- `연출 해석` must be an independent native `<details>` element, closed by default.
- `연출 해석` summary must show title `연출 해석` plus Lucide `ChevronDown`.
- Evidence card icon must be Lucide `SearchCheck`, not `ScanEye`.
- Evidence cards must keep existing card structure and evidence sentence text.
- Evidence cards must not render `근거 01`, `근거 02`, or any evidence number label.
- `사용된 장면 해석` must be a separate independent native `<details>` element, closed by default, below the evidence details.
- `사용된 장면 해석` summary must show title `사용된 장면 해석` plus Lucide `ChevronDown`.
- Scene details must not show a count label such as `장면 구성 1개`.
- Scene list must not render `장면 01`, `장면 02`, or any scene number label.
- Preserve existing scene icon-label-content rows, field labels, row content, and row icons: `ScanEye`, `Camera`, `Captions`, `Volume2`, `Clapperboard`.
- Preserve scene body text as `font-14-rg` and scene field labels as `font-14-md`.
- Omit `자막` and `오디오` rows when their arrays are empty.
- Do not show framework-card timestamps.
- Do not commit.

---

## Evidence From Current Code

- `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx:5` imports `ScanEye` but not `SearchCheck`.
- `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx:14` already creates `scenesById`.
- `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx:34` already resolves `linkedScenes` by `stage.sceneIds`.
- `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx:53` currently renders `연출 해석` as an always-open `div`.
- `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx:59` currently uses `ScanEye` for evidence cards.
- `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx:70` currently renders `사용된 장면 해석` as an always-open `div`.
- `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.test.ts:29` currently asserts there are no `details` elements, which must be reversed.

## Acceptance Criteria

- After opening the outer `영상 프레임워크` accordion, both inner sections are rendered as two separate `details` elements.
- Both `연출 해석` and `사용된 장면 해석` details are closed by default.
- Opening `연출 해석` reveals evidence text and a `.lucide-search-check` icon without opening `사용된 장면 해석`.
- Opening `사용된 장면 해석` reveals scene row labels/content without depending on evidence details state.
- DOM order keeps `연출 해석` before `사용된 장면 해석`.
- Evidence cards do not render numbered labels matching `/근거\s+0\d/`.
- Scene details do not render `장면 구성 1개` or numbered labels matching `/장면\s+0\d/`.
- Framework card does not render timestamps; full transcript still renders timestamp after opening `전체 스크립트`.
- Focused `ReferenceIndividualView` test passes.
- Full current-tree Vitest excluding `.worktrees` passes.
- Typecheck passes.
- Webpack production build passes.

---

### Task 1: Convert Evidence And Scene Blocks To Independent Closed Details

**Files:**
- Modify: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.test.ts`
- Modify: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx`

**Interfaces:**
- Consumes: existing `ReferenceIndividualView` props, parsed `basic-v3-public-completed.json`, `linkedScenes`, `stage.videoEvidence`
- Produces: two independent closed native details sections with preserved evidence and scene content

- [ ] **Step 1: Write failing behavior assertions**

In `ReferenceIndividualView.test.ts`, replace the no-details assertions with checks for two independent details elements and their native `.open` state. Do not use descendant text absence to prove closed state because native closed `<details>` keeps descendants in the DOM.

```ts
const frameworkContent = screen.getByRole('heading', { name: '도입' }).closest('article')!
const evidenceSummary = screen.getByText('연출 해석')
const sceneSummary = screen.getByText('사용된 장면 해석')
const evidenceDetails = evidenceSummary.closest('details')!
const sceneDetails = sceneSummary.closest('details')!

expect(evidenceDetails).toBeTruthy()
expect(sceneDetails).toBeTruthy()
expect(evidenceDetails).not.toBe(sceneDetails)
expect(evidenceDetails.open).toBe(false)
expect(sceneDetails.open).toBe(false)
expect(
  Boolean(evidenceDetails.compareDocumentPosition(sceneDetails) & Node.DOCUMENT_POSITION_FOLLOWING)
).toBe(true)
expect(evidenceSummary.closest('summary')?.querySelector('svg')).toBeTruthy()
expect(sceneSummary.closest('summary')?.querySelector('svg')).toBeTruthy()
expect(frameworkContent.querySelectorAll('details')).toHaveLength(2)
```

- [ ] **Step 2: Add independent opening assertions**

Continue the same test: open evidence first, verify the evidence details opened while the scene details stayed closed, then open scene details and verify both details are open. Keep text presence assertions after the relevant clicks, but do not use absence of descendant text as proof of closed state.

```ts
fireEvent.click(evidenceSummary)
expect(evidenceDetails.open).toBe(true)
expect(sceneDetails.open).toBe(false)
const evidenceObservation = screen.getByText(analysis.result!.frameworkStages[0]!.videoEvidence[0]!.observation)
expect(evidenceObservation).toBeTruthy()
expect(evidenceObservation.closest('li')?.querySelector('.lucide-search-check')).toBeTruthy()
expect(evidenceObservation.closest('li')?.querySelector('.lucide-scan-eye')).toBeNull()
expect(screen.queryByText(/근거\s+0\d/)).toBeNull()

fireEvent.click(sceneSummary)
expect(evidenceDetails.open).toBe(true)
expect(sceneDetails.open).toBe(true)
expect(screen.getByText('장면 내용').classList.contains('font-14-md')).toBe(true)
expect(screen.getByText(/인물.*설명.*제품/).classList.contains('font-14-rg')).toBe(true)
expect(screen.getByText('촬영 방식')).toBeTruthy()
expect(screen.getByText(/고정.*클로즈업.*중앙/)).toBeTruthy()
expect(screen.queryByText('자막')).toBeNull()
expect(screen.queryByText('오디오')).toBeNull()
expect(screen.getByText('서사 역할')).toBeTruthy()
expect(screen.queryByText('장면 구성 1개')).toBeNull()
expect(screen.queryByText(/장면\s+0\d/)).toBeNull()
```

- [ ] **Step 3: Keep timestamp regression assertions**

Keep the existing timestamp expectations, but make them run after opening only the relevant inner details.

```ts
expect(screen.queryAllByLabelText('타임스탬프 0:00–0:01')).toHaveLength(0)
fireEvent.click(screen.getByRole('button', { name: '전체 스크립트' }))
expect(screen.getAllByLabelText('타임스탬프 0:00–0:01')).toHaveLength(1)
```

- [ ] **Step 4: Keep caption/audio row test with scene details opened**

In the non-empty caption/audio test, open `사용된 장면 해석` before asserting scene rows.

```ts
fireEvent.click(screen.getByText('사용된 장면 해석'))
expect(screen.getByText('자막').classList.contains('font-14-md')).toBe(true)
expect(screen.getByText('상단 고정 자막')).toBeTruthy()
expect(screen.getByText('오디오').classList.contains('font-14-md')).toBe(true)
expect(screen.getByText('경쾌한 효과음')).toBeTruthy()
expect(screen.queryByText(/장면\s+0\d/)).toBeNull()
```

- [ ] **Step 5: Run focused test and confirm failure**

Run:

```bash
pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/ui/ReferenceIndividualView.test.ts --exclude '.worktrees/**'
```

Expected before implementation: FAIL because evidence and scene sections are not native closed details and evidence still uses `ScanEye`.

- [ ] **Step 6: Implement minimal component change**

In `ReferenceIndividualView.tsx`:

- Add `SearchCheck` to the Lucide import.
- Wrap the evidence section in a native closed `<details>` with a `<summary>` containing `연출 해석` and `ChevronDown`.
- Change only the evidence card icon from `<ScanEye />` to `<SearchCheck />`.
- Keep evidence card `<li>` structure and evidence observation `<p>`.
- Do not add evidence number labels.
- Wrap the scene section in its own native closed `<details>` with a `<summary>` containing `사용된 장면 해석` and `ChevronDown`.
- Keep scene rows and labels/content/icons unchanged.
- Do not add count labels or scene number labels.

Implementation shape:

```tsx
<details className="group mt-5 space-y-3 border-t border-white/10 pt-4">
  <summary className="flex cursor-pointer list-none items-center justify-between font-13-md text-[#e8fff7] [&::-webkit-details-marker]:hidden">
    <span>연출 해석</span>
    <ChevronDown aria-hidden size={16} className="text-highlight transition-transform group-open:rotate-180" />
  </summary>
  <ul className="mt-3 space-y-3">
    {stage.videoEvidence.map((evidence) => (
      <li key={`${evidence.referenceAnalysisId}-${evidence.frameworkStageId}-${evidence.startSec}-${evidence.endSec}`} className="rounded-xl border border-highlight/20 bg-gradient-to-br from-highlight/[0.07] to-black/10 p-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-highlight/20 bg-highlight/10 text-highlight">
            <SearchCheck aria-hidden size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-14-rg leading-relaxed text-white/80">{evidence.observation}</p>
          </div>
        </div>
      </li>
    ))}
  </ul>
</details>
```

```tsx
{linkedScenes.length > 0 && (
  <details className="group mt-5 space-y-3 border-t border-white/10 pt-4">
    <summary className="flex cursor-pointer list-none items-center justify-between font-13-md text-[#e8fff7] [&::-webkit-details-marker]:hidden">
      <span>사용된 장면 해석</span>
      <ChevronDown aria-hidden size={16} className="text-highlight transition-transform group-open:rotate-180" />
    </summary>
    <ul className="mt-3 space-y-3">
      {/* Keep the existing scene <li> rows here, without any count or scene number span. */}
    </ul>
  </details>
)}
```

- [ ] **Step 7: Run focused test**

Run:

```bash
pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/ui/ReferenceIndividualView.test.ts --exclude '.worktrees/**'
```

Expected after implementation: PASS.

- [ ] **Step 8: Run full current-tree Vitest excluding worktrees**

Run:

```bash
pnpm --filter bukae_analyze exec vitest run --exclude '.worktrees/**'
```

Expected: PASS.

- [ ] **Step 9: Run typecheck**

Run:

```bash
pnpm --filter bukae_analyze typecheck
```

Expected: exit code 0.

- [ ] **Step 10: Run Webpack production build**

Run:

```bash
pnpm --filter bukae_analyze exec next build --webpack
```

Expected: exit code 0.

- [ ] **Step 11: Confirm diff scope**

Run:

```bash
git -C /Users/phw/bukae_client diff -- apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.test.ts
git -C /Users/phw/bukae_client status --short
```

Expected: execution changes only the two product files listed above, plus this plan file from planning.

## Risks And Mitigations

- Native closed `<details>` keeps descendants in the DOM, so Testing Library text queries can still find closed content. Tests should assert closed/open behavior through the `.open` property, then use text/icon assertions after clicking the relevant summary.
- Evidence and scene details can accidentally share one disclosure wrapper. Test asserts two distinct `details` elements and independent opening behavior.
- Evidence icon can remain `ScanEye`. Test asserts `.lucide-search-check` exists in the evidence card and `.lucide-scan-eye` does not exist there.
- Number labels can return through copied markup. Test asserts `/근거\s+0\d/`, `/장면\s+0\d/`, and `장면 구성 1개` are absent.
- Framework timestamps can leak if `ReferenceTimecode` is reused. Existing timestamp regression remains required.

## Stop Rule

Stop after focused test, full current-tree Vitest excluding `.worktrees`, typecheck, and Webpack build pass. Do not commit.
