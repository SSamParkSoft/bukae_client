# Step2 Script Source Selection Migration Design

## Context

`apps/bukae_analyze` Step2 currently exposes two creation-mode cards:

- `reference_template`: active, labeled as reference-template based creation.
- `reference_mood`: disabled Coming soon, reserved for future emotional/tone-based reference use.

The migration changes the visible Step2 decision from creation mode to script source choice:

- Left card: `자막 활용하기`
- Right card: `나레이션 활용하기`

The user chooses which Step1 analysis text should seed the Step3 script editing experience. Step2 remains a read-only review and selection screen. Step3 owns editing. Step4 consumes the edited script payload as it does today.

## Goals

- Replace the visible Step2 `Coming soon` card with an active narration-source option.
- Keep the legacy `reference_mood` model/code path available for possible future work.
- Store an explicit source choice so Step3 can initialize editable scene scripts from the selected source.
- Show read-only scene previews in Step2:
  - subtitle source uses scene `displayScript` / API `scene_display_script` semantics.
  - narration source uses scene `spokenTranscript` / API `scene_spoken_transcript` semantics.
- Preserve existing feedback and Sentry behavior, including automatic feedback form values for current URL, project ID, user name, and email.

## Non-Goals

- Do not implement the future `reference_mood` / emotional-reference flow.
- Do not allow Step2 scene text editing.
- Do not change the Step4 generation contract except where Step3 already passes edited reference-template script payloads.
- Do not send user email or name to Sentry.

## Data Contract

Add a script source selection to the existing reference-template draft:

```ts
export type ReferenceTemplateScriptSourceChoice = 'subtitle' | 'narration'

export interface ReferenceTemplateDraft {
  selectedCreationMode: CreationMode | null
  scriptSourceChoice: ReferenceTemplateScriptSourceChoice | null
  // existing fields...
}
```

Selection mapping:

- `자막 활용하기` stores:
  - `selectedCreationMode: 'reference_template'`
  - `scriptSourceChoice: 'subtitle'`
- `나레이션 활용하기` stores:
  - `selectedCreationMode: 'reference_template'`
  - `scriptSourceChoice: 'narration'`
- `reference_mood` remains in the `CreationMode` type and related legacy code, but is not visible in the migrated Step2 UI.

The reference-template storage version should be bumped or parsing should be made backward-compatible so old drafts recover with `scriptSourceChoice: null`.

## Step2 UI

The visible Step2 selection should become a two-card script source selector:

- `자막 활용하기`
  - Explains that the generated script will start from on-screen subtitle/script text found in the reference.
  - Read-only detail list renders each scene's display script.
- `나레이션 활용하기`
  - Explains that the generated script will start from spoken narration found in the reference.
  - Read-only detail list renders each scene's spoken transcript.

Each card supports a `자세히 보기` disclosure area. The disclosure area should show:

- scene number
- time range when available
- scene role or visual summary when available
- selected text source for that scene
- empty state for scenes where the selected source is missing

The detail area must not use inputs or editable content. Editing starts in Step3.

The old `레퍼런스 감성으로 만들기` / `reference_mood` UI should be retained as legacy code only if useful, with an explicit TODO comment that it is intentionally hidden until the future emotional-reference flow returns.

## Scene Transcript Loading

Step2 should reuse existing scene transcript surfaces instead of introducing raw API handling:

- Read cached data through `getStoredSceneTranscripts(projectId)`.
- If no cache is available, fetch through `getSceneTranscripts(projectId)`.
- Store fetched results with `storeSceneTranscripts(projectId, result)`.
- Render from `SceneTranscriptsResult`.

Required UI states:

- loading: scene previews are being prepared
- unavailable: Step1 analysis has no scene transcript result
- failed: transcript fetch failed, with a retry path if local patterns support it
- empty source: selected scene has no subtitle/narration text

## Step3 Handoff

Step3 should initialize editable scene scripts from the stored script source choice:

- `scriptSourceChoice === 'subtitle'`
  - Prefer `scene.displayScript`.
- `scriptSourceChoice === 'narration'`
  - Prefer `scene.spokenTranscript`.
