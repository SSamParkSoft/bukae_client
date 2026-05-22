# Bukae Analyze SSR 및 플로우 정리 계획

## 목표
- `bukae_analyze`를 Next.js App Router 기준의 서버 우선 구조로 유지한다.
- 현재 로그인, API, 분석 워크플로우 동작을 깨지 않는다.
- 읽기 전용 로직은 순수 함수로 빼고, 브라우저 API가 필요한 부분만 작은 클라이언트 컴포넌트로 둔다.
- 새 Zustand store는 기본 해법으로 쓰지 않는다. 순수 함수, mapper, URL 상태, 작은 클라이언트 섬으로 해결하기 어렵고 오히려 복잡해질 때만 승인 후 검토한다.

## 현재 기준 상태
- `page.tsx`, `layout.tsx`는 기본적으로 서버 컴포넌트다.
- 보호된 앱 라우트는 `(shell)` 서버 레이아웃에서 서버 세션으로 막는다.
- `/analysis`는 초기 분석 데이터를 서버에서 가져오고, 이후 polling과 탭 상호작용만 클라이언트 섬에서 처리한다.
- `/ai-planning`, `/shooting-guide`는 서버 진입 페이지와 클라이언트 orchestration 섬으로 나뉘어 있다.
- `projectId`, `generationRequestId`, handoff id처럼 새로고침과 직접 진입에 필요한 값은 URL을 우선한다.
- 기존 Zustand store는 호환 및 UI 조율 레이어로만 유지하고, 새 정본 상태를 추가하지 않는다.

## 결정 사항
- 새 store 생성은 기본 선택지가 아니다.
- 먼저 순수 함수, mapper, route/query state, 작은 클라이언트 컴포넌트 분리를 시도한다.
- `projectId`, `generationRequestId`, 공유 가능한 워크플로우 위치는 URL에 둔다.
- 전체 화면 전환은 route-first를 우선한다.
- 목적지 페이지에서 처리할 수 있는 API 작업은 목적지 loading UI에 위임한다.
- 자동저장처럼 화면 전환이 아닌 작업은 우측 상태 카드로 막고, 완료 전까지 다음 버튼을 비활성화할 수 있다.
- 페이지 loading은 가능하면 `PageTitle` 아래 콘텐츠 영역에만 적용한다.

## 완료된 작업
- SSR 전환 계획 문서를 추가했다.
- 불필요한 클라이언트 경계를 줄였다.
- 낮은 위험도의 진입 페이지를 서버 우선 구조로 정리했다.
  - `/`
  - `/login`
  - `/analysis`
  - `/ai-planning`
  - `/planning-setup`
  - `/shooting-guide`
- `/analysis` 초기 bootstrap fetch를 서버로 옮기고, polling은 클라이언트에 남겼다.
- URL 제출 후 `/analysis?handoff=...`로 먼저 이동하는 route-first handoff를 추가했다.
- 공개 진입 경로를 약하게 만들던 broad client auth guard를 줄이고, 서버 layout guard 중심으로 정리했다.
- AI planning 단계 전환에서 목적지 loading UI가 책임질 수 있는 작업은 route-first로 정리했다.
- chatbot 완료 후 `BRIEF_APPROVED + activeBriefVersionId`가 확인되면 generation을 먼저 시작하고, `generationRequestId`가 저장된 뒤에만 다음 버튼이 열리도록 바꿨다.
- 주요 polling 기준을 2분 slow log, 5분 timeout으로 맞췄다.

## 남은 위험
- `ShootingGuidePageClient`가 아직 너무 많은 책임을 가진다.
  - generation bootstrap
  - polling timeout 추적
  - analytics
  - 에러 상태 선택
  - view rendering
- `useFinalizePlanningWhenReady`가 finalize polling과 generation start까지 함께 조율하고 있어 command 로직 분리가 필요하다.
- `useAiPlanningStepAdvance`가 route 결정, analytics, store error state, storage 조회를 한 파일에서 처리한다.
- 일부 localStorage 호환 경로는 project 단위이므로 canonical state처럼 커지지 않게 계속 제한해야 한다.
- 기존 store는 아직 여러 컴포넌트 간 workflow 조율에 쓰이고 있으므로, URL/server state로 대체 가능한지 확인하기 전에는 제거하지 않는다.

## 보존할 후속 검토 항목
- `shooting-guide` 서버 페이지에서 URL 필수값 검증 기준을 더 명확히 한다.
  - `projectId`, `generationRequestId`, 복구 가능한 저장 id가 모두 없을 때 client에 `null`을 넘길지, 서버에서 redirect/error 처리할지 정한다.
- mutation BFF화를 별도 phase로 검토한다.
  - `submitIntakeCommand`
  - `submitPt1SlotAnswer`
  - `submitPt2FreeText`
  - `finalizePlanning`
  - `startGenerationFromCommand`
  - cookie-first 인증 정책이 확정되기 전까지는 현재 client service 경로를 유지한다.
- 서버 bootstrap 실패 정책을 문서화한다.
  - 즉시 에러 화면을 보여줄 실패와 client polling으로 회복 가능한 실패를 구분한다.
- fetch cache 정책을 명시한다.
  - polling/상태 조회 API는 `no-store` 성격을 유지한다.
  - 정적인 설정성 데이터가 생기면 서버 fetch cache 또는 revalidate를 별도 적용한다.
