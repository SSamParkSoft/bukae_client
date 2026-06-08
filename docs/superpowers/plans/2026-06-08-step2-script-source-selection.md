# Step2 Script Source Selection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Step2's visible Coming soon choice with subtitle/narration script source selection, then use that selection to seed Step3 script editing while preserving feedback/Sentry context.

**Architecture:** Keep the existing `reference_template` flow as the active backend-facing mode and add a frontend draft field for `scriptSourceChoice`. Step2 becomes a read-only scene transcript preview and source selector; the selection changes only which reference-analysis text source is handed to Step3. Step3's existing LLM slot checking and slot marking flow stays identical for subtitle and narration. Feedback and Sentry surfaces remain unchanged except for regression tests around feedback URL construction.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Zustand/localStorage storage helpers, TanStack Query where already used, Vitest, Testing Library where existing setup supports component tests.

---

## File Structure

- Modify `apps/bukae_analyze/lib/types/domain/referenceTemplate.ts`
  - Add `ReferenceTemplateScriptSourceChoice`.
- Modify `apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts`
  - Store and parse `scriptSourceChoice`.
  - Add setter helper used by Step2 selection.
  - Keep legacy `reference_mood` parsing.
- Modify `apps/bukae_analyze/lib/storage/referenceTemplateStorage.test.ts`
  - Protect storage migration and legacy compatibility.
- Create `apps/bukae_analyze/features/planningSetup/lib/scriptSourcePreview.ts`
  - Pure helpers for preview labels/text and source availability.
- Create `apps/bukae_analyze/features/planningSetup/lib/scriptSourcePreview.test.ts`
  - Test subtitle/narration preview mapping without React.
- Create `apps/bukae_analyze/features/planningSetup/hooks/state/usePlanningSetupSceneTranscripts.ts`
  - Step2 transcript loading from cache/API using existing services.
- Modify `apps/bukae_analyze/features/planningSetup/ui/CreationModeSelection.tsx`
  - Render two active script-source cards and read-only details.
  - Hide legacy mood card.
- Modify `apps/bukae_analyze/features/planningSetup/ui/PlanningSetupPageClient.tsx`
  - Pass project ID, transcript state, selected source, and selection handler to Step2 selector.
- Modify `apps/bukae_analyze/features/analyzeWorkflow/hooks/useAnalyzeWorkflowStepAccess.ts`
  - Require `scriptSourceChoice` before allowing Step2 advance in reference-template flow.
- Modify `apps/bukae_analyze/features/analyzeWorkflow/commands/usePlanningSetupStepSubmission.ts`
  - Validate missing script source with a user-facing error.
- Modify `apps/bukae_analyze/features/planningSetup/lib/intake/requestMapper.ts`
  - Include `scriptSourceChoice` in reference-template intake payload for observability without changing the backend-required category fields.
- Modify `apps/bukae_analyze/lib/utils/feedbackUrl.test.ts`
  - Add explicit regression coverage for current URL, project ID, name, and email together.
- Modify `apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts`
  - Use `scriptSourceChoice` only to choose the scene text source that enters Step3.
  - Keep the existing Step3 LLM slot checking and slot marking path shared for subtitle and narration.
  - Do not fork prompts, slot detection, slot marking, replacement directives, or Step4 payload shape by source choice.

---

### Task 1: Add Script Source Choice To Reference Template Draft

**Files:**
- Modify: `apps/bukae_analyze/lib/types/domain/referenceTemplate.ts`
- Modify: `apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts`
- Test: `apps/bukae_analyze/lib/storage/referenceTemplateStorage.test.ts`

- [ ] **Step 1: Write failing storage tests**

Add these tests to `apps/bukae_analyze/lib/storage/referenceTemplateStorage.test.ts` near the existing draft persistence tests:

