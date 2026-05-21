# analyze 앱 SSR/선언형 최적화 계획

## 1차 진단 요약

현재 `page.tsx`와 `layout.tsx` 대부분은 서버 컴포넌트로 유지되어 있다. 직접적인 SSR 경계 개선 대상은 `app/oauth/finalize/page.tsx` 하나다. 이 파일은 로깅뿐 아니라 OAuth finalize side effect, store 동기화, client redirect까지 한 페이지에 같이 있어 클라이언트 페이지가 되어 있다.

더 큰 문제는 서버 페이지 아래의 클라이언트 섬에 API 호출, polling, local storage, 에러 리포팅, 라우팅, view model 조합, 렌더 분기까지 한 파일에 몰려 있는 구조다. 특히 `analysis`, `ai-planning`, `shooting-guide` 흐름은 기능은 동작하지만 선언형 UI와 상태/효과 로직의 경계가 흐려져 있다.

재점검 결과:

- 클라이언트 `page.tsx`는 `app/oauth/finalize/page.tsx` 1개뿐이다.
- `analysis`, `ai-planning`, `planning-setup`, `shooting-guide`, `login`, `oauth/callback` page는 서버 컴포넌트다.
- `app/error.tsx`, `app/global-error.tsx`, `app/(shell)/error.tsx`는 Next error boundary 규칙상 client component가 맞으므로 SSR 위반으로 보지 않는다.
- DTO import는 `lib/services`, `lib/types`, `lib/server` 경계 밖으로 새지 않는다.
- `viewmodel` 경로의 hook에는 state/effect/service/fetch 위반이 없다.
- 실제 큰 리팩터링 후보는 하위 client hook/component의 책임 과밀과 기존 store 의존이다.
- SEO 관점에서는 `(shell)` 폴더명 자체가 문제가 아니다. Next.js route group 이름은 URL에 포함되지 않는다. 문제는 `app/(shell)/layout.tsx`의 auth redirect가 `/` 홈까지 막는 현재 guard 범위다.

## 강한 제약

- 새 Zustand store를 만들어서 복잡도를 옮기는 방식은 사용하지 않는다.
- 기존 Zustand store에 새 정본 상태를 추가하는 방식도 기본적으로 사용하지 않는다.
- 정본 상태는 URL, 서버 세션/cookie, 서버 bootstrap 결과, API 응답 중 하나에 둔다.
- 클라이언트 상태는 입력 중인 폼 값, 열림/닫힘, pending 여부, 한 화면 안의 임시 상태처럼 UI에 필요한 최소 범위로 제한한다.
- 여러 컴포넌트가 같은 값을 필요로 하면 먼저 서버 props, URL, context provider, 순수 파생 함수, custom hook 조합으로 해결한다.
- 기존 store는 레거시 호환 또는 화면 보조 상태에만 사용하고, 새 기능의 기본 해법으로 삼지 않는다.
- 기존 store 의존 정리는 이번 1차 최적화 범위에서 제외한다. store는 workflow 동작에 영향 범위가 크므로 SSR 경계와 컴포넌트 책임 분리를 먼저 끝낸 뒤 별도 작업으로 다룬다.

## 상태/로직 분리 의사결정 순서

1. 먼저 로직을 읽고 책임을 분류한다.
   - 순수 파생값
   - 서버에서 결정 가능한 값
   - 브라우저 API가 필요한 effect
   - 사용자 입력 상태
   - API/polling 상태
   - 화면 렌더링만 담당하는 view
2. 순수 파생값은 `lib` 또는 feature `lib`의 순수 함수로 분리한다.
3. 서버에서 결정 가능한 값은 `page.tsx`, server helper, route handler, server bootstrap 쪽으로 올린다.
4. 브라우저 API, analytics, error logging처럼 `useEffect`가 필요한 부분은 작고 명확한 client component 또는 client hook으로 내린다.
5. UI는 가능한 한 props/view model을 받아 렌더링만 하게 만든다.
6. 이 방식이 오히려 로직을 더 복잡하게 만든다는 근거가 있을 때만 store를 검토한다.
7. 새 store 또는 기존 store 확장은 구현 전에 사용자 승인을 받는다.

