# Operational Logging Migration Plan

이 문서는 `bukae_analyze` 앱의 기존 실패/경고 로깅을 기능별 운영 체크포인트 기준으로 마이그레이션하는 계획이다.

기준 문서:

- `plan/error-logging-architecture.md`

## 목표

- 모든 핵심 실패 이벤트가 `feature`, `checkPoint`, `traceId`, `errorCategory`, `appErrorKind`, `appErrorContext`, `status`, `retryable`을 남기게 한다.
- 기능별 catch 지점이 직접 payload를 조립하지 않고 `reportOperationalError()`를 사용하게 한다.
- `console.warn`/`console.error`만 남는 운영 이슈를 ops 이벤트 또는 Sentry context로 승격한다.
- 서비스 레이어 Sentry capture와 UI reporter가 중복 issue를 만들지 않게 한다.

## 마이그레이션 원칙

1. 실패 이벤트부터 바꾼다.
2. 사용자가 다음 행동을 못 하게 되는 기능을 먼저 바꾼다.
3. 단순 개발 디버그 로그는 삭제하거나 개발 환경 전용으로 낮춘다.
4. ops 이벤트에는 검색/집계 가능한 값만 넣는다.
5. 긴 원문, token, cookie, prompt 전문, raw response body 전문은 남기지 않는다.
6. 기존 ops 대시보드 호환을 위해 `flow = feature`, `step = checkPoint`를 계속 남긴다.

## 현재 인벤토리

### 실패/리스크 이벤트

| 파일 | 이벤트 | 제안 feature | 제안 checkPoint | 우선순위 |
| --- | --- | --- | --- | --- |
| `features/analyzeWorkflow/commands/usePlanningSetupStepSubmission.ts` | `planning_setup_blocked` | `planning_setup` | `planning_setup_submit` | 완료 |
| `features/aiPlanning/hooks/state/aiPlanningRouter/usePt1AnswerAutoSubmission.ts` | `ai_planning_answer_failed` | `ai_planning` | `pt1_answer_auto_submit` | 완료 |
| `features/aiPlanning/hooks/state/followUpChatbot/useSubmitFollowUpAnswer.ts` | `ai_planning_answer_failed` | `ai_planning` | `chatbot_answer_submit` | 완료 |
| `features/aiPlanning/hooks/state/followUpChatbot/useFinalizePlanningWhenReady.ts` | `ai_planning_answer_failed` | `ai_planning` | `planning_finalize` | 완료 |
| `features/aiPlanning/hooks/state/followUpChatbot/useFinalizePlanningWhenReady.ts` | `planning_finalize_polling_slow` | `ai_planning` | `planning_finalize_polling` | P1 |
| `app/_hooks/useBenchmarkUrlSubmission.ts` | `analysis_failed` | `analysis` | `benchmark_url_submit` | 완료 |
| `features/analysisPage/hooks/state/useAnalysisResource.ts` | `analysis_failed` | `analysis` | `analysis_bootstrap` | 완료 |
| `features/analysisPage/hooks/state/useAnalysisResource.ts` | `analysis_failed` | `analysis` | `analysis_polling` | 완료 |
| `features/analysisPage/hooks/state/useAnalysisResource.ts` | `analysis_polling_slow` | `analysis` | `analysis_polling` | 완료 |
| `features/shootingGuide/ui/ShootingGuidePageClient.tsx` | `generation_failed` | `generation` | `generation_bootstrap` | 완료 |
| `features/shootingGuide/ui/ShootingGuidePageClient.tsx` | `generation_failed` | `generation` | `generation_polling` | 완료 |
| `features/shootingGuide/ui/ShootingGuidePageClient.tsx` | `generation_polling_slow` | `generation` | `generation_polling` | 완료 |
| `app/_components/MobileUnsupportedDialog.tsx` | `mobile_access_blocked` | `mobile_handoff` | `mobile_access_blocked` | 완료 |
| `app/_components/MobileUnsupportedDialog.tsx` | `mobile_access_abandoned` | `mobile_handoff` | `mobile_access_abandoned` | 완료 |
| `app/_components/MobileUnsupportedDialog.tsx` | `mobile_url_share_failed` | `mobile_handoff` | `mobile_url_share` | 완료 |

### Console-only 후보

