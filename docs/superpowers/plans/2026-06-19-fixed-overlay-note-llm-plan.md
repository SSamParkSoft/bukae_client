# Fixed Overlay Note LLM Contract Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Step3 fixed-overlay Note content come from the reference-template preparation result instead of frontend hardcoded copy.

**Architecture:** The AI worker adds a `fixedOverlayNote` object to the reference-template preparation result when fixed overlay text exists. Backend should pass the result through unchanged; frontend maps, stores, and renders `fixedOverlayNote`, falling back only when old results do not contain it.

**Tech Stack:** Python AI worker, Spring backend JSON passthrough, Next.js/TypeScript frontend, Vitest.

---

### Task 1: AI Worker Contract

**Files:**
- Modify: `/Users/phw/bukae-ai/src/platform/reference_template/runtime.py`
- Modify/Test: relevant reference-template runtime tests if present.

- [ ] Add a `fixedOverlayNote` object to the preparation result:

```json
{
  "cardRole": "영상 전체 또는 여러 씬에 반복 노출되는 제목형 문구를 한 번에 수정하는 카드입니다.",
  "editingGuidance": "씬별 대사와 달리 상황 설명, 시리즈 제목, 고정 훅처럼 영상 전반에 유지될 문장으로 바꿔주세요.",
  "sourceSpecificElements": ["원본 고정자막 문구"]
}
```

- [ ] Prefer LLM output if the existing preparation prompt can return the field. If the runtime already constructs scene drafts deterministically, add a deterministic helper using the same prompt-aligned copy and source overlay texts.
- [ ] Run the narrow AI test or compile command available in the repo.
- [ ] Commit as `[bukae-ai] feat: 고정자막 노트 계약 추가`.

### Task 2: Frontend Contract And Rendering

**Files:**
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/types/domain/referenceTemplate.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/referenceTemplateMapper.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/storage/referenceTemplateStorage.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/planningSetup/ui/ReferenceTemplateWorkspace.tsx`
- Tests: mapper/storage tests.

- [ ] Add `ReferenceTemplateFixedOverlayNote` with `cardRole`, `editingGuidance`, and `sourceSpecificElements`.
- [ ] Map camelCase and snake_case note fields from preparation responses.
- [ ] Store and restore the field in localStorage drafts.
- [ ] Render the note from `draft.result.fixedOverlayNote`; use fallback text only for old stored results.
- [ ] Run `pnpm --dir /Users/phw/bukae_client --filter bukae_analyze typecheck`.
- [ ] Run `pnpm --dir /Users/phw/bukae_client --filter bukae_analyze test -- referenceTemplateMapper referenceTemplateStorage`.
- [ ] Commit as `[bukae_analyze] feat: 고정자막 노트 AI 계약 반영`.

### Task 3: Backend Passthrough Check

**Files:**
- Inspect: `/Users/phw/bukae-backend`

- [ ] Confirm reference-template preparation result is persisted and returned as JSON passthrough.
- [ ] If typed DTO drops unknown fields, add `fixedOverlayNote` to DTO and tests.
- [ ] Run the narrow Gradle compile/test command if backend code changes.
- [ ] Commit only if backend changes are required.

### Task 4: Final Verification

- [ ] Confirm involved worktrees are clean except expected commits.
- [ ] Report commits, checks, and whether backend needed changes.