- If the selected source is missing for a scene, use the existing fallback order rather than blocking the whole flow.
- If `scriptSourceChoice` is missing, treat the Step2 selection as incomplete and prevent advancing from Step2.

After Step3 edits, the existing `referenceTemplatePayload.finalScriptScenes` path remains the source of truth for Step4 generation and shooting-guide output.

## Step Progression

The Step2 next button should be enabled for the reference-template flow only when:

- `selectedCreationMode === 'reference_template'`
- `scriptSourceChoice` is either `subtitle` or `narration`

If the user tries to continue without a choice, show a validation message equivalent to:

`자막 또는 나레이션 활용 방식을 선택해주세요.`

General planning-form validation remains skipped for the reference-template flow.

## Feedback And Sentry Safety

This UI migration must not disturb the feedback and auth context surfaces:

- Keep `AppShell`, `Header`, `FeedbackButton`, `FeedbackPrompt`, auth bootstrap, and route query behavior unchanged unless a direct regression requires a narrow fix.
- Preserve `useFeedbackUrl` behavior:
  - current page comes from `usePathname()` plus `useSearchParams()`
  - project ID comes from explicit `projectId` or `searchParams.get('projectId')`
  - user name/email come from passed user or auth store
- Keep Sentry `sendDefaultPii: false`.
- If new Sentry diagnostics are added for this flow, only include non-sensitive fields such as:
  - `flow`
  - `operation`
  - `script_source_choice`
  - status/error kind
- Do not send user email or user name to Sentry tags or context.

## Test Plan

Stable logic tests:

- `referenceTemplateStorage.test.ts`
  - stores and restores `scriptSourceChoice`
  - handles older drafts safely
  - preserves legacy `reference_mood` parsing
- `sceneTranscriptsMapper.test.ts`
  - keeps `displayScript` and `spokenTranscript` mapping intact
- Step2 selector component tests, if the local test setup supports it:
  - selecting subtitle stores `reference_template` plus `subtitle`
  - selecting narration stores `reference_template` plus `narration`
  - details show display script for subtitle and spoken transcript for narration
  - missing source text renders the empty state
- workflow access/submission tests:
  - next step is blocked until `scriptSourceChoice` exists
  - reference-template flow still skips general planning-answer validation
- feedback URL tests:
  - current pathname/search is included
  - project ID is included
  - user name and email are included in feedback form URL
  - Step2 route query changes do not drop automatic values

Human-relevant smoke verification:

- Open Step2 locally with a project that has Step1 transcript data.
- Select `자막 활용하기`, expand details, verify scene display scripts appear.
- Select `나레이션 활용하기`, expand details, verify scene spoken transcripts appear.
- Continue to Step3 and verify editable scripts are initialized from the selected source.
- Open feedback from the header and Step2 prompt, verify current URL, project ID, name, and email are prefilled.

## Implementation Boundaries

Primary frontend files likely involved:

- `apps/bukae_analyze/features/planningSetup/ui/CreationModeSelection.tsx`
- `apps/bukae_analyze/features/planningSetup/ui/PlanningSetupPageClient.tsx`
- `apps/bukae_analyze/hooks` or `features/planningSetup/hooks` for Step2 scene transcript loading if a local hook is clearer
- `apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts`
- `apps/bukae_analyze/features/analyzeWorkflow/hooks/useAnalyzeWorkflowStepAccess.ts`
- `apps/bukae_analyze/features/analyzeWorkflow/commands/usePlanningSetupStepSubmission.ts`
- Step3 reference-template script initialization path, most likely around existing reference-template generation payload construction
- Existing focused tests near the modified modules

The implementation should stay inside `apps/bukae_analyze` unless backend or AI-worker contracts are proven necessary. Based on the current mapper/domain surfaces, the first implementation pass should be frontend-only.

## Self-Review

- No placeholder requirements remain.
- The legacy `reference_mood` behavior is preserved but hidden from current UI.
- Step2 is read-only and Step3 owns editing.
- Feedback/Sentry safety is explicit and testable.
- The design is scoped to frontend migration and does not require backend schema changes unless implementation discovers missing transcript data.