```ts
it('stores and restores the selected script source choice', () => {
  const projectId = 'project-script-source'

  updateStoredReferenceTemplateDraft(projectId, {
    selectedCreationMode: 'reference_template',
    scriptSourceChoice: 'narration',
  })

  expect(getStoredReferenceTemplateDraft(projectId)?.scriptSourceChoice).toBe('narration')
})

it('returns null script source choice for older stored drafts', () => {
  const projectId = 'project-old-script-source'
  window.localStorage.setItem(
    `bukae_analyze:reference-template:${projectId}`,
    JSON.stringify({
      version: 1,
      projectId,
      selectedCreationMode: 'reference_template',
      preparationId: null,
      status: 'idle',
      result: null,
      originalDisplayFramework: [],
      aiSlots: [],
      customSlots: [],
      slotValues: {},
      editHistory: [],
      updatedAt: '2026-06-08T00:00:00.000Z',
    })
  )

  expect(getStoredReferenceTemplateDraft(projectId)?.scriptSourceChoice).toBeNull()
})

it('keeps legacy reference mood drafts parseable', () => {
  const projectId = 'project-reference-mood'

  updateStoredReferenceTemplateDraft(projectId, {
    selectedCreationMode: 'reference_mood',
    scriptSourceChoice: null,
  })

  const draft = getStoredReferenceTemplateDraft(projectId)
  expect(draft?.selectedCreationMode).toBe('reference_mood')
  expect(draft?.scriptSourceChoice).toBeNull()
})
```

- [ ] **Step 2: Run storage tests and verify failure**

Run:

```bash
pnpm --filter bukae_analyze vitest run lib/storage/referenceTemplateStorage.test.ts
```

Expected: FAIL because `scriptSourceChoice` and possibly `updateStoredReferenceTemplateDraft` support for it do not exist yet.

- [ ] **Step 3: Add the domain type**

In `apps/bukae_analyze/lib/types/domain/referenceTemplate.ts`, add:

```ts
export type ReferenceTemplateScriptSourceChoice = 'subtitle' | 'narration'
```

- [ ] **Step 4: Add the storage field and parser**

In `apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts`, import the new type:

```ts
  ReferenceTemplateScriptSourceChoice,
```

Add the field to `ReferenceTemplateDraft`:

```ts
  scriptSourceChoice: ReferenceTemplateScriptSourceChoice | null
```

Set the empty draft default:

```ts
  scriptSourceChoice: null,
```

Add a parser:

```ts
function isScriptSourceChoice(value: unknown): value is ReferenceTemplateScriptSourceChoice {
  return value === 'subtitle' || value === 'narration'
}
```

In the draft parsing function, set:

```ts
scriptSourceChoice: isScriptSourceChoice(value.scriptSourceChoice)
  ? value.scriptSourceChoice
  : null,
```

If this file has an exported update helper, let it accept the new field through the existing `Partial<ReferenceTemplateDraft>` path. If it does not, add:

```ts
export function setReferenceTemplateScriptSourceChoice(
  projectId: string,
  scriptSourceChoice: ReferenceTemplateScriptSourceChoice
): void {
  updateStoredReferenceTemplateDraft(projectId, {
    selectedCreationMode: 'reference_template',
    scriptSourceChoice,
  })
}
```

- [ ] **Step 5: Run storage tests and verify pass**

Run:

```bash
pnpm --filter bukae_analyze vitest run lib/storage/referenceTemplateStorage.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit Task 1**

```bash
git add apps/bukae_analyze/lib/types/domain/referenceTemplate.ts apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts apps/bukae_analyze/lib/storage/referenceTemplateStorage.test.ts
git commit -m "[bukae_analyze] feat: 스크립트 소스 선택 저장값 추가"
```

---

### Task 2: Build Step2 Preview Helpers And Transcript Loading

**Files:**
- Create: `apps/bukae_analyze/features/planningSetup/lib/scriptSourcePreview.ts`
- Test: `apps/bukae_analyze/features/planningSetup/lib/scriptSourcePreview.test.ts`
- Create: `apps/bukae_analyze/features/planningSetup/hooks/state/usePlanningSetupSceneTranscripts.ts`

- [ ] **Step 1: Write failing preview helper tests**

Create `apps/bukae_analyze/features/planningSetup/lib/scriptSourcePreview.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { getSceneScriptSourcePreviewText, getScriptSourceChoiceLabel } from './scriptSourcePreview'
import type { SceneTranscriptItem } from '@/lib/types/domain'