- Domain entity 정규화는 별도 계획으로 유지한다.
  - analysis/planning/brief raw status 비교를 mapper와 predicate 안으로 계속 모은다.

## 다음 단계

### Phase 1. 계획과 안전 체크리스트 정리
- [x] 현재 코드 기준으로 계획 문서를 다시 작성한다.
- [ ] 현재 워크플로우 수동 QA 체크리스트를 유지한다.
- [ ] 각 phase 후 `typecheck`, `lint`, `next build --webpack`를 통과시킨다.

### Phase 2. Workflow command 정리
- 대상: `features/analyzeWorkflow/commands/useAiPlanningStepAdvance.ts`
- [x] route 결정 로직을 순수 함수로 분리한다.
- [x] generation request 조회와 shooting-guide route-first 분기를 작은 helper로 분리한다.
- [x] 반복 analytics 호출을 helper로 묶는다.
- [ ] 훅은 router 호출과 store setter 호출만 담당하게 더 줄인다.
- [x] 새 store는 추가하지 않는다.
- [x] `typecheck`, `lint`, `next build --webpack`를 통과시킨다.

### Phase 3. Shooting Guide 클라이언트 섬 분리
- 대상: `features/shootingGuide/ui/ShootingGuidePageClient.tsx`
- [x] generation bootstrap/start 로직을 전용 훅으로 분리한다.
- [x] polling timeout analytics와 generation 운영 이벤트 추적을 전용 훅으로 분리한다.
- [x] page state 선택을 순수 resolver로 분리한다.
- [x] error action 선택을 순수 helper로 분리한다.
- [x] 렌더링 컴포넌트는 선언형 상태를 받아 표시하는 역할에 가깝게 만든다.
- [x] `typecheck`, `lint`, `next build --webpack`를 통과시킨다.

### Phase 4. AI Planning finalize command 분리
- 대상: `features/aiPlanning/hooks/state/followUpChatbot/useFinalizePlanningWhenReady.ts`
- [x] `ensureGenerationStarted`를 도메인 command/helper로 이동한다.
- [x] 훅은 lifecycle과 state transition 중심으로 줄인다.
- [x] `generationRequestId` 저장은 `briefVersionId`와 묶인 형태를 유지한다.
- [x] finalize 관련 analytics helper를 분리해 훅 본문 반복을 줄인다.
- [x] `typecheck`, `lint`, `next build --webpack`를 통과시킨다.

### Phase 5. Planning Setup 및 PT1 정리
- [x] planning setup form hook에서 순수 함수로 뺄 수 있는 readonly mapping을 분리한다.
- [x] PT1 draft hook의 인라인 draft 선택/갱신 분기를 순수 함수로 분리한다.
- [x] PT1 session hook의 initial/display/loading 판단을 순수 함수로 분리한다.
- [x] localStorage는 호환 레이어로만 유지하고 canonical workflow state로 확장하지 않는다.
- [x] `typecheck`, `lint`, `next build --webpack`를 통과시킨다.

### Phase 6. Store 의존성 검토
- [x] Phase 2-5 안정화 후 기존 store 의존성을 검토한다.
- [x] 사용되지 않는 chatbot workspace session cache를 `useAnalyzeWorkflowStore`에서 제거한다.
- [x] `CACHE_STRATEGY.md`를 현재 URL/server/localStorage/cache 역할 기준으로 갱신한다.
- [x] 유지해야 하는 store는 UI pending, 탭 내 draft/session 보조 cache, auth user 표시 cache로 분류한다.
- [x] 새 store나 큰 상태 추상화는 추가하지 않는다.
- [x] `test`, `typecheck`, `lint`, `next build --webpack`를 통과시킨다.

## 수동 QA 체크리스트
- 로그인 페이지가 렌더링되고, 로고가 `/home`으로 이동하며, OAuth finalize가 완료된다.
- 홈 URL 제출 시 즉시 `/analysis?handoff=...`로 이동한다.
- analysis handoff가 project 생성과 benchmark 제출을 수행하고 URL을 `/analysis?projectId=...`로 교체한다.
- analysis polling 완료 후 다음 단계가 활성화된다.
- planning setup 다음 단계는 먼저 라우팅되고 목적지 loading UI를 보여준다.
- PT1 자동저장 중에는 우측 상태 카드가 보이고 다음 버튼이 비활성화된다.
- PT1에서 chatbot으로 이동할 때 먼저 라우팅되고, chatbot에 stale PT1 질문이 보이지 않는다.
- chatbot polling은 2분 후 slow log를 남기고 5분 후 에러 화면으로 전환된다.
- chatbot finalize는 `BRIEF_APPROVED + activeBriefVersionId` 확인 후 generation을 시작한다.
- `generationRequestId`가 저장된 뒤에만 chatbot 다음 버튼이 활성화된다.
- chatbot 다음 버튼 클릭 시 즉시 `/shooting-guide?generationRequestId=...`로 이동한다.
- shooting guide는 generation polling을 수행하고 timeout/error 상태를 올바르게 보여준다.

## 검증 명령
- `pnpm --filter bukae_analyze test`
- `pnpm --filter bukae_analyze typecheck`
- `pnpm --filter bukae_analyze lint`
- `pnpm --filter bukae_analyze exec next build --webpack`
