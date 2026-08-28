# Reference Prompt Interpretation Structure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 복사용 레퍼런스 기획 프롬프트의 내부 분석 구조와 창작 변형 지시를 승인 설계에 맞게 정리한다.

**Architecture:** Keep `ReferencePromptProjection` data shape and `createReferencePromptProjection()` unchanged. Update only `buildInteractiveReferencePrompt()` string composition so each framework stage is rendered internally as `프레임워크 내용 -> 연출 해석 -> 관찰 근거 -> 사용된 장면 해석 -> 관련 대사`, and add explicit interpretation steps for observation, intent/emotion inference, generalization, and new-topic transformation. Lock behavior in `prompt.test.ts` before editing prompt text.

**Tech Stack:** TypeScript, Vitest, Zod fixture parsing, Next.js 16 Analyze app, pnpm

## Global Constraints

- Repo scope: `/Users/phw/bukae_client`.
- App scope: `apps/bukae_analyze`.
- Product execution ownership is only:
  - `apps/bukae_analyze/features/referenceIntelligence/lib/prompt.ts`
  - `apps/bukae_analyze/features/referenceIntelligence/lib/prompt.test.ts`
- Do not change API contracts, response DTOs, domain/view types, UI, reports, or mappers.
- Do not add new dependencies.
- Preserve the existing 5-step conversation flow.
- Preserve the fixed 8 preparation items.
- Preserve "ask exactly one user question at a time."
- Preserve Final Review Gate and final output Markdown structure.
- Use existing `ReferencePromptProjection` fields only.
- Treat timestamps as internal location aids; expose them to users only when needed to distinguish a specific scene or segment.
- Do not restore removed legacy contract terms such as `exportPrompt` or `overallStyle`.
- Do not commit product code unless a separate execution request asks for it.

---

## Current Evidence

- `prompt.ts:63-109` already projects all needed data: summary, transcript, framework stages, integrated interpretation, video evidence, scenes, and timecodes.
- `prompt.ts:133-148` currently renders stage internals as stage name/timecode, role, content, `통합 해석`, `관련 대사`, `영상 근거`, `장면 근거`.
- `prompt.ts:177-179` already marks embedded analysis as internal source material and forbids full user-facing reproduction.
- `prompt.ts:181-198` controls when selected reference context may appear in planning turns.
- `prompt.ts:228-232` already defines low/medium/high application strength.
- `prompt.ts:234-267` preserves the 5-step welcome and 8-item checklist flow.
- `prompt.ts:321-339` preserves Final Review Gate and final-output gating.
- `prompt.ts:341-393` defines the final deliverable sections.
- `prompt.test.ts:8-22` currently checks broad V3 evidence injection and legacy-field absence, but does not lock the new internal structure or transformation reasoning sequence.

## Acceptance Criteria

- Prompt contains internal labels `프레임워크 내용`, `연출 해석`, `관찰 근거`, `사용된 장면 해석`, and `관련 대사`.
- For each rendered framework stage, internal order is `프레임워크 내용` before `연출 해석` before `관찰 근거` before `사용된 장면 해석` before `관련 대사`.
- Prompt no longer uses old internal labels `통합 해석:`, `영상 근거:`, or `장면 근거:`.
- Prompt explicitly instructs the external AI to interpret in this order: observation facts, production intent/emotion inference, reusable directing principle generalization, and transformation to the user's new topic.
- Prompt explicitly separates observation facts, analysis-provided interpretation, and the external AI's creative transformation.
- Prompt says timestamps are internal location information and should be user-facing only when needed to distinguish a specific scene or segment.
- Existing 5-step welcome, 8-item checklist, one-question-at-a-time rule, Final Review Gate, and final output sections remain present.
- Existing fixture values still appear: video summary content, `integratedInterpretation`, `videoEvidence.observation`, scene `visibleContent`, and transcript text.
- `exportPrompt` and `overallStyle` remain absent.
- Focused prompt Vitest passes.
- Full current-tree Vitest excluding `.worktrees` passes.
- Typecheck passes.
- Analyze Webpack build passes.

---

### Task 1: Lock New Prompt Contract With Tests

**Files:**
- Modify: `apps/bukae_analyze/features/referenceIntelligence/lib/prompt.test.ts`

**Interfaces:**
- Consumes: `basic-v3-public-completed.json`, `ReferenceAnalysisStatusResponseSchema.parse`, `toReferenceAnalysisView`, `createReferencePromptProjection`, `buildInteractiveReferencePrompt`
- Produces: failing assertions for the approved internal analysis structure and interpretation rules

- [ ] **Step 1: Add order helper inside the existing test**