const scene: SceneTranscriptItem = {
  sceneNumber: 1,
  timeRange: '00:00-00:04',
  displayScript: '화면 자막입니다.',
  spokenTranscript: '말로 읽은 나레이션입니다.',
  displayScriptSource: 'subtitle',
}

describe('scriptSourcePreview', () => {
  it('returns display script for subtitle source', () => {
    expect(getSceneScriptSourcePreviewText(scene, 'subtitle')).toBe('화면 자막입니다.')
  })

  it('returns spoken transcript for narration source', () => {
    expect(getSceneScriptSourcePreviewText(scene, 'narration')).toBe('말로 읽은 나레이션입니다.')
  })

  it('trims empty source text to an empty string', () => {
    expect(getSceneScriptSourcePreviewText({ ...scene, spokenTranscript: '   ' }, 'narration')).toBe('')
  })

  it('labels source choices for Korean UI', () => {
    expect(getScriptSourceChoiceLabel('subtitle')).toBe('자막')
    expect(getScriptSourceChoiceLabel('narration')).toBe('나레이션')
  })
})
```

- [ ] **Step 2: Run preview helper test and verify failure**

Run:

```bash
pnpm --filter bukae_analyze vitest run features/planningSetup/lib/scriptSourcePreview.test.ts
```

Expected: FAIL because `scriptSourcePreview.ts` does not exist.

- [ ] **Step 3: Implement preview helper**

Create `apps/bukae_analyze/features/planningSetup/lib/scriptSourcePreview.ts`:

```ts
import type {
  ReferenceTemplateScriptSourceChoice,
  SceneTranscriptItem,
} from '@/lib/types/domain'

export function getScriptSourceChoiceLabel(
  choice: ReferenceTemplateScriptSourceChoice
): string {
  return choice === 'subtitle' ? '자막' : '나레이션'
}

export function getSceneScriptSourcePreviewText(
  scene: SceneTranscriptItem,
  choice: ReferenceTemplateScriptSourceChoice
): string {
  const value = choice === 'subtitle'
    ? scene.displayScript
    : scene.spokenTranscript

  return value?.trim() ?? ''
}
```

- [ ] **Step 4: Implement Step2 transcript loading hook**

Create `apps/bukae_analyze/features/planningSetup/hooks/state/usePlanningSetupSceneTranscripts.ts`:

```ts
'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getSceneTranscripts } from '@/lib/services/sceneTranscripts'
import type { SceneTranscriptsResult } from '@/lib/types/domain'
import {
  getStoredSceneTranscripts,
  storeSceneTranscripts,
} from '@/lib/storage/sceneTranscriptsStorage'

export interface PlanningSetupSceneTranscriptsState {
  sceneTranscripts: SceneTranscriptsResult | null
  isLoading: boolean
  isError: boolean
  refetch: () => void
}

