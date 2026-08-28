# Reference Scene Details Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 프레임워크별로 연결된 장면 분석 정보를 접이식 영역에 표시한다.

**Architecture:** `stage.sceneIds`를 기준으로 기존 `result.scenes`를 조회한다. 새 상태나 API 계약 없이 네이티브 `<details>`로 접기 기능을 제공한다.

**Tech Stack:** React, TypeScript, Tailwind CSS, Lucide React, Vitest

## Global Constraints

- 프레임워크 카드 안에는 타임스탬프를 표시하지 않는다.
- 원본 API 계약과 뷰 타입은 변경하지 않는다.
- 비어 있는 자막·오디오 행은 표시하지 않는다.

---

### Task 1: 연결된 장면 렌더링

**Files:**
- Modify: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.tsx`
- Test: `apps/bukae_analyze/features/referenceIntelligence/ui/ReferenceIndividualView.test.ts`

**Interfaces:**
- Consumes: `result.scenes`, `stage.sceneIds`
- Produces: `장면 구성 N개` 접이식 목록

- [ ] **Step 1: 실패하는 렌더링 테스트 추가**

```ts
expect(screen.getByText('장면 구성 1개')).toBeTruthy()
expect(screen.getByText(/인물.*설명.*제품/)).toBeTruthy()
expect(screen.getByText(/고정.*클로즈업.*중앙/)).toBeTruthy()
expect(screen.getByText(/서사 역할.*도입/)).toBeTruthy()
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `pnpm --dir apps/bukae_analyze exec vitest run features/referenceIntelligence/ui/ReferenceIndividualView.test.ts --exclude '.worktrees/**'`
Expected: `장면 구성 1개`가 없어 FAIL

- [ ] **Step 3: 장면 연결과 접이식 UI 구현**

`result.scenes`를 ID 맵으로 만들고 `stage.sceneIds` 순서대로 장면을 연결한다. `ScanEye`, `Camera`, `Captions`, `Volume2`, `Clapperboard`를 사용해 각 필드를 표시한다.

```tsx
const scenesById = new Map(result.scenes.map((scene) => [scene.id, scene]))
const linkedScenes = stage.sceneIds.flatMap((sceneId) => {
  const scene = scenesById.get(sceneId)
  return scene ? [scene] : []
})
```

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
git commit -m "[analyze] feat: 프레임워크 장면 구성 표시"
```
