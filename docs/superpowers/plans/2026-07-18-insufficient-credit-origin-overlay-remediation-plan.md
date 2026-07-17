# 크레딧 부족 현재 화면 오버레이 개선 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use the Bukae Frontend Lead task workflow to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 분석과 촬영가이드의 크레딧 부족을 라우팅 전에 잡아 현재 서비스 화면 위 공용 모달로 표시한다.

**Architecture:** 출발 화면에서 사전 확인 또는 생성 시작을 끝내고 성공한 경우에만 목적지로 이동한다. `InsufficientCreditErrorGate`는 크레딧 판별과 overlay UI를 단독 소유하며 목적지 처리는 직접 접근·경쟁 상황의 안전망으로 남긴다.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Zustand, TanStack Query, Tailwind CSS, Vitest, Playwright

## Global Constraints

- 저장소는 `/Users/phw/bukae_client`, 앱 범위는 `apps/bukae_analyze`다.
- 호출부에서 `error.kind === 'insufficient_credit'`를 중복 비교하지 않는다.
- Backend API와 크레딧 계산은 변경하지 않는다.
- X, backdrop, `Escape`는 현재 화면 유지, `처음으로`는 `/`, 구매 CTA는 `/pricing`이다.
- 목적지 안전망인 `AnalysisHandoffStart`와 `ShootingGuidePageClient` 오류 처리는 제거하지 않는다.
- mock E2E는 `3302`와 `4410`만 사용하며 `3002`를 bind, reuse, kill하지 않는다.
- 프로덕션 빌드는 `pnpm --filter bukae_analyze exec next build --webpack`을 사용한다.
- 사용자 변경 `.gitignore`, `docs/superpowers/plans/2026-07-15-billing-subscription-lifecycle-plan.md`를 수정하거나 커밋하지 않는다.

---

### Task 1: 공용 게이트를 현재 화면 overlay로 변경

**Files:**
- Modify: `apps/bukae_analyze/components/errors/InsufficientCreditErrorGate.tsx`
- Modify: `apps/bukae_analyze/components/errors/InsufficientCreditErrorGate.test.ts`

**Interfaces:**
- Consumes: `ResolvedAppError | null`, 현재 화면 `children`, 선택적 일반 오류 `fallback`, `onDismiss`
- Produces: 크레딧 부족이면 `children + fixed dialog`, 일반 오류면 `fallback`, 오류 없으면 `children`

**Implementation shape:**

```tsx
interface InsufficientCreditErrorGateProps {
  error: ResolvedAppError | null
  children: ReactNode
  fallback?: ReactNode
  onDismiss: () => void
}

if (error && error.kind !== 'insufficient_credit') {
  return fallback ?? children
}

return (
  <>
    {children}
    {error?.kind === 'insufficient_credit' ? (
      <InsufficientCreditDialog onDismiss={onDismiss} />
    ) : null}
  </>
)
```

- [ ] **Step 1:** 테스트에 현재 화면과 dialog 동시 렌더, dismiss callback, 홈 CTA, 구매 CTA, 일반 오류 fallback 계약을 추가한다.
- [ ] **Step 2:** `pnpm --filter bukae_analyze exec vitest run components/errors/InsufficientCreditErrorGate.test.ts`가 기존 교체 동작 때문에 실패하는지 확인한다.
- [ ] **Step 3:** 게이트가 `children`을 유지한 채 dialog를 추가하고 X/backdrop/Escape에는 `onDismiss`, `처음으로`에는 `/` 이동을 사용하도록 최소 수정한다.
- [ ] **Step 4:** 같은 테스트와 touched ESLint를 통과시킨다.
- [ ] **Step 5:** Task 1 파일만 커밋한다.

### Task 2: 홈 분석 제출 전에 크레딧 확인

**Files:**
- Modify: `apps/bukae_analyze/app/_hooks/useBenchmarkUrlSubmission.ts`
- Modify: `apps/bukae_analyze/app/_components/AnalyzeHomeBenchmarkSubmission.tsx`
- Create or Modify: `apps/bukae_analyze/app/_hooks/useBenchmarkUrlSubmission.test.ts`
- Modify: `apps/bukae_analyze/e2e/specs/input.spec.ts`

**Interfaces:**
- Consumes: `getAnalysisCreditPreflight()`, `resolveAppError()`, 공용 게이트
- Produces: `submissionError: ResolvedAppError | null`, `dismissSubmissionError(): void`; 충분할 때만 handoff 및 `/analysis` 이동

**Implementation shape:**

```ts
const [submissionError, setSubmissionError] = useState<ResolvedAppError | null>(null)

const creditPreflight = await getAnalysisCreditPreflight()
if (!creditPreflight.canStart) {
  setSubmissionError(createAppError('insufficient_credit', 'benchmark_url_submit'))
  setIsSubmitting(false)
  return
}

const handoffId = createAnalysisHandoff(benchmarkUrl.trim())
router.push(`/analysis?handoff=${encodeURIComponent(handoffId)}`)
```

```tsx
<InsufficientCreditErrorGate
  error={submissionError}
  onDismiss={dismissSubmissionError}
>
  <BenchmarkUrlSubmissionForm {...formProps} />
</InsufficientCreditErrorGate>
```