export function usePlanningSetupSceneTranscripts(
  projectId: string
): PlanningSetupSceneTranscriptsState {
  const cached = useMemo(() => getStoredSceneTranscripts(projectId), [projectId])
  const query = useQuery({
    queryKey: ['planningSetupSceneTranscripts', projectId],
    queryFn: async () => {
      const result = await getSceneTranscripts(projectId)
      storeSceneTranscripts(projectId, result)
      return result
    },
    enabled: Boolean(projectId) && !cached,
    initialData: cached ?? undefined,
    staleTime: 1000 * 60 * 10,
  })

  return {
    sceneTranscripts: query.data ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => {
      void query.refetch()
    },
  }
}
```

- [ ] **Step 5: Run helper test and typecheck focused files**

Run:

```bash
pnpm --filter bukae_analyze vitest run features/planningSetup/lib/scriptSourcePreview.test.ts
pnpm --filter bukae_analyze typecheck
```

Expected: PASS. If `typecheck` reveals an import path or React Query type mismatch, fix only the new hook and rerun.

- [ ] **Step 6: Commit Task 2**

```bash
git add apps/bukae_analyze/features/planningSetup/lib/scriptSourcePreview.ts apps/bukae_analyze/features/planningSetup/lib/scriptSourcePreview.test.ts apps/bukae_analyze/features/planningSetup/hooks/state/usePlanningSetupSceneTranscripts.ts
git commit -m "[bukae_analyze] feat: 스크립트 소스 미리보기 데이터 준비"
```

---

### Task 3: Replace Step2 Visible UI With Subtitle/Narration Selection

**Files:**
- Modify: `apps/bukae_analyze/features/planningSetup/ui/CreationModeSelection.tsx`
- Modify: `apps/bukae_analyze/features/planningSetup/ui/PlanningSetupPageClient.tsx`

- [ ] **Step 1: Update `CreationModeSelection` props**

Change the component props to:

```ts
import { Captions, MicVocal } from 'lucide-react'
import type {
  ReferenceTemplateScriptSourceChoice,
  SceneTranscriptsResult,
} from '@/lib/types/domain'
import { getSceneScriptSourcePreviewText } from '../lib/scriptSourcePreview'

