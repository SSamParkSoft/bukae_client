# Reference Evidence Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 연출 해석 근거 카드에 일관된 Lucide 아이콘과 번호 계층을 추가한다.

**Architecture:** 기존 `videoEvidence.map` 데이터 흐름은 유지한다. `ScanEye` 장식 아이콘과 인덱스 기반 라벨만 각 `<li>`에 추가한다.

**Tech Stack:** React, TypeScript, Tailwind CSS, Lucide React, Vitest

## Global Constraints

- 이모지 문자를 사용하지 않고 Lucide 아이콘만 사용한다.
- 카드가 클릭 가능해 보이는 상호작용 효과는 추가하지 않는다.

---

### Task 1: 근거 카드 시각 계층 추가

**Files:**
- Modify: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx`
- Test: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.test.ts`

**Interfaces:**
- Consumes: `stage.videoEvidence`와 배열 `index`
- Produces: `ScanEye` 아이콘, `근거 01` 라벨, 기존 근거 문장

- [ ] **Step 1: 렌더링 회귀 테스트 추가**

```ts
const evidenceLabel = screen.getByText('근거 01')
expect(evidenceLabel.closest('li')?.querySelector('svg')).toBeTruthy()
```

- [ ] **Step 2: 실패 확인**

Run: `pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/ui/ReferenceIndividualView.test.ts --exclude '.worktrees/**'`
Expected: 새 라벨이 없어 FAIL

- [ ] **Step 3: 최소 UI 구현**

`ScanEye`를 import하고 각 카드에 `근거 ${String(index + 1).padStart(2, '0')}` 라벨, 아이콘 박스, `border-highlight/20`과 `from-highlight/[0.07]` 강조 스타일을 추가한다.

- [ ] **Step 4: 최종 검증**

Run: `pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/ui/ReferenceIndividualView.test.ts --exclude '.worktrees/**'`
Expected: PASS

Run: `pnpm --filter bukae_analyze typecheck`
Expected: exit code 0

Run: `pnpm --filter bukae_analyze exec next build --webpack`
Expected: exit code 0

- [ ] **Step 5: 커밋**

```bash
git add docs/superpowers apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.test.ts
git commit -m "[analyze] fix: 연출 근거 카드 시각 계층 개선"
```