Insert this helper after the `prompt` constant in the existing `it('preserves the existing planning conversation and injects V3 evidence', ...)` test.

```ts
const expectOrder = (earlier: string, later: string) => {
  expect(prompt.indexOf(earlier)).toBeGreaterThanOrEqual(0)
  expect(prompt.indexOf(later)).toBeGreaterThanOrEqual(0)
  expect(prompt.indexOf(earlier)).toBeLessThan(prompt.indexOf(later))
}
```

- [ ] **Step 2: Add assertions for internal framework structure**

Add these assertions to the same test.

```ts
expect(prompt).toContain('프레임워크 내용:')
expect(prompt).toContain('연출 해석:')
expect(prompt).toContain('관찰 근거:')
expect(prompt).toContain('사용된 장면 해석:')
expect(prompt).toContain('관련 대사:')
expectOrder('프레임워크 내용:', '연출 해석:')
expectOrder('연출 해석:', '관찰 근거:')
expectOrder('관찰 근거:', '사용된 장면 해석:')
expectOrder('사용된 장면 해석:', '관련 대사:')
expect(prompt).not.toContain('통합 해석:')
expect(prompt).not.toContain('영상 근거:')
expect(prompt).not.toContain('장면 근거:')
```

- [ ] **Step 3: Add assertions for interpretation and transformation rules**

Add these assertions to the same test. Keep them exact enough to prevent vague rewording, but not so long that harmless grammar changes break the test.

```ts
expect(prompt).toContain('관찰 근거와 사용된 장면 해석에서 화면상 사실을 먼저 확인')
expect(prompt).toContain('연출 해석을 중심으로 제작 의도와 의도된 감정을 추론')
expect(prompt).toContain('작품 고유 인물·소재·대사와 분리해 재사용 가능한 연출 원리로 일반화')
expect(prompt).toContain('사용자의 새 주제, 대상 시청자, 핵심 메시지와 촬영 조건에 맞게 변형')
expect(prompt).toContain('관찰 사실, 분석에 포함된 해석, 외부 AI의 창작적 변형을 혼동하지 않는다')
expect(prompt).toContain('타임스탬프는 내부 위치 정보')
expect(prompt).toContain('특정 장면이나 구간을 구별하는 데 필요한 경우에만 사용자에게 노출')
```

- [ ] **Step 4: Strengthen existing preservation assertions**

Keep the current assertions and add these values to prove existing data and conversation gates remain.

```ts
expect(prompt).toContain(result.transcriptSegments[0]!.text)
expect(prompt).toContain('진행은 총 5단계입니다.')
expect(prompt).toContain('Ask exactly one user question at a time.')
expect(prompt).toContain('## 8개 준비 체크리스트')
expect(prompt).toContain('Final Review Gate')
expect(prompt).toContain('# 최종 영상 기획안')
expect(prompt).toContain('## 6. 촬영 체크리스트')
expect(prompt).not.toContain('exportPrompt')
expect(prompt).not.toContain('overallStyle')
```

- [ ] **Step 5: Run focused test and confirm failure**

Run:

```bash
pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/lib/prompt.test.ts --exclude '.worktrees/**'
```

Expected before implementation: FAIL because current prompt still renders `통합 해석`, `영상 근거`, and `장면 근거`, and does not contain the approved interpretation sequence text.

---

### Task 2: Update Prompt Internal Analysis Structure

**Files:**
- Modify: `apps/bukae_analyze/features/referenceIntelligence/lib/prompt.ts:133-148`

**Interfaces:**
- Consumes: existing `projection.frameworkStages`, `stage.integratedInterpretation`, `stage.evidence`, `stage.scenes`, `stage.transcript`
- Produces: internal framework block ordered as `프레임워크 내용 -> 연출 해석 -> 관찰 근거 -> 사용된 장면 해석 -> 관련 대사`

- [ ] **Step 1: Replace only the `stages` string structure**

In `buildInteractiveReferencePrompt()`, update the `stages` array content to this shape. Keep `displayValue()`, `renderTranscriptSegment()`, and timecode formatting unchanged.