interface CreationModeSelectionProps {
  selectedSourceChoice: ReferenceTemplateScriptSourceChoice | null
  sceneTranscripts: SceneTranscriptsResult | null
  isSceneTranscriptsLoading: boolean
  isSceneTranscriptsError: boolean
  onRetrySceneTranscripts: () => void
  onSelectScriptSource: (choice: ReferenceTemplateScriptSourceChoice) => void
}
```

- [ ] **Step 2: Render the two visible cards**

Inside `CreationModeSelection`, replace the old `reference_template` / disabled `reference_mood` buttons with a local config:

```ts
const SCRIPT_SOURCE_OPTIONS = [
  {
    choice: 'subtitle' as const,
    title: '자막 활용하기',
    description: '레퍼런스 영상의 화면 자막과 표시 스크립트를 바탕으로 Step3 스크립트 초안을 만듭니다.',
    icon: Captions,
  },
  {
    choice: 'narration' as const,
    title: '나레이션 활용하기',
    description: '레퍼런스 영상에서 말로 전달된 나레이션을 바탕으로 Step3 스크립트 초안을 만듭니다.',
    icon: MicVocal,
  },
]
```

Keep this legacy note near the removed mood-card code path:

```ts
// TODO(reference_mood): 감성으로 만들기 플로우는 장기 보류 상태다.
// `CreationMode`의 `reference_mood` 값은 추후 재개 가능성을 위해 삭제하지 않는다.
```

Render each option as an active button. The click handler must call `onSelectScriptSource(option.choice)`.

- [ ] **Step 3: Add read-only details**

Add local state:

```ts
const [expandedChoice, setExpandedChoice] = useState<ReferenceTemplateScriptSourceChoice | null>(null)
```

For each card, render a `자세히 보기` button that toggles `expandedChoice`. When expanded, render:

```tsx
{isSceneTranscriptsLoading ? (
  <p className="font-14-rg text-white/55">씬별 내용을 불러오는 중입니다.</p>
) : isSceneTranscriptsError ? (
  <button type="button" onClick={onRetrySceneTranscripts} className="font-14-md text-highlight">
    씬별 내용 다시 불러오기
  </button>
) : !sceneTranscripts?.available || sceneTranscripts.scenes.length === 0 ? (
  <p className="font-14-rg text-white/55">Step1 분석에서 확인된 씬별 자막 정보가 없습니다.</p>
) : (
  <div className="mt-4 space-y-3">
    {sceneTranscripts.scenes.map((scene) => {
      const previewText = getSceneScriptSourcePreviewText(scene, option.choice)

      return (
        <article key={`${option.choice}-${scene.sceneNumber}`} className="rounded-lg border border-white/10 bg-black/20 p-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="font-14-md text-white">Scene {scene.sceneNumber}</p>
            {scene.timeRange ? <p className="font-12-rg text-white/45">{scene.timeRange}</p> : null}
          </div>
          {scene.sceneRole || scene.visualSummary ? (
            <p className="mb-3 font-13-rg leading-5 text-white/50">{scene.sceneRole ?? scene.visualSummary}</p>
          ) : null}
          <p className="font-15-rg leading-6 text-white/80">
            {previewText || `${option.title.replace(' 활용하기', '')} 내용이 확인되지 않았습니다.`}
          </p>
        </article>
      )
    })}
  </div>
)}
```

Use existing typography/color patterns and adjust classes only if they clash with local design tokens.

- [ ] **Step 4: Wire Step2 page client**

In `PlanningSetupPageClient.tsx`, import the new hook:

```ts
import { usePlanningSetupSceneTranscripts } from '../hooks/state/usePlanningSetupSceneTranscripts'
```

Read:

```ts
const sceneTranscriptState = usePlanningSetupSceneTranscripts(projectId)
const selectedSourceChoice = referenceTemplate.draft?.scriptSourceChoice ?? null
```

Update `CreationModeSelection` usage:

```tsx
<CreationModeSelection
  selectedSourceChoice={selectedSourceChoice}
  sceneTranscripts={sceneTranscriptState.sceneTranscripts}
  isSceneTranscriptsLoading={sceneTranscriptState.isLoading}
  isSceneTranscriptsError={sceneTranscriptState.isError}
  onRetrySceneTranscripts={sceneTranscriptState.refetch}
  onSelectScriptSource={(choice) => {
    referenceTemplate.selectScriptSourceChoice(choice)
  }}
/>
```

If `useReferenceTemplatePreparation` does not expose `selectScriptSourceChoice`, add it in Task 3 by delegating to the storage helper from Task 1.

- [ ] **Step 5: Run focused checks**

Run:

```bash
pnpm --filter bukae_analyze typecheck
pnpm --filter bukae_analyze lint
```

Expected: PASS. If lint flags ordering or hook dependencies, fix only the modified files.

- [ ] **Step 6: Commit Task 3**

```bash
git add apps/bukae_analyze/features/planningSetup/ui/CreationModeSelection.tsx apps/bukae_analyze/features/planningSetup/ui/PlanningSetupPageClient.tsx apps/bukae_analyze/features/planningSetup/hooks/state/useReferenceTemplatePreparation.ts apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts
git commit -m "[bukae_analyze] feat: 자막 나레이션 선택 화면 적용"
```

---

### Task 4: Require Source Choice And Seed Step3 Scripts

**Files:**
- Modify: `apps/bukae_analyze/features/analyzeWorkflow/hooks/useAnalyzeWorkflowStepAccess.ts`
- Modify: `apps/bukae_analyze/features/analyzeWorkflow/commands/usePlanningSetupStepSubmission.ts`
- Modify: `apps/bukae_analyze/features/planningSetup/lib/intake/requestMapper.ts`
- Modify: `apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts`
- Test: existing focused tests near changed helpers

- [ ] **Step 1: Update workflow access logic**

In `useAnalyzeWorkflowStepAccess.ts`, replace the current `selectedCreationMode` external-store read with a draft read:

```ts
const referenceTemplateDraft = useSyncExternalStore(
  subscribeReferenceTemplateDraftChanges,
  () => projectId ? getStoredReferenceTemplateDraft(projectId) : null,
  () => null
)
```

Inside `useMemo`, add:

```ts
const hasReferenceTemplateSourceChoice =
  referenceTemplateDraft?.selectedCreationMode === 'reference_template' &&
  Boolean(referenceTemplateDraft.scriptSourceChoice)