store를 검토할 수 있는 예외 조건:

- 서로 떨어진 여러 화면이 동시에 같은 mutable 상태를 편집해야 한다.
- URL, 서버 props, context, local hook 조합이 실제로 더 많은 동기화 문제를 만든다.
- 상태의 lifecycle이 특정 페이지보다 길고, localStorage/API만으로 복원하기 어렵다.
- 대안 설계를 비교했을 때 store가 코드량과 상태 추적 난이도를 명확히 낮춘다.

## 라우팅 우선 UX 원칙

- 버튼 클릭 후 전체 화면 로딩이 필요한 플로우는 라우팅을 우선한다.
- 사용자가 클릭한 화면에 머무른 채 긴 API 요청을 기다리게 하지 않는다.
- 목적지 화면에 먼저 진입시키고, 그 화면의 콘텐츠 영역에서 로딩/진행 상태를 보여준다.
- 오른쪽 하단 다음 단계 카드처럼 현재 화면 위에 보조 UI가 올라오는 경우는 예외다. 이 경우에는 카드 내부 pending 상태가 더 자연스러울 수 있다.
- 라우팅 우선 처리를 위해 새 store를 만들지 않는다. URL query, server route, local hook, session/localStorage keyed state를 우선 검토한다.

적용 우선순위:

1. 로그인/OAuth: 버튼 클릭 후 외부 OAuth 또는 finalize 로딩 화면으로 즉시 이동한다. 현재 finalize 로딩 화면은 유지한다.
2. 홈 URL 제출: 홈에서 `createProject()`와 `submitBenchmark()`를 모두 기다린 뒤 이동하지 않는다. 먼저 분석 단계 화면으로 이동하고, 해당 화면에서 project 생성/benchmark 제출/분석 로딩을 처리하는 구조를 검토한다.
3. 전체 화면 단계 전환: 화면 전체가 바뀌는 버튼은 목적지 route를 먼저 열고 목적지에서 loading/error를 책임진다.
4. Workflow next card: 오른쪽 하단 카드가 현재 화면 위에 뜨는 보조 액션이면 route-first를 강제하지 않는다.

## 우선순위

### P0. SSR 경계와 인증 초기화 정리

대상:

- `app/oauth/finalize/page.tsx`
- `app/_components/AuthSessionBootstrap.tsx`
- `app/(shell)/layout.tsx`
- `app/api/auth/session/route.ts`

수정 방향:

- 에러 로깅만 필요한 경우에는 `page.tsx`를 클라이언트 컴포넌트로 만들지 않는다. 서버 페이지가 직렬화 가능한 logging payload를 만들고, 하위의 작은 client component가 `useEffect`로 `reportOperationalError` 또는 `trackVercelEvent`를 호출하게 한다.
- `app/oauth/finalize/page.tsx`의 refresh/sync/redirect 절차는 가능한 서버 라우트 또는 route handler 책임으로 이동한다.
- 페이지는 서버 컴포넌트로 되돌리고, 브라우저 store 동기화나 client redirect가 꼭 필요한 부분만 작은 클라이언트 컴포넌트로 분리한다.
- `AuthSessionBootstrap`의 `refreshToken`, `syncServerAccessToken`, `useAuthStore.getState()` 직접 호출을 `useAuthSessionBootstrap` 같은 전용 state hook으로 이동한다.
- 서버 인증 정본은 cookie/session으로 유지하고, Zustand는 기존 화면 표시용 사용자 캐시로만 둔다. 이 작업을 위해 새 store를 만들지 않는다.

### P0. 홈 SEO와 API 인증 실패 처리 조정