```ts
const stages = projection.frameworkStages.length > 0
  ? projection.frameworkStages.map((stage, index) => [
    `${index + 1}. ${displayValue(stage.name)} (${stage.timecode})`,
    `   프레임워크 내용: 역할 ${displayValue(stage.role)} / 내용 ${displayValue(stage.contentSummary)}`,
    `   연출 해석: ${displayValue(stage.integratedInterpretation)}`,
    stage.evidence.length > 0
      ? `   관찰 근거:\n${stage.evidence.map((evidence) => `   - ${evidence.timecode}: ${displayValue(evidence.observation)}`).join('\n')}`
      : '   관찰 근거: 기록 없음',
    stage.scenes.length > 0
      ? `   사용된 장면 해석:\n${stage.scenes.map((scene) => `   - ${scene.timecode}: ${displayValue(scene.subject)}가 ${displayValue(scene.action)}. 카메라 ${displayValue(scene.camera)}, 프레이밍 ${displayValue(scene.framing)}, 구도 ${displayValue(scene.composition)}, 화면 ${displayValue(scene.visibleContent)}, 서사 기능 ${displayValue(scene.narrativeFunction)}, 자막 신호 ${scene.captionSignals.join(', ') || '없음'}, 오디오 신호 ${scene.audioSignals.join(', ') || '없음'}`).join('\n')}`
      : '   사용된 장면 해석: 기록 없음',
    stage.transcript.length > 0
      ? `   관련 대사:\n${stage.transcript.map((segment) => `   ${renderTranscriptSegment(segment)}`).join('\n')}`
      : '   관련 대사: 기록 없음',
  ].join('\n')).join('\n\n')
  : '분석된 프레임워크 단계 없음'
```

- [ ] **Step 2: Do not change projection types**

Verify no edits are made to:

```ts
type ReferencePromptEvidence = {
  timecode: string
  observation: string
}

type ReferencePromptScene = {
  timecode: string
  subject: string
  action: string
  camera: string
  framing: string
  composition: string
  visibleContent: string
  narrativeFunction: string
  captionSignals: string[]
  audioSignals: string[]
}
```

- [ ] **Step 3: Run focused test and confirm remaining failures**

Run:

```bash
pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/lib/prompt.test.ts --exclude '.worktrees/**'
```

Expected after this task: structure assertions pass; interpretation-sequence assertions may still fail until Task 3.

---

### Task 3: Add Interpretation And User Exposure Rules

**Files:**
- Modify: `apps/bukae_analyze/features/referenceIntelligence/lib/prompt.ts:175-208`
- Modify: `apps/bukae_analyze/features/referenceIntelligence/lib/prompt.ts:287-303`

**Interfaces:**
- Consumes: existing prompt sections `Source-of-Truth Analysis`, `Reference Insight Presentation Rule`, `Creative Decision Priority`, and `Evidence Selection by Decision`
- Produces: explicit rules for observation -> intent/emotion inference -> generalization -> new-topic transformation, plus timestamp exposure policy

- [ ] **Step 1: Update source-of-truth wording**

In `Source-of-Truth Analysis`, replace wording that says every timestamp should be preserved for user-visible evidence with wording that keeps timestamps as internal location aids.

```ts
Treat the embedded BUKAE analysis as the source of truth for reference evidence. Preserve and use its Korean wording and values without translating, replacing, or compressing away meaningful evidence: the complete summary and flow, all three summary lines, every framework stage with internal timestamps, role, content, 연출 해석, linked transcript, 관찰 근거, and 사용된 장면 해석. Use timestamps as internal location information; expose them to the user only when needed to distinguish a specific scene or segment. Use the analysis as evidence for decisions, not as a script to copy.
```

- [ ] **Step 2: Add an interpretation sequence section**

Insert this new section after `Source-of-Truth Analysis` and before `Reference Insight Presentation Rule`.

```ts
## Interpretation Procedure

When applying a framework stage, reason in this order:

1. 관찰 근거와 사용된 장면 해석에서 화면상 사실을 먼저 확인한다.
2. 연출 해석을 중심으로 제작 의도와 의도된 감정, 관계 변화, 전달 의도를 추론한다.
3. 작품 고유 인물·소재·대사와 분리해 재사용 가능한 연출 원리로 일반화한다.
4. 사용자의 새 주제, 대상 시청자, 핵심 메시지와 촬영 조건에 맞게 변형한다.

관찰 사실, 분석에 포함된 해석, 외부 AI의 창작적 변형을 혼동하지 않는다. 분석에 없는 사실을 원본 영상의 관찰 근거처럼 단정하지 않는다.
```

- [ ] **Step 3: Update first-question and turn-by-turn reference rules**

Change the first planning question rule so example directions come from generalized directing/emotional principles, not raw structure labels.

```ts
On the first planning question only, render the exact Korean label `BUKAE 레퍼런스 인사이트`, introduce the reference video in one concise sentence beginning with `레퍼런스 영상은`, and offer two to four concrete new-video directions based on generalized directing, emotional, relationship, or payoff principles before asking for the user's topic. Each direction must transform the reference principle into a different new subject; never reuse its distinctive subject matter, names, wording, or dialogue.
```