```

Then change planning completion to:

```ts
const isPlanningSetupComplete = hasProject && (
  currentStepIndex > 1 ||
  (hasHydrated && hasReferenceTemplateSourceChoice) ||
  (hasHydrated && isPlanningSetupStep && validatePlanningSetupAnswers(planningAnswers) === null)
)
```

Update dependencies by replacing `selectedCreationMode` with `referenceTemplateDraft`.

- [ ] **Step 2: Add submission validation**

In `usePlanningSetupStepSubmission.ts`, read the draft once:

```ts
const referenceTemplateDraft = getStoredReferenceTemplateDraft(projectId)
const isReferenceTemplateFlow =
  referenceTemplateDraft?.selectedCreationMode === 'reference_template'
```

Before existing `validationError`, add:

```ts
if (isReferenceTemplateFlow && !referenceTemplateDraft?.scriptSourceChoice) {
  setSubmitError('자막 또는 나레이션 활용 방식을 선택해주세요.')
  return
}
```

- [ ] **Step 3: Include source choice in intake payload**

Change `mapReferenceTemplateSelectionToIntakeRequest` to accept the source:

```ts
import type { ReferenceTemplateScriptSourceChoice } from '@/lib/types/domain'

export function mapReferenceTemplateSelectionToIntakeRequest(
  scriptSourceChoice: ReferenceTemplateScriptSourceChoice
) {
  return {
    category: 'product-promo' as const,
    payload: {
      categoryCustom: '',
      faceExposurePlan: 'custom',
      faceExposureCustom: '레퍼런스 템플릿 기반 구성',
      targetDurationSec: 30,
      shootPlanned: false,
      shootEnvironment: '',
      coreMaterial: '레퍼런스 템플릿을 기반으로 콘텐츠를 구성합니다.',
      referenceUsageMode: 'structure_transfer' as const,
      referenceFocusPoint: scriptSourceChoice === 'subtitle'
        ? '레퍼런스의 자막 흐름과 씬 구성을 템플릿으로 활용'
        : '레퍼런스의 나레이션 흐름과 씬 구성을 템플릿으로 활용',
      selectedCreationMode: 'reference_template' as const,
      scriptSourceChoice,
    },
  }
}
```

Update the submission caller:

```ts
isReferenceTemplateFlow
  ? mapReferenceTemplateSelectionToIntakeRequest(referenceTemplateDraft.scriptSourceChoice)
  : mapPlanningSetupAnswersToIntakeRequest(planningAnswers)