대상:

- `app/(shell)/layout.tsx`
- `lib/services/apiClient.ts`
- `app/(shell)/page.tsx`

현재 리스크:

- `app/(shell)/layout.tsx`에서 `getServerCurrentUser()`가 없으면 `redirect('/login')`을 실행한다.
- 이 layout 아래에 `/` 홈인 `app/(shell)/page.tsx`도 포함되어 있어, 비로그인 사용자와 크롤러가 공개 홈 콘텐츠를 SSR로 받지 못한다.
- 결과적으로 루트 페이지가 검색엔진에 로그인 페이지처럼 인식될 수 있다.
- 반대로 보호 플로우 page 진입 자체를 모두 서버 redirect로 막으면, API 요청 시점에 인증 필요성을 판단하는 기존 클라이언트 흐름과 어긋날 수 있다.

수정 방향:

- `(shell)` 폴더명과 route group 구조는 그대로 둔다.
- `/` 홈은 공개 SSR 페이지로 접근 가능하게 한다.
- `app/(shell)/layout.tsx`에서는 `/login` redirect를 제거하고 `initialUser`만 내려준다.
- 로그인하지 않은 사용자가 인증이 필요한 API 요청을 시도했을 때 `/login`으로 이동시킨다.
- 이 처리는 개별 UI 컴포넌트마다 넣지 않고 `lib/services/apiClient.ts`의 인증 실패 처리에 중앙화한다.
- 401 응답 후 refresh/retry가 실패해 최종 인증 실패가 확정된 경우에만 server session과 auth store를 정리하고 `/login`으로 이동한다.
- `/login`, OAuth callback/finalize 같은 인증 보조 페이지는 별도 `noindex` 메타를 검토한다.
- 크롤러에게만 다른 콘텐츠를 주는 방식은 사용하지 않는다.

검증 기준:

- 비로그인 상태에서 `/`가 `/login`으로 redirect되지 않고 홈 HTML을 반환한다.
- 비로그인 상태에서 인증이 필요한 API 요청을 시도하면 refresh/retry 실패 후 `/login`으로 이동한다.
- 로그인 상태에서 기존 API 요청과 refresh/retry 흐름은 유지된다.
- route group 이름 변경 없이 동작한다.

검증 기준:

- OAuth callback/finalize 후 `/` 또는 보호 페이지 진입이 정상 동작한다.
- 새로고침 후에도 `(shell)` layout의 서버 redirect가 기준 동작을 유지한다.
- 클라이언트 store accessToken 의존이 새로 늘어나지 않는다.

### P1. 분석 결과 polling 훅 분해

대상:

- `features/analysisPage/hooks/state/useAnalysisResource.ts`
- `app/(shell)/analysis/page.tsx`
- `lib/server/analysisBootstrap.ts`
- `features/analysisPage/context/AnalysisPageContext.tsx`

현재 리스크:

- `useAnalysisResource.ts`가 약 384라인이며 polling, retry, snapshot 생성, 에러 변환, 운영 리포팅, analytics를 함께 가진다.
- 서버 bootstrap이 있는데도 완료/진행 상태 전환 규칙이 클라이언트 훅에 많이 남아 있다.

수정 방향:

- 순수 로직을 `features/analysisPage/lib/analysisResourceState.ts`로 분리한다.
  - `createLocalAnalysisResourceSnapshot`
  - `isCurrentAnalysisResourceSnapshot`
  - polling 지속 조건
  - completed 결과 retry 조건
  - UI에 필요한 상태 파생값
- API 호출부는 `useAnalysisResourcePolling`으로 분리한다.
- 에러 리포팅/analytics는 hook 내부 inline 분기 대신 작은 effect hook으로 분리한다.
- 최종 `useAnalysisResource`는 초기 서버 snapshot과 polling hook을 조합하는 얇은 facade로 만든다.

검증 기준:

- 분석 진행 중 polling이 유지된다.
- 완료 상태에서 결과 조회 retry가 기존 임계값대로 동작한다.
- 실패 상태에서 사용자 메시지와 운영 리포팅이 중복 발생하지 않는다.

### P1. shooting-guide 클라이언트 페이지 분해

대상:

- `features/shootingGuide/ui/ShootingGuidePageClient.tsx`
- `features/shootingGuide/hooks/state/useGenerationPolling.ts`
- `features/shootingGuide/lib/generationState.ts`
- `lib/storage/generationRequestStorage.ts`
- `app/(shell)/shooting-guide/page.tsx`

현재 리스크:

- `ShootingGuidePageClient.tsx`가 약 399라인이며 generation start, stored request id, polling, workflow completion, router push, error action, view model 변환, 렌더링을 모두 가진다.
- 서버에서 `fetchGenerationBootstrap`을 이미 수행하지만 client 컴포넌트가 후속 상태 전환 대부분을 직접 판단한다.

수정 방향:

- `useShootingGuideGeneration` 훅을 만든다.
  - stored generation request id 복원
  - generation start
  - polling 상태 조합
  - 완료 시 workflow step 완료 처리
  - 다음 경로 이동 요청
- `ShootingGuidePageClient`는 `useShootingGuideGeneration` 결과와 `mapShootingGuideToViewModel` 결과만 렌더링한다.
- error action 생성은 `features/shootingGuide/lib/shootingGuideErrorActions.ts` 같은 순수 함수로 이동한다.
- localStorage 접근은 hook 초기화와 effect 안으로만 고립한다.
- generation 진행 상태를 새 전역 store로 옮기지 않는다. 정본은 URL의 `projectId`, 서버 bootstrap generation, API polling 응답, 필요한 경우 localStorage의 request id까지만 사용한다.

검증 기준:

- 기존 request id가 있는 새로고침 진입이 유지된다.
- generation 시작/완료/실패 UI가 기존과 동일하다.
- 완료 시 workflow step 저장과 다음 경로 이동이 한 번만 실행된다.

### 보류. workflow command와 기존 store 의존 정리

대상:

- `features/analyzeWorkflow/commands/useAiPlanningStepAdvance.ts`
- `features/analyzeWorkflow/commands/usePlanningSetupStepSubmission.ts`
- `features/analyzeWorkflow/hooks/useAnalyzeWorkflowStepAccess.ts`
- `features/analyzeWorkflow/AnalyzeWorkflowNextStepSidebar.tsx`
- `features/aiPlanning/hooks/state/aiPlanningRouter/usePt1AnswerDrafts.ts`

현재 리스크:

- `useAiPlanningStepAdvance.ts`는 planning 완료, generation 시작, analytics, route 이동, `useAiPlanningStore`, `useAnalyzeWorkflowStore` 갱신이 한 파일에 몰려 있다.
- `usePlanningSetupStepSubmission.ts`는 submit command, pending/error store 갱신, analytics/error logging, route 이동을 함께 가진다.
- `useAnalyzeWorkflowStepAccess.ts`는 여러 store를 읽어 step 접근 가능 여부를 계산한다. 이 값들이 서버/API/URL에서 파생 가능한지 다시 분류해야 한다.

수정 방향:

- 이 항목은 이번 계획에서 바로 구현하지 않는다.
- 먼저 SSR 경계, 큰 클라이언트 컴포넌트 분해, 순수 함수 분리를 끝낸 뒤 별도 리팩터링 계획으로 재검토한다.
- command hook을 새 store로 옮기지 않는다.
- API command 실행 함수와 UI pending/error hook을 분리한다.
- step 접근 가능 여부는 가능한 한 서버 bootstrap 결과, URL, API 응답, local completion storage에서 파생한다.
- 기존 store에 남겨야 하는 값은 `isSubmitting`, `isAdvancing` 같은 화면-local pending 상태로 제한한다.
- PT1 draft처럼 입력 중인 값은 page-local hook 또는 기존 draft 저장소 범위에서 유지하고, 정본 workflow 상태와 섞지 않는다.

