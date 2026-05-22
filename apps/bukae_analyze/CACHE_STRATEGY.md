# Analyze Cache Strategy

이 문서는 `apps/bukae_analyze`에서 사용하는 캐시의 목적, 저장 위치, key 규칙, 디버깅 기준을 정리한다.

캐시는 서버 mutation 중복을 줄이고 이전/다음 단계 이동을 빠르게 만들기 위한 보조 장치다. 정본 상태는 URL, 서버 응답, 서버 세션, API polling 결과에 둔다. 새 캐시를 추가할 때는 이 문서를 함께 갱신한다.

## 원칙

- 새 Zustand store를 캐시 목적으로 만들지 않는다.
- 새로고침, 직접 진입, 공유에 필요한 값은 URL을 우선한다.
- localStorage/sessionStorage는 handoff나 호환 복구용으로만 사용한다.
- 캐시는 서버가 idempotent하게 처리할 수 있다는 전제 위에서만 UX 최적화로 쓴다.
- 캐시 key는 입력값 변경을 충분히 반영해야 한다.

## Workflow Mutation Cache

저장 위치:

- `store/useAnalyzeWorkflowStore.ts`

현재 저장하는 값:

- `planningSessionByProjectId`
  - PT1 질문/세션의 탭 내 복원용 캐시.
  - 사용 위치: `features/aiPlanning/hooks/state/aiPlanningRouter/usePt1PlanningSession.ts`
  - 정본은 서버 planning session이며, store는 화면 이동 중 재조회와 깜빡임을 줄이는 보조 캐시다.
- `pt1AnswerDraftByKey`
  - 사용자가 입력한 PT1 선택/커스텀/필드 답변 draft.
  - 사용 위치: `features/aiPlanning/hooks/state/aiPlanningRouter/usePt1AnswerDrafts.ts`
  - 새로고침 복원은 localStorage PT1 snapshot이 담당하고, store는 현재 탭 안의 빠른 복원만 담당한다.

현재 저장하지 않는 값:

- chatbot workspace session
  - 현재 chatbot 진입은 `sessionStorage` handoff와 서버 refresh가 담당한다.
  - `chatbotSessionByPlanningSessionId` store cache는 제거했다.
- shooting-guide generation request
  - `generationRequestId`는 URL과 localStorage generation request cache가 담당한다.
  - Zustand store에 새 정본 상태로 두지 않는다.

## Local Storage / Session Storage

### Workflow step completion

저장 위치:

- `lib/storage/workflowStepCompletionStorage.ts`

역할:

- 현재 브라우저에서 workflow sidebar 접근 가능 범위를 복원한다.
- 서버 workflow 상태의 정본을 대체하지 않는다.

### Planning setup answers

저장 위치:

- `features/planningSetup/lib/planningSetupAnswerStorage.ts`

역할:

- planning setup 입력 중인 값을 project별로 복원한다.
- 제출 여부와 서버 intake 상태의 정본을 대체하지 않는다.

### PT1 planning snapshot

저장 위치:

- `features/aiPlanning/lib/pt1PlanningSnapshotStorage.ts`

역할:

- PT1 질문 세션과 답변 draft를 함께 저장해 새로고침/재진입 시 복원한다.
- chatbot이나 generation 상태의 정본을 소유하지 않는다.

### Chatbot entry handoff

저장 위치:

- `features/aiPlanning/lib/chatbotEntryHandoffStorage.ts`

역할:

- PT1에서 chatbot으로 route-first 이동할 때 필요한 `planningSessionId`와 답변 완료 질문 id를 짧게 전달한다.
- 목적지 chatbot 화면에서 서버 세션 refresh가 완료되면 제거한다.

### Shooting guide generation request

저장 위치:

- `lib/storage/generationRequestStorage.ts`

역할:

- generation start 이후 받은 `generationRequestId`를 `briefVersionId`와 함께 저장한다.
- chatbot 다음 버튼은 저장된 `generationRequestId`가 있어야 `/shooting-guide?generationRequestId=...`로 route-first 이동한다.
- 같은 project라도 다른 `briefVersionId`의 이전 generation id를 재사용하지 않는다.

## 조회 데이터 캐시

현재 React Query 적용:

- `features/shootingGuide/hooks/state/useGenerationPolling.ts`
  - query key: `['generation', projectId, generationRequestId]`
  - 서버 bootstrap 데이터는 `initialData`로 주입한다.
  - 완료/실패/5분 timeout 상태가 되면 polling을 중단한다.

추후 검토 대상:

- `features/analysisPage/hooks/state/useAnalysisResource.ts`
- `features/aiPlanning/hooks/state/usePlanningSession.ts`

예상 query key:

```ts
['analysisSnapshot', projectId]
['planningSession', projectId]
['generation', projectId, generationRequestId]
```

## Mutation 이후 처리 기준

mutation 성공 후에는 둘 중 하나를 명시한다.

1. 관련 query invalidate
   - 서버 상태를 다시 확인해야 하는 경우.
2. cache patch 또는 route replace
   - 서버 응답으로 다음 화면에 필요한 값이 이미 충분한 경우.

현재 주요 기준:

- analysis URL submit은 handoff로 먼저 route하고 목적지에서 project 생성과 benchmark 제출을 처리한다.
- PT1에서 chatbot으로 갈 때는 sessionStorage handoff를 쓰고 목적지에서 서버 상태를 refresh한다.
- chatbot finalize 후 generation start가 성공하면 `generationRequestId`를 저장하고 다음 버튼을 연다.
- shooting guide는 `generationRequestId` URL을 canonical route로 사용한다.

## 디버깅 가이드

서버 호출이 예상보다 적게 발생할 때:

1. URL에 `projectId` 또는 `generationRequestId`가 이미 있는지 확인한다.
2. localStorage의 workflow step completion, planning setup answers, PT1 snapshot, generation request cache를 확인한다.
3. sessionStorage의 analysis/chatbot handoff가 남아 있는지 확인한다.

서버 호출이 예상보다 많이 발생할 때:

1. 같은 작업이 동일한 key로 저장되는지 확인한다.
2. route-first handoff가 Strict Mode에서 중복 실행되지 않도록 in-flight guard가 있는지 확인한다.
3. mutation 성공 후 URL replace 또는 storage patch가 누락되지 않았는지 확인한다.

stale data가 의심될 때:

1. 해당 값이 정본인지 보조 캐시인지 먼저 구분한다.
2. 정본은 서버/API/URL에서 확인한다.
3. 보조 캐시는 key가 현재 `projectId`, `briefVersionId`, `generationRequestId`와 맞는지 확인한다.

## 새 캐시 추가 체크리스트

- 캐시 목적이 중복 mutation 방지인지, 조회 데이터 재사용인지 구분했는가?
- URL 또는 서버 bootstrap으로 해결할 수 없는가?
- key가 입력값 변경을 충분히 반영하는가?
- 완료/진행/에러 상태별 정책이 있는가?
- mutation 성공 후 invalidate, cache patch, route replace 중 어떤 기준을 쓸지 명확한가?
- 이 문서의 관련 섹션을 갱신했는가?