```

The earlier guard ensures `referenceTemplateDraft.scriptSourceChoice` is non-null.

- [ ] **Step 4: Update Step3 source text initialization only**

Run:

```bash
rg -n "finalScriptScenes|displayScript|spokenTranscript|buildReferenceTemplateGenerationPayload|selectSceneScript" apps/bukae_analyze/lib apps/bukae_analyze/features
```

Expected current owner:

- `apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts`
- `buildReferenceTemplateGenerationPayload`
- `buildReferenceTemplateFinalScriptScenes`

Keep this invariant:

```ts
// Source choice decides the initial scene script text only.
// The Step3 LLM slot checking and slot marking flow remains shared.
```

Do not add subtitle/narration branches to LLM prompts, slot detection, slot marking, replacement directives, or Step4 payload shape.

Implement the source preference with this helper shape in the file that owns final script scene construction:

```ts
function resolveReferenceTemplateSceneScript(
  scene: {
    displayScript?: string
    script?: string
    spokenTranscript?: string
  },
  scriptSourceChoice: ReferenceTemplateScriptSourceChoice | null
): string {
  const displayScript = scene.displayScript?.trim() ?? ''
  const spokenTranscript = scene.spokenTranscript?.trim() ?? ''
  const script = scene.script?.trim() ?? ''

  if (scriptSourceChoice === 'subtitle') {
    return displayScript || script || spokenTranscript
  }

  if (scriptSourceChoice === 'narration') {
    return spokenTranscript || displayScript || script
  }

  return script || displayScript || spokenTranscript
}
```

Use the returned value for Step3 editable script initialization. Do not change user-edited `slotValues`, LLM slot checking, LLM slot marking, replacement directives, or existing final payload shape. 자막으로 넘어가든 나레이션으로 넘어가든 Step3에서 LLM이 slot을 체크해서 마킹해주는 동작은 동일해야 한다.

- [ ] **Step 5: Add focused tests for Task 4 logic**

If the helper lives in `referenceTemplateStorage.ts`, add tests to `referenceTemplateStorage.test.ts` that create a draft with scene scripts and assert:

```ts
expect(subtitlePayload.finalScriptScenes[0].script).toBe('화면 자막')
expect(narrationPayload.finalScriptScenes[0].script).toBe('말한 나레이션')
```

If the helper lives in `referenceTemplateMapper.ts`, add equivalent tests to `referenceTemplateMapper.test.ts` using backend-like scene DTO fields:

```ts
display_script: '화면 자막'
spoken_transcript: '말한 나레이션'
```

- [ ] **Step 6: Run focused workflow/mapper/storage tests**

Run:

```bash
pnpm --filter bukae_analyze vitest run lib/storage/referenceTemplateStorage.test.ts lib/services/mappers/referenceTemplateMapper.test.ts features/analyzeWorkflow/lib features/planningSetup/lib/intake
pnpm --filter bukae_analyze typecheck
```

Expected: PASS.

- [ ] **Step 7: Commit Task 4**

```bash
git add apps/bukae_analyze/features/analyzeWorkflow/hooks/useAnalyzeWorkflowStepAccess.ts apps/bukae_analyze/features/analyzeWorkflow/commands/usePlanningSetupStepSubmission.ts apps/bukae_analyze/features/planningSetup/lib/intake/requestMapper.ts apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts apps/bukae_analyze/lib/services/mappers/referenceTemplateMapper.ts apps/bukae_analyze/lib/storage/referenceTemplateStorage.test.ts apps/bukae_analyze/lib/services/mappers/referenceTemplateMapper.test.ts
git commit -m "[bukae_analyze] feat: 선택한 소스로 스크립트 편집 초안 연결"
```

Only add files that actually changed.

---

### Task 5: Protect Feedback Context And Final Verification

**Files:**
- Modify: `apps/bukae_analyze/lib/utils/feedbackUrl.test.ts`
- Verify: no unnecessary changes to feedback/Sentry UI files

- [ ] **Step 1: Add feedback regression test**

Add this case to `apps/bukae_analyze/lib/utils/feedbackUrl.test.ts`:

```ts
it('keeps current page, project, user name, and email together for Step2 feedback', () => {
  const url = buildFeedbackUrl(
    {
      formUrl: 'https://docs.google.com/forms/d/e/form-id/viewform?usp=pp_url',
      currentPageEntryId: '111',
      projectIdEntryId: '222',
      userNameEntryId: '333',
      userEmailEntryId: '444',
    },
    {
      pathname: '/planning-setup',
      search: 'projectId=project-42&source=subtitle',
      projectId: 'project-42',
      userName: 'Bukae Tester',
      userEmail: 'tester@example.com',
    }
  )

  expect(url).not.toBeNull()
  const parsed = new URL(url as string)

  expect(parsed.searchParams.get('currentPage')).toBe('/planning-setup?projectId=project-42&source=subtitle')
  expect(parsed.searchParams.get('projectId')).toBe('project-42')
  expect(parsed.searchParams.get('userName')).toBe('Bukae Tester')
  expect(parsed.searchParams.get('userEmail')).toBe('tester@example.com')
  expect(parsed.searchParams.get('entry.111')).toBe('/planning-setup?projectId=project-42&source=subtitle')
  expect(parsed.searchParams.get('entry.222')).toBe('project-42')
  expect(parsed.searchParams.get('entry.333')).toBe('Bukae Tester')
  expect(parsed.searchParams.get('entry.444')).toBe('tester@example.com')
})
```

- [ ] **Step 2: Run feedback tests**

Run:

```bash
pnpm --filter bukae_analyze vitest run lib/utils/feedbackUrl.test.ts
```

Expected: PASS.

- [ ] **Step 3: Confirm Sentry and feedback files were not accidentally changed**

Run:

```bash
git diff -- apps/bukae_analyze/instrumentation-client.ts apps/bukae_analyze/lib/monitoring/sentry.ts apps/bukae_analyze/components/feedback apps/bukae_analyze/app/'(shell)'/_components/FeedbackButton.tsx
```

Expected: no diff unless a narrow feedback regression fix was intentionally made.

- [ ] **Step 4: Run full relevant automated checks**

Run:

```bash
pnpm --filter bukae_analyze vitest run lib/storage/referenceTemplateStorage.test.ts features/planningSetup/lib/scriptSourcePreview.test.ts lib/utils/feedbackUrl.test.ts lib/services/mappers/referenceTemplateMapper.test.ts features/planningSetup/lib/intake
pnpm --filter bukae_analyze typecheck
pnpm --filter bukae_analyze lint
pnpm --filter bukae_analyze build
```

Expected: PASS. Build uses the app's Webpack path because `apps/bukae_analyze/package.json` defines `next build` and the app's dev/build guidance uses Webpack for local dev; do not switch to Turbopack.

- [ ] **Step 5: Run human-relevant smoke path**

Start the app:

```bash
pnpm --filter bukae_analyze dev
```

Open `http://localhost:3002/planning-setup?projectId=<known-project-id>` with a project that has Step1 transcript data.

