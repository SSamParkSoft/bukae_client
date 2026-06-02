# Reference Template Final Script Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Step3에서 사용자가 편집한 최종 스크립트를 Step4, PDF, 샷리스트의 유일한 스크립트 소스로 사용한다.

**Architecture:** 프론트는 reference template draft에서 슬롯값이 적용된 `finalScriptScenes`를 만들고 generation payload에 함께 보낸다. Step4 화면과 PDF 렌더링은 AI가 만든 narration/subtitle/script markdown 대신 `finalScriptScenes`를 우선 사용하고, AI 결과는 촬영가이드 필드에만 사용한다.

**Tech Stack:** Next.js App Router, TypeScript, Zustand/localStorage storage helpers, Vitest, React UI components.

---

## File Structure

- `apps/bukae_analyze/lib/types/domain/referenceTemplate.ts`
  - 최종 스크립트 씬 타입과 generation payload 필드를 정의한다.
- `apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts`
  - draft의 `displayFramework`와 `slotValues`를 이용해 최종 스크립트 씬을 생성한다.
- `apps/bukae_analyze/lib/storage/referenceTemplateStorage.test.ts`
  - 슬롯 치환, 삭제 반영, 빈 씬 보존/제외 정책을 검증한다.
- `apps/bukae_analyze/lib/services/mappers/generationMapper.ts`
  - generation request DTO에 최종 스크립트 씬을 포함한다.
- `apps/bukae_analyze/features/shootingGuide/hooks/state/useShootingGuideGenerationBootstrap.ts`
  - Step4 진입 시 마지막 generation 요청의 최종 스크립트 표면을 store에 전달한다.
- `apps/bukae_analyze/store/useShootingGuideDocumentStore.ts`
  - Step4 문서 store에 최종 스크립트 씬 map을 보관한다.
- `apps/bukae_analyze/features/shootingGuide/lib/mapShootingGuideToViewModel.ts`
  - 화면용 view model의 스크립트는 최종 스크립트 씬을 우선 사용한다.
- `apps/bukae_analyze/features/shootingGuide/lib/mapShootingGuideToViewModel.test.ts`
  - AI-generated narration 대신 최종 스크립트가 표시되는 회귀 테스트를 추가한다.
- `apps/bukae_analyze/features/shootingGuide/lib/shootingGuidePrintDocument.ts`
  - PDF/shotlist 문서 생성 시 최종 스크립트 씬을 우선 사용한다.
- `apps/bukae_analyze/features/shootingGuide/lib/shootingGuidePrintDocument.test.ts`
  - PDF markdown에서 삭제된 문장이 재등장하지 않는지 검증한다.
- `apps/bukae_analyze/features/planningSetup/ui/ReferenceTemplateWorkspace.tsx`
  - AI slot pill도 삭제/사용자지정 추가 선택 대상이 되도록 현재 visible text 기준으로 동작하게 보정한다.

---

### Task 1: Final Script Scene 타입과 빌더

**Files:**
- Modify: `apps/bukae_analyze/lib/types/domain/referenceTemplate.ts`
- Modify: `apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts`
- Test: `apps/bukae_analyze/lib/storage/referenceTemplateStorage.test.ts`

- [ ] **Step 1: Write failing tests**

Add tests that assert `buildReferenceTemplateGenerationPayload(projectId)` returns `finalScriptScenes` where:

```ts
expect(payload?.finalScriptScenes).toEqual([
  {
    sceneId: 'reference_scene_1',
    title: 'hook',
    script: '오늘은 AI로 주식하기 1일차입니다.',
    transition: expect.any(Object),
  },
]);
```

Also assert deleted text does not appear:

```ts
expect(payload?.finalScriptScenes?.some((scene) => scene.script.includes('삭제된 문장'))).toBe(false);
```

- [ ] **Step 2: Run targeted test and confirm failure**

Run:

```bash
pnpm --filter bukae_analyze test lib/storage/referenceTemplateStorage.test.ts
```