검증 기준:

- planning setup 다음 단계 이동, ai planning 완료, generation 시작이 기존 경로와 동일하다.
- workflow sidebar의 잠금/완료 표시가 새로고침 뒤에도 URL/API/server bootstrap 기준과 어긋나지 않는다.
- 기존 store 의존을 줄이더라도 사용자 입력 draft가 유실되지 않는다.

### P1. AI planning session 상태 머신 정리

대상:

- `features/aiPlanning/hooks/state/usePlanningSession.ts`
- `features/aiPlanning/ui/AiPlanningFlow.tsx`
- `features/aiPlanning/hooks/state/useAiPlanningRouter.ts`

현재 리스크:

- `usePlanningSession.ts`가 약 306라인이며 session fetch, workflow 상태 판단, polling, retry counter, failure message, analytics/error reporting이 섞여 있다.
- 상태 전이 규칙이 hook 안의 callback/effect에 흩어져 있어 테스트하기 어렵다.

수정 방향:

- 순수 상태 전이 함수를 `features/aiPlanning/lib/planningSessionState.ts`로 분리한다.
  - `shouldKeepPolling`
  - `getFailureMessage`
  - `getProjectStatusFailureMessage`
  - workflow 파생 상태
- polling effect는 `usePlanningSessionPolling`으로 분리한다.
- `usePlanningSession`은 initial session과 polling 결과를 합성하는 facade로 줄인다.
- `AiPlanningFlow`의 analytics effect는 `useAiPlanningPageAnalytics`로 분리하거나 상위 route-level event hook으로 통합한다.
- planning 진행 상태를 새 store에 저장하지 않는다. URL mode/projectId와 서버/API session 응답을 정본으로 둔다.

검증 기준:

- PT1 질문 준비 전/후, follow-up 단계, 실패 상태가 기존 URL 모드와 동일하게 동작한다.
- polling 최대 시도 횟수와 interval이 유지된다.

### P2. 홈/공통 클라이언트 섬 정리

대상:

- `app/_hooks/useBenchmarkUrlSubmission.ts`
- `app/_components/AnalyzeHomeBenchmarkSubmission.tsx`
- `app/_components/BenchmarkUrlSubmissionForm.tsx`
- `components/feedback/FeedbackPrompt.tsx`
- `app/_components/MobileUnsupportedDialog.tsx`
- `app/_components/MobileHandoffPcTracker.tsx`
- `app/_components/AnalyzeHomeNoticePopup.tsx`

수정 방향:

- `useBenchmarkUrlSubmission`의 `createProject` + `submitBenchmark` 연쇄 호출은 현재 홈 화면에서 모두 기다린 뒤 `/analysis?projectId=...`로 이동한다. 이 흐름은 route-first UX에 맞게 재설계한다.
- 홈 submit은 입력값 검증 후 즉시 분석 단계 route로 이동한다.
- 목적지 분석 화면에서 project 생성, benchmark 제출, polling 시작, 실패 복구 UI를 책임지게 한다.
- 구현안은 URL에 원본 URL을 직접 노출할지, session/localStorage keyed handoff를 쓸지 먼저 비교한다. 민감하지 않은 URL이라도 길이/인코딩/공유 가능성 때문에 신중히 결정한다.
- `FeedbackPrompt`는 `useSearchParams`, `useAuthStore`, local storage 구독이 함께 있으므로 `useFeedbackPrompt` hook으로 분리한다.
- `MobileUnsupportedDialog`는 500라인 이상이므로 device detection, Kakao share payload, tracking, modal view를 분리한다.
- 브라우저 API 접근은 `lib/browser/*` 또는 feature hook에 고립하고 UI 컴포넌트에서는 파생된 boolean/string만 받는다.
- 공통 UI의 닫힘/표시 여부도 가능하면 localStorage + local hook으로 제한하고, 전역 store를 추가하지 않는다.