Verify:

- Step2 shows `자막 활용하기` and `나레이션 활용하기`.
- `레퍼런스 감성으로 만들기` is not visible.
- `자세히 보기` under subtitle shows scene display scripts.
- `자세히 보기` under narration shows scene spoken transcripts.
- Next step remains blocked until one source is selected.
- Step3 editable script starts from the selected source.
- Header feedback link includes current URL, project ID, user name, and user email.

- [ ] **Step 6: Commit Task 5**

```bash
git add apps/bukae_analyze/lib/utils/feedbackUrl.test.ts
git commit -m "[bukae_analyze] feat: 피드백 자동 입력 회귀 검증 추가"
```

If Task 5 only adds a test that was committed in an earlier task, skip this commit and note it in the final handoff.

---

## Final Handoff Checklist

- [ ] Report branch: `develop`.
- [ ] Report all commit hashes created after plan execution.
- [ ] Report changed files.
- [ ] Separate passed verification from attempted-but-blocked verification.
- [ ] Include the required short retrospective:
  - what went well
  - what took longer than expected
  - what should not repeat
  - what should become a standing rule

## Self-Review

- Spec coverage: storage, Step2 UI, scene preview loading, Step3 handoff, workflow validation, feedback/Sentry safety, tests, and smoke verification are covered.
- Placeholder scan: no unspecified implementation placeholders remain; Task 4 includes an explicit discovery step because the exact Step3 owner must be confirmed from current code before editing.
- Type consistency: `ReferenceTemplateScriptSourceChoice` and `scriptSourceChoice` are used consistently across storage, UI, workflow access, intake payload, and Step3 handoff.