| 파일 | 로그 | 처리 방향 | 우선순위 |
| --- | --- | --- | --- |
| `app/_hooks/useBenchmarkUrlSubmission.ts` | `console.error('분석 요청 실패')` | `reportOperationalError()`로 대체 | P0 |
| `features/analysisPage/hooks/state/useAnalysisResource.ts` | `console.error('[useAnalysisResource] poll failed')` | `reportOperationalError()`로 대체 | P0 |
| `features/aiPlanning/hooks/state/followUpChatbot/usePollNextFollowUpQuestion.ts` | poll skipped/resolved/failed warn | 실패만 ops 이벤트로 승격, 나머지는 개발 환경 전용 | P1 |
| `features/aiPlanning/lib/planningWorkflow.ts` | finalize polling warn | slow/failure 이벤트와 연결 | P1 |
| `app/oauth/finalize/page.tsx` | OAuth finalize warn | auth 기능 체크포인트로 별도 정리 | 완료 |
| `app/api/auth/logout/route.ts` | logout upstream/config warn | server-side Sentry warning 또는 Vercel log로 정리 | 완료 |
| `lib/server/authSession.ts` | auth session warn/error | server auth reporter 후보 | 완료 |
| `app/error.tsx`, `app/(shell)/error.tsx` | boundary console.error | Sentry boundary capture 여부 확인 후 정리 | P2 |
| `lib/analytics/vercelEvents.ts` | analytics custom event failed warn | collector 실패 모니터링으로 별도 처리 | P2 |

## 작업 순서

### Phase 1. 핵심 입력/기획 플로우

상태: 완료

대상:

- `planning_setup_submit` 완료 상태 점검
- `pt1_answer_auto_submit`
- `chatbot_answer_submit`
- `planning_finalize`

완료 기준:

- 모든 실패 catch가 `reportOperationalError()`를 사용한다.
- 실패 이벤트에 `feature`, `checkPoint`, `traceId`, `status`, `retryable`이 남는다.
- 사용자에게 보여주는 메시지는 `diagnostic.userMessage`를 사용한다.
- 서비스 레이어에서 이미 Sentry capture가 있으면 UI에서는 Sentry 중복 capture를 하지 않는다.

### Phase 2. 분석 요청/분석 결과 로딩

상태: 완료

대상:

- `benchmark_url_submit`
- `analysis_bootstrap`
- `analysis_polling`
- `analysis_polling_slow`

완료 기준:

- 분석 시작 실패와 polling 실패가 다른 `checkPoint`로 분리된다.
- polling timeout/slow 이벤트에는 `elapsedMs`, `pollCount`, `projectStatus` 같은 집계 가능한 값을 남긴다.
- 결과 누락은 `missing_result` 또는 `project_state_error`로 분류된다.

### Phase 3. 생성/촬영가이드

상태: 완료

대상:

- `generation_bootstrap`
- `generation_start`
- `generation_polling`
- `generation_polling_slow`

완료 기준:

- API 시작 실패, polling 실패, backend generation failure가 서로 다른 `checkPoint` 또는 `failureSource`로 구분된다.
- `generationRequestId`, `elapsedMs`, `pollCount`, `failureSummary`는 안전한 범위에서 남긴다.
- backend가 준 failure message는 필요한 경우 짧게 정규화해서 남긴다.

### Phase 4. 보조 기능/인증/모바일 핸드오프

상태: 완료

대상:

- `mobile_handoff`
- `oauth_finalize`
- `auth_session`
- `logout`
- `ops_event_collector`

완료 기준:

- 사용자 플로우를 막는 실패만 ops 이벤트로 승격한다.
- 개발용 poll/debug warn은 프로덕션에서 노출되지 않게 정리한다.
- collector 전송 실패는 사용자 플로우를 막지 않되 운영자가 알 수 있게 별도 warning으로 남긴다.

## 기능 체크포인트 네이밍 규칙

- `feature`: 기능 단위 명사
  - 예: `planning_setup`, `ai_planning`, `analysis`, `generation`, `mobile_handoff`, `auth`
- `checkPoint`: 기능 안에서 운영자가 확인해야 하는 동작
  - 예: `chatbot_answer_submit`, `analysis_polling`, `generation_bootstrap`
- 이벤트 이름은 기존 naming을 유지하되, metadata에 `feature/checkPoint`를 반드시 넣는다.

## 각 PR/작업의 체크리스트

- 실패 catch가 `reportOperationalError()`를 쓰는가?
- `feature`와 `checkPoint`가 있는가?
- `traceId`가 시작/성공/실패 이벤트에 동일하게 들어가는가?
- `status`와 `retryable`이 남는가?
- 사용자 메시지와 운영 진단값이 같은 분류 결과에서 나오는가?
- Sentry 중복 capture가 없는가?
- 민감정보/긴 원문이 들어가지 않는가?
- `pnpm typecheck`, `pnpm lint`를 통과했는가?