검증 기준:

- 모바일 차단/공유/PC handoff 이벤트가 기존처럼 수집된다.
- 피드백 프롬프트 dismiss 상태가 새로고침 뒤 유지된다.
- 홈 benchmark 제출 후 생성된 projectId로 analysis URL 이동이 유지된다.

### P2. 레이어 규칙 강화

대상:

- `lib/services/*`
- `app/(shell)/_components/*`
- `features/*`
- `store/*`

수정 방향:

- `CurrentUser` 같은 타입이 `lib/services/auth`에서 UI로 import되는 구조를 `lib/types/domain/auth.ts` 또는 기존 domain type으로 이동한다.
- 브라우저와 서버 양쪽에서 쓰는 API는 `*WithFetcher` 패턴을 유지하고, UI hook에서 직접 service를 부르는 경우는 command hook 또는 BFF route로 점진 이동한다.
- DTO import는 현재 대부분 `lib/services` 내부에 제한되어 있어 큰 위반은 없다. 이 규칙은 lint성 스캔 스크립트로 유지한다.
- 상태 공유가 필요해 보이는 경우에도 새 store 도입 전 URL/서버 props/context/custom hook으로 해결 가능한지 먼저 검토한다.

## 구현 순서

1. P0 홈 SEO와 API 인증 실패 처리를 조정한다. `/`는 공개 SSR로 열고, 실제 인증 API 요청 실패 시 `/login`으로 보낸다.
2. P0 OAuth/Auth 경계를 정리한다. 인증 흐름은 다른 페이지의 전제라 먼저 안정화한다.
3. P1 중 `shooting-guide`를 먼저 분해한다. 파일 하나에 가장 많은 책임이 몰려 있어 효과가 크고, 서버 bootstrap 구조가 이미 있다.
4. `analysis` polling 훅을 순수 상태 함수 + polling hook + facade로 분리한다.
5. `ai-planning` session 상태 머신을 같은 패턴으로 정리한다. 단, 기존 store 의존 제거는 하지 않는다.
6. P2 공통 클라이언트 섬을 작은 hook/view 분리로 정리한다.
7. 타입 위치와 service import 경계를 점검하고, 재발 방지용 스캔 스크립트 또는 lint 규칙 도입을 검토한다.
8. store 정리는 위 작업들이 안정화된 뒤 별도 계획으로 진행한다.

## 권장 검증 명령

루트에서 실행:

```sh
pnpm lint --filter bukae_analyze
pnpm typecheck --filter bukae_analyze
pnpm --filter bukae_analyze exec next build --webpack
```

수동 확인:

- 로그인/OAuth callback/finalize
- 홈 benchmark URL 제출
- `/analysis?projectId=...` 직접 진입과 새로고침
- `/planning-setup?projectId=...` 답변 입력 및 다음 단계 이동
- `/ai-planning?projectId=...` polling, PT1/follow-up 단계 이동
- `/shooting-guide?projectId=...` generation 시작, 새로고침, 완료 후 이동

## 완료 기준

- `page.tsx`, `layout.tsx`는 서버 컴포넌트 원칙을 유지한다.
- 클라이언트 컴포넌트는 입력, 브라우저 API, polling, 화면 상호작용처럼 필요한 부분에만 한정한다.
- UI 컴포넌트는 view model 또는 hook 결과를 받아 렌더링하고, API 호출/상태 전이/스토리지 접근을 직접 갖지 않는다.
- 상태 전이와 파생값은 순수 함수로 분리되어 테스트 가능하다.
- 새 정본 상태를 Zustand에 추가하지 않는다.
- 새 store를 만들지 않는다. 예외가 필요하면 먼저 별도 설계 근거와 대안을 문서화한다.
