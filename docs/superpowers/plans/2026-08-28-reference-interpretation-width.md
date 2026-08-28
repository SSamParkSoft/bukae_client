# Reference Interpretation Width Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 레퍼런스 프레임워크 카드의 통합 해석 문단이 카드 전체 폭을 사용하게 한다.

**Architecture:** 기존 컴포넌트 구조와 데이터 흐름은 유지한다. 통합 해석 `<p>`의 Tailwind 최대 폭 클래스만 `max-w-2xl`에서 `max-w-none`으로 교체한다.

**Tech Stack:** React, TypeScript, Tailwind CSS, Vitest, Testing Library

## Global Constraints

- 통합 해석 문단만 변경한다.
- 다른 카드 영역과 모바일 줄바꿈 동작은 유지한다.

---

### Task 1: 통합 해석 문단 폭 확장

**Files:**
- Modify: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx`
- Test: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.test.ts`

**Interfaces:**
- Consumes: `stage.integratedInterpretation: string`
- Produces: 카드 전체 폭을 사용하는 통합 해석 문단

- [ ] **Step 1: 폭 클래스 회귀 테스트 추가**

```ts
const interpretation = screen.getByText(
  analysis.result!.frameworkStages[0]!.integratedInterpretation,
)
expect(interpretation.classList.contains('max-w-none')).toBe(true)
expect(interpretation.classList.contains('max-w-2xl')).toBe(false)
```

- [ ] **Step 2: 테스트가 실패하는지 확인**

Run: `pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/ui/ReferenceIndividualView.test.ts`
Expected: `max-w-none` 기대가 실패한다.

- [ ] **Step 3: 최대 폭 클래스 교체**

```tsx
<p className="mt-4 max-w-none whitespace-pre-wrap font-14-rg leading-relaxed text-white">
  {stage.integratedInterpretation}
</p>
```

- [ ] **Step 4: 집중 테스트와 빌드 확인**

Run: `pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/ui/ReferenceIndividualView.test.ts`
Expected: PASS

Run: `pnpm --filter bukae_analyze typecheck`
Expected: exit code 0

Run: `pnpm --filter bukae_analyze exec next build --webpack`
Expected: exit code 0

- [ ] **Step 5: 변경 커밋**

```bash
git add docs/superpowers apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.test.ts
git commit -m "[analyze] fix: 레퍼런스 해석 문단 폭 확장"
```