Update the concise-context list to use approved labels and intent/emotion language.

```ts
- 적용 강도: explain how much to preserve the generalized directing principles, dialogue framework, scene order, tension, and payoff pattern.
- 핵심 메시지: use how the inferred production intent and emotional change strengthen the message.
- 영상 길이: state that the reference video is ${referenceDuration} long only when length comparison helps the decision.
- 출연자와 촬영 환경: use relevant subjects, actions, spaces, camera, and framing from 사용된 장면 해석.
- 톤과 분위기: use 연출 해석, 관찰 근거, caption/audio signals, narrative function, and relevant scene evidence.
```

- [ ] **Step 4: Update evidence selection wording**

In `Evidence Selection by Decision`, update decision bullets and table guidance.

```ts
- 적용 강도: use generalized directing principles, dialogue structure, and narrative beats, not a scene table.
- 핵심 메시지: use inferred production intent and emotional change from the content summary, flow, and 연출 해석, not a scene table.
- 영상 길이: use the total duration only when length comparison helps, not a scene table.
- 출연자와 촬영 환경: use subjects, actions, spaces, camera, and framing from 사용된 장면 해석 in a scene table.
- 톤과 분위기: use 연출 해석, 관찰 근거, caption/audio signals, narrative function, and selected video evidence in a scene table.

When a scene table is useful for the current decision, render one or two selected evidence segments only in this compact Markdown table. Include a timestamp only when it helps distinguish the specific scene or segment:
```

- [ ] **Step 5: Run focused test**

Run:

```bash
pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/lib/prompt.test.ts --exclude '.worktrees/**'
```

Expected after implementation: PASS.

---

### Task 4: Final Verification

**Files:**
- Verify: `apps/bukae_analyze/features/referenceIntelligence/lib/prompt.ts`
- Verify: `apps/bukae_analyze/features/referenceIntelligence/lib/prompt.test.ts`

- [ ] **Step 1: Run focused prompt test**

Run:

```bash
pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/lib/prompt.test.ts --exclude '.worktrees/**'
```

Expected: PASS.

- [ ] **Step 2: Run full current-tree Vitest excluding worktrees**

Run:

```bash
pnpm --filter bukae_analyze exec vitest run --exclude '.worktrees/**'
```

Expected: PASS.

- [ ] **Step 3: Run lint**

Run:

```bash
pnpm --filter bukae_analyze lint
```

Expected: exit code 0.

- [ ] **Step 4: Run typecheck**

Run:

```bash
pnpm --filter bukae_analyze typecheck
```

Expected: exit code 0.

- [ ] **Step 5: Run Analyze Webpack build**

Run:

```bash
pnpm --filter bukae_analyze exec next build --webpack
```

Expected: exit code 0.

- [ ] **Step 6: Confirm execution diff scope**

Run:

```bash
git -C /Users/phw/bukae_client diff -- apps/bukae_analyze/features/referenceIntelligence/lib/prompt.ts apps/bukae_analyze/features/referenceIntelligence/lib/prompt.test.ts
git -C /Users/phw/bukae_client status --short
```

Expected: product execution changes only `prompt.ts` and `prompt.test.ts`. Existing unrelated `.worktrees` or other user/agent changes may remain and must not be reverted.

## Risks And Mitigations

- Prompt wording tests can become too brittle. Mitigation: assert short approved phrases and order, not the full 260-line prompt.
- Reordering internal stage blocks can accidentally drop transcript or scene values. Mitigation: test keeps fixture summary, integrated interpretation, observation, visible content, and transcript text.
- Timestamp policy can be misunderstood as removing internal timecodes. Mitigation: plan keeps `formatTimecode()` and projection unchanged; only user-facing exposure guidance changes.
- UI/report/API changes would expand scope unnecessarily. Mitigation: execution ownership names only `prompt.ts` and `prompt.test.ts`; final diff scope check enforces it.
- Existing untracked `.worktrees` are outside this task. Mitigation: do not touch or clean them.

## Self-Review

- Spec coverage: Covered internal structure, interpretation sequence, conversation preservation, timestamp exposure policy, legacy-field absence, and verification gates.
- Placeholder scan: No TBD/TODO/fill-in placeholders; code snippets name exact files and assertions.
- Type consistency: Plan keeps existing exported functions and projection types unchanged.

## Stop Rule

Stop after focused test, full current-tree Vitest excluding `.worktrees`, lint, typecheck, and Analyze Webpack build pass. Do not modify files outside `prompt.ts` and `prompt.test.ts` during execution.