- [ ] **Step 1:** 부족 시 handoff와 router가 호출되지 않고, 충분 시 기존 순서가 유지되는 hook 테스트를 작성한다.
- [ ] **Step 2:** hook 테스트 실패를 확인한다.
- [ ] **Step 3:** preflight를 `createAnalysisHandoff` 앞에 배치하고 정규화 오류와 dismiss를 반환한다.
- [ ] **Step 4:** 홈 제출 컴포넌트를 공용 게이트로 감싸 현재 홈 위 dialog를 렌더한다.
- [ ] **Step 5:** E2E에서 홈 고유 문구와 dialog가 동시에 보이며 URL이 `/`에 남는지 검증한다.
- [ ] **Step 6:** 관련 Vitest와 `e2e:input`을 `3302`/`4410`으로 통과시킨다.
- [ ] **Step 7:** Task 2 파일만 커밋한다.

### Task 3: 촬영가이드 생성 성공 뒤에만 라우팅

**Files:**
- Modify: `apps/bukae_analyze/features/aiPlanning/lib/generationStartCommand.ts`
- Modify: `apps/bukae_analyze/features/analyzeWorkflow/commands/useAiPlanningStepAdvance.ts`
- Modify: `apps/bukae_analyze/features/analyzeWorkflow/AnalyzeWorkflowNextStepSidebar.tsx`
- Modify: `apps/bukae_analyze/features/aiPlanning/hooks/state/followUpChatbot/useFinalizePlanningWhenReady.ts`
- Modify: `apps/bukae_analyze/features/aiPlanning/hooks/state/useFollowUpChatbot.ts`
- Modify: `apps/bukae_analyze/features/aiPlanning/types/chatbotViewModel.ts`
- Modify: `apps/bukae_analyze/features/aiPlanning/ui/AiPlanningFlow.tsx`
- Modify or Create: focused tests beside the changed command, hook, and flow files
- Modify: `apps/bukae_analyze/e2e/specs/shooting-guide.spec.ts`

**Interfaces:**
- Consumes: store `briefVersionId`, reusable generation start command, `resolveAppError`, 공용 게이트
- Produces: 생성 성공 시 `generationRequestId` 포함 라우팅; `402` 시 현재 PT1/챗봇 화면 위 overlay

**Implementation shape:**

```ts
export async function ensureGenerationStarted(params: {
  projectId: string
  briefVersionId: string
  traceId: string
  onGenerationStarted?: () => void
}): Promise<string>
```

```ts
const briefVersionId = useAiPlanningStore((state) => state.briefVersionId)
const nextGenerationRequestId = await ensureGenerationStarted({
  projectId,
  briefVersionId,
  traceId,
  onGenerationStarted: () => void invalidateCreditSummary(queryClient),
})
router.push(buildShootingGuideGenerationPath(
  nextPath,
  projectId,
  nextGenerationRequestId
))
```

```tsx
<InsufficientCreditErrorGate
  error={advanceError}
  onDismiss={() => setAdvanceError(null)}
>
  {existingWorkflowScreen}
</InsufficientCreditErrorGate>
```

- [ ] **Step 1:** PT1/기획에서 생성 실패 시 router 미호출·`advanceError` 저장, 성공 시 request ID 포함 라우팅 테스트를 작성한다.
- [ ] **Step 2:** 후속 챗봇 자동 생성의 structured app error 보존과 현재 화면+dialog 테스트를 작성한다.
- [ ] **Step 3:** 테스트 실패를 확인한다.
- [ ] **Step 4:** 생성 명령이 `briefVersionId`만으로도 기존 저장·중복 방지 계약을 재사용하도록 입력 경계를 최소화한다.
- [ ] **Step 5:** `useAiPlanningStepAdvance`에서 라우팅 전에 생성 명령을 await하고 성공 뒤에만 이동한다.
- [ ] **Step 6:** sidebar가 `advanceError`를 공용 게이트에 전달하고 dismiss 시 오류만 지우도록 한다.
- [ ] **Step 7:** 후속 챗봇 오류 상태에 `ResolvedAppError | null`을 추가하고 크레딧 부족 시 기존 챗봇 view를 공용 게이트로 감싼다.
- [ ] **Step 8:** 관련 Vitest와 `e2e:shooting-guide`를 `3302`/`4410`으로 통과시킨다.
- [ ] **Step 9:** Task 3 파일만 커밋한다.

### Task 4: 통합 검증과 정리

**Files:**
- Verify only unless a concrete regression is found.

- [ ] **Step 1:** 관련 Vitest 전체를 실행한다.
- [ ] **Step 2:** `pnpm --filter bukae_analyze typecheck`와 touched ESLint를 실행한다.
- [ ] **Step 3:** `pnpm --filter bukae_analyze exec next build --webpack`을 실행한다.
- [ ] **Step 4:** input·shooting-guide E2E를 `3302`/`4410`으로 실행하고 PID 확인으로 `3002` 미접촉을 증명한다.
- [ ] **Step 5:** `git diff --check`, 작업트리, 임시 산출물, 사용자 dirty 파일 보존을 확인한다.
- [ ] **Step 6:** 검증에서 발견된 실제 회귀만 별도 커밋하고 최종 증거를 Main에 보고한다.

## Self-Review

- 설계의 홈, PT1, 후속 챗봇, 목적지 안전망, 닫기 정책을 각각 Task 1~3에서 다룬다.
- 공용 게이트가 조건과 UI를 계속 단독 소유한다.
- 생성 시작 중복 방지와 성공 후 라우팅 순서를 테스트 대상으로 명시했다.
- 새 범용 상태 관리자나 Dialog 프레임워크를 추가하지 않는다.
- 실행 명령과 포트 제한을 명시했으며 placeholder는 없다.