Expected: FAIL because `finalScriptScenes` is not implemented.

- [ ] **Step 3: Add types and builder**

Add a compact type:

```ts
export interface ReferenceTemplateFinalScriptScene {
  sceneId: string;
  title: string;
  script: string;
  transition?: ReferenceTemplateTransition;
}
```

Update `ReferenceTemplateGenerationPayload`:

```ts
finalScriptScenes?: ReferenceTemplateFinalScriptScene[];
```

Implement a builder that:

- starts from `draft.result.displayFramework`
- applies `draft.slotValues` to `[label]` placeholders and any raw original text that still exists
- applies stored text/block removals one last time
- keeps scene order
- returns empty script for a kept empty scene, but excludes removed blocks

- [ ] **Step 4: Run targeted test and confirm pass**

Run:

```bash
pnpm --filter bukae_analyze test lib/storage/referenceTemplateStorage.test.ts
```

Expected: PASS.

---

### Task 2: Generation request payload carries final script

**Files:**
- Modify: `apps/bukae_analyze/lib/services/mappers/generationMapper.ts`
- Test: existing mapper/storage tests as needed

- [ ] **Step 1: Add mapper assertion**

Add or update a test that maps a generation start command and checks:

```ts
expect(dto.referenceTemplatePayload.finalScriptScenes).toEqual(command.referenceTemplatePayload.finalScriptScenes);
```

- [ ] **Step 2: Run mapper test**

Run:

```bash
pnpm --filter bukae_analyze test lib/services/mappers/generationMapper.test.ts
```

Expected: FAIL if current mapper drops `finalScriptScenes`.

- [ ] **Step 3: Include `finalScriptScenes` in DTO**

In `mapGenerationStartToDto`, forward:

```ts
finalScriptScenes: payload.finalScriptScenes,
```

- [ ] **Step 4: Re-run mapper test**

Run:

```bash
pnpm --filter bukae_analyze test lib/services/mappers/generationMapper.test.ts
```

Expected: PASS.

---

### Task 3: Step4 store accepts final script scenes

**Files:**
- Modify: `apps/bukae_analyze/store/useShootingGuideDocumentStore.ts`
- Modify: `apps/bukae_analyze/features/shootingGuide/hooks/state/useShootingGuideGenerationBootstrap.ts`

- [ ] **Step 1: Add store field**

Add:

```ts
finalScriptScenesById: Record<string, ReferenceTemplateFinalScriptScene>;
setFinalScriptScenes: (scenes: ReferenceTemplateFinalScriptScene[]) => void;
clearFinalScriptScenes: () => void;
```

- [ ] **Step 2: Wire bootstrap**

When Step4 loads generation result, read the last saved reference template payload and call:

```ts
setFinalScriptScenes(referenceTemplatePayload.finalScriptScenes ?? []);
```

- [ ] **Step 3: Clear lifecycle**

Ensure home/logout/project clear flows call `clearFinalScriptScenes()` along with existing document clear calls.

- [ ] **Step 4: Typecheck**

Run:

```bash
pnpm --filter bukae_analyze typecheck
```

Expected: PASS or only unrelated pre-existing errors.

---

### Task 4: Step4 scene cards render final script

**Files:**
- Modify: `apps/bukae_analyze/features/shootingGuide/lib/mapShootingGuideToViewModel.ts`
- Modify: `apps/bukae_analyze/features/shootingGuide/types/viewModel.ts`
- Test: `apps/bukae_analyze/features/shootingGuide/lib/mapShootingGuideToViewModel.test.ts`

- [ ] **Step 1: Add failing view-model test**

Given an AI guide scene with narration `"AI가 복원한 원문"` and `finalScriptScenes` script `"사용자 최종 스크립트"`, assert the view model script is `"사용자 최종 스크립트"`.

- [ ] **Step 2: Run view-model test**

Run:

```bash
pnpm --filter bukae_analyze test features/shootingGuide/lib/mapShootingGuideToViewModel.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Update mapper signature**

Accept an optional final script map:

```ts
mapShootingGuideToViewModel(guide, { finalScriptScenesById })
```

For each scene:

```ts
script = finalScriptScenesById[scene.sceneId]?.script ?? existingFallback;
```

- [ ] **Step 4: Re-run view-model test**

Run:

```bash
pnpm --filter bukae_analyze test features/shootingGuide/lib/mapShootingGuideToViewModel.test.ts
```

Expected: PASS.

---

### Task 5: PDF and shotlist use the same final script

**Files:**
- Modify: `apps/bukae_analyze/features/shootingGuide/lib/shootingGuidePrintDocument.ts`
- Modify: `apps/bukae_analyze/features/shootingGuide/ui/ShootingGuideDocumentDownloadButton.tsx`
- Test: `apps/bukae_analyze/features/shootingGuide/lib/shootingGuidePrintDocument.test.ts`

- [ ] **Step 1: Add failing PDF test**

Build a print document with AI narration containing `"삭제된 문장"` and final script containing `"남길 문장"`.

Assert:

```ts
expect(markdown).toContain('남길 문장');
expect(markdown).not.toContain('삭제된 문장');
```

- [ ] **Step 2: Run print test**

Run:

```bash
pnpm --filter bukae_analyze test features/shootingGuide/lib/shootingGuidePrintDocument.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Thread final scripts into print document**

Pass final script map from the document download button into `buildShootingGuidePrintDocument`.
Use final script for:

- per-scene `AI 추천 스크립트`
- shotlist `나레이션` column

- [ ] **Step 4: Re-run print test**

Run:

```bash
pnpm --filter bukae_analyze test features/shootingGuide/lib/shootingGuidePrintDocument.test.ts
```

Expected: PASS.

---

### Task 6: AI slots are editable like custom slots

**Files:**
- Modify: `apps/bukae_analyze/features/planningSetup/ui/ReferenceTemplateWorkspace.tsx`
- Modify: `apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts`
- Test: `apps/bukae_analyze/lib/storage/referenceTemplateStorage.test.ts`

- [ ] **Step 1: Add storage regression test**

Create a draft with an AI slot value and select visible substituted text.

Assert a custom slot can be created from the visible text:

```ts
expect(draft.customSlots.at(-1)?.originalText).toBe('오늘도 AI로 주식하기');
```

- [ ] **Step 2: Run storage test**

Run:

```bash
pnpm --filter bukae_analyze test lib/storage/referenceTemplateStorage.test.ts
```

Expected: FAIL if selection still depends only on hidden placeholders.

- [ ] **Step 3: Normalize selected text against visible script**

When adding or deleting selected text, compare against the visible script body produced by the final script builder. Store the resulting body update in `displayFramework` so later payloads do not depend on hidden original text.

- [ ] **Step 4: Re-run storage test**

Run:

```bash
pnpm --filter bukae_analyze test lib/storage/referenceTemplateStorage.test.ts
```

Expected: PASS.

---

### Task 7: Full verification

**Files:**
- No new files.

- [ ] **Step 1: Run focused tests**

Run:

```bash
pnpm --filter bukae_analyze test lib/storage/referenceTemplateStorage.test.ts features/shootingGuide/lib/mapShootingGuideToViewModel.test.ts features/shootingGuide/lib/shootingGuidePrintDocument.test.ts
```

Expected: PASS.

- [ ] **Step 2: Run typecheck**

Run:

```bash
pnpm --filter bukae_analyze typecheck
```

Expected: PASS.

- [ ] **Step 3: Report**

Report changed files, passed commands, and any remaining server-side risk. Do not claim backend/AI worker changes unless they were actually changed and verified.

---

## Self-Review

- Spec coverage: final script authority, Step4 rendering, PDF/shotlist rendering, AI/custom slot edit behavior, fallback behavior are covered.
- Placeholder scan: no task uses TBD/TODO or unspecified validation.
- Type consistency: the plan consistently uses `ReferenceTemplateFinalScriptScene`, `finalScriptScenes`, and `finalScriptScenesById`.
