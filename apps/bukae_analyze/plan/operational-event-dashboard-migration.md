# Operational Event Dashboard Migration Plan

## 작업 진행 대규칙

이 문서를 기준으로 작업을 이어갈 때는 아래 규칙을 따른다.

1. 작업 시작/종료 보고 시 상위계획 기준으로 어디까지 진행했는지 index를 말한다.
   - 예: `1차_3번까지 완료`, `2차_1번 진행 중`
2. 구현 작업이 끝나면 작업 내용 테스트를 사용자에게 human-only로 부탁한다.
   - 자동 테스트와 타입 검사를 통과해도, 실제 화면/운영 흐름 확인은 사용자가 직접 한다.
3. 사용자가 `완료`라고 확인하면 커밋할지 먼저 물어보고, 그 다음 작업을 이어서 진행한다.
   - 커밋 여부 확인 없이 다음 작업을 임의로 커밋하지 않는다.
4. 상위계획별 체크리스트를 유지하고, 끝난 작업의 index에는 `[x]` 표시한다.
   - 미완료: `[ ] 1차_1`
   - 완료: `[x] 1차_1`

### 상위계획 체크리스트

MVP:
- [x] 1차_1 Overview
- [x] 1차_2 Recent Operational Events
- [x] 1차_3 User / Project Progress
- [x] 1차_4 Error Priority
- [x] 1차_5 Data Quality / Ingestion Health

2차:
- [x] 2차_1 Flow Drop-off
- [x] 2차_2 UX Blockers
- [x] 2차_3 Unknown / Unclassified Errors

3차:
- [x] 3차_1 Sentry Issues
- [x] 3차_2 Deploy Health

이 문서는 `apps/bukae_analyze`의 현재 페이지들을 운영 이벤트 중심 대시보드로 마이그레이션할 때, 페이지별로 어떤 정보를 남기고 어떤 외부 메타데이터와 연결할지 정리한다.

## 목표

대시보드는 Sentry/Vercel의 상세 로그를 복제하지 않는다. 앱이 직접 남기는 운영 이벤트를 정본으로 삼고, Sentry/Vercel은 원인 추적을 위한 보조 메타데이터로 연결한다.

핵심 질문은 다음이다.

- 어떤 사용자가 어떤 프로젝트에서 어디까지 진행했는가
- 어떤 페이지/단계에서 가장 자주 막히는가
- 어떤 에러가 가장 많은 사용자에게 영향을 주는가
- 400/검증 실패처럼 UX로 풀어야 하는 문제인가, 5xx/예외처럼 기술적으로 고쳐야 하는 문제인가
- 특정 배포 이후 문제가 증가했는가

## 공통 이벤트 필드

모든 보호된 플로우 페이지는 가능한 한 같은 필드를 남긴다.

```ts
type OperationalEvent = {
  eventName: string
  projectId?: string
  userId?: string
  userEmail?: string
  page: string
  flow: string
  step?: string
  action?: string
  status: 'viewed' | 'started' | 'succeeded' | 'failed' | 'blocked'
  apiEndpoint?: string
  httpMethod?: string
  httpStatus?: number
  errorCategories?: string[]
  errorMessage?: string
  durationMs?: number
  requestId?: string
  traceId?: string
  sentryIssueId?: string
  sentryEventId?: string
  sentryPermalink?: string
  vercelDeploymentId?: string
  release?: string
  environment?: string
  createdAt: string
}
```

## 페이지별 마이그레이션

### `/` - 분석 홈

현재 진입점: `app/(shell)/page.tsx`

현재 역할:
- 분석 앱의 홈 화면
- `AnalyzeHomeHeroCopy`, `AnalyzeHomeBenchmarkSubmission`, `AnalyzeHomeStorageReset`로 진입/초기화/벤치마크 제출 흐름 제공

마이그레이션 후 남길 이벤트:
- `home_viewed`
- `benchmark_submission_started`
- `benchmark_submission_succeeded`
- `benchmark_submission_failed`
- `local_storage_reset_clicked`

대시보드 판단값:
- 사용자가 실제 분석 플로우로 진입하기 전 어디서 멈췄는지
- 벤치마크/초기 입력 단계에서 실패가 많은지
- 홈에서 분석 페이지로 이동하는 비율

외부 연결:
- Sentry: 벤치마크 제출 실패, 브라우저 저장소 초기화 실패
- Vercel: 홈 SSR/정적 응답 실패, 배포별 홈 진입 이상 여부

우선순위: 낮음. 핵심 플로우 이전 단계라서 1차에서는 view/click 정도만 남긴다.

### `/analysis` - 레퍼런스 URL 분석

현재 진입점: `app/(shell)/analysis/page.tsx`

현재 역할:
- `projectId`, `referenceUrl` 계열 query를 해석
- 서버에서 `fetchAnalysisBootstrap`으로 초기 분석 데이터를 가져옴
- `AnalysisPageProvider`, `AnalysisReferenceUrlBar`, `AnalysisPageContent`로 분석 결과/입력/탭 UI를 구성
- 인증 토큰이 없으면 로그인으로 redirect

마이그레이션 후 남길 이벤트:
- `analysis_page_viewed`
- `analysis_bootstrap_started`
- `analysis_bootstrap_succeeded`
- `analysis_bootstrap_failed`
- `reference_url_submitted`
- `reference_url_submit_succeeded`
- `reference_url_submit_failed`
- `analysis_tab_changed`
- `analysis_result_viewed`

필수 메타데이터:
- `projectId`
- `userEmail`
- `referenceUrlHost`
- `page: '/analysis'`
- `flow: 'analysis'`
- `step: 'bootstrap' | 'reference_url' | 'result_view'`
- `apiEndpoint`
- `httpStatus`
- `errorCategories`
- `durationMs`

대시보드 판단값:
- 어떤 프로젝트/사용자가 분석 시작까지 성공했는지
- URL 제출에서 많이 실패하는지, 분석 결과 로딩에서 실패하는지
- 400이면 입력/UX 문제인지, 5xx면 백엔드/인프라 문제인지
- 특정 URL host에서 실패가 몰리는지

외부 연결:
- Sentry: `projectId`, `flow=analysis`, `step`, `apiEndpoint`, `httpStatus`, `referenceUrlHost`를 tag/context로 연결
- Vercel: `requestId` 또는 `traceId`로 runtime log와 연결

우선순위: 최상. “사용자가 분석을 시작했는가/어디서 막혔는가”의 기준 페이지다.

### `/planning-setup` - 기획 입력 세팅

현재 진입점: `app/(shell)/planning-setup/page.tsx`

현재 역할:
- `projectId`와 query 기반 초기 답변을 해석
- `PlanningSetupPageClient`에서 기획 입력 폼/단계 제출 흐름 처리
- 인증 토큰이 없으면 로그인으로 redirect

마이그레이션 후 남길 이벤트:
- `planning_setup_page_viewed`
- `planning_setup_prefill_loaded`
- `planning_setup_answer_changed`
- `planning_setup_submit_started`
- `planning_setup_submit_succeeded`
- `planning_setup_submit_failed`
- `planning_setup_blocked`

필수 메타데이터:
- `projectId`
- `userEmail`
- `flow: 'planning_setup'`
- `step`
- `answerCompleteness`
- `missingRequiredFields`
- `apiEndpoint`
- `httpStatus`
- `errorCategories`

대시보드 판단값:
- 사용자가 입력 폼에서 어느 단계까지 작성했는지
- 필수 입력 누락으로 막히는 항목이 무엇인지
- 400/validation 실패가 많으면 문구, 입력 가이드, 기본값, 비활성 버튼 정책을 개선할지 판단
- 성공적으로 AI planning으로 넘어간 비율

외부 연결:
- Sentry: validation/parser 예외, 제출 실패, query parsing 실패
- Vercel: 제출 API의 4xx/5xx, route별 실패율

우선순위: 최상. “400이 기술 에러인지 UX 개선 포인트인지”를 판단하는 핵심 페이지다.

### `/ai-planning` - AI 기획 생성/질문 흐름

현재 진입점: `app/(shell)/ai-planning/page.tsx`

현재 역할:
- `projectId`, `planning` query를 해석
- `AiPlanningFlow`로 PT1/follow-up 기획 질문과 답변 흐름 처리
- 필요한 query가 없으면 workflow step path로 redirect

마이그레이션 후 남길 이벤트:
- `ai_planning_page_viewed`
- `ai_planning_session_started`
- `ai_planning_question_viewed`
- `ai_planning_answer_submitted`
- `ai_planning_answer_succeeded`
- `ai_planning_answer_failed`
- `ai_planning_stage_advanced`
- `ai_planning_completed`
- `ai_planning_redirected_to_setup`

필수 메타데이터:
- `projectId`
- `userEmail`
- `flow: 'ai_planning'`
- `planningId`
- `stage`
- `questionId`
- `answerType`
- `apiEndpoint`
- `httpStatus`
- `errorCategories`
- `durationMs`

대시보드 판단값:
- 사용자가 어떤 질문/스테이지에서 멈추는지
- AI 응답 실패인지, 사용자가 답변을 안 하고 이탈한 것인지
- 특정 질문의 실패율/이탈률이 높은지
- planning setup에서 넘어온 사용자가 실제 기획 완료까지 도달하는지

외부 연결:
- Sentry: AI 응답 파싱 실패, 상태 머신 예외, API 실패
- Vercel: AI 요청 route의 duration, timeout, 5xx, region

우선순위: 높음. 제품 핵심 가치와 직접 연결되는 플로우다.

### `/shooting-guide` - 촬영 가이드 생성/조회

현재 진입점: `app/(shell)/shooting-guide/page.tsx`

현재 역할:
- `projectId` 등 query를 해석
- 서버에서 `fetchGenerationBootstrap`으로 초기 generation 데이터를 가져옴
- `ShootingGuidePageClient`에서 촬영 가이드 조회/생성 UI 처리
- Suspense와 로딩 오버레이 사용

마이그레이션 후 남길 이벤트:
- `shooting_guide_page_viewed`
- `shooting_guide_bootstrap_started`
- `shooting_guide_bootstrap_succeeded`
- `shooting_guide_bootstrap_failed`
- `shooting_guide_generation_started`
- `shooting_guide_generation_succeeded`
- `shooting_guide_generation_failed`
- `shooting_guide_export_clicked`
- `shooting_guide_export_failed`

필수 메타데이터:
- `projectId`
- `userEmail`
- `flow: 'shooting_guide'`
- `generationId`
- `generationStatus`
- `apiEndpoint`
- `httpStatus`
- `errorCategories`
- `durationMs`

대시보드 판단값:
- AI planning 완료 후 촬영 가이드까지 도달했는지
- generation bootstrap에서 막히는지, 실제 생성에서 막히는지
- 생성 소요 시간이 긴 프로젝트/사용자가 많은지
- export 실패가 사용자 작업 완료를 막는지

외부 연결:
- Sentry: generation 데이터 변환 실패, 렌더링 예외, export 예외
- Vercel: generation API timeout/5xx, function duration/memory

우선순위: 높음. 최종 산출물 도달률을 판단하는 페이지다.

### `/login` - 로그인

현재 진입점: `app/login/page.tsx`

현재 역할:
- 로그인 시작 화면
- 보호된 shell 페이지에서 인증 없을 때 redirect되는 목적지

마이그레이션 후 남길 이벤트:
- `login_page_viewed`
- `login_started`
- `login_failed`
- `login_succeeded`

필수 메타데이터:
- `userEmail`은 성공 후에만 연결
- `returnTo`
- `oauthProvider`
- `errorCategories`

대시보드 판단값:
- 로그인 실패 때문에 보호된 플로우 진입 전 막히는 사용자가 있는지
- 특정 return path에서 로그인 반복/루프가 발생하는지

외부 연결:
- Sentry: OAuth client-side 예외
- Vercel: auth route 4xx/5xx

우선순위: 중간. 핵심 플로우 전단이지만 인증 루프가 생기면 전체 플로우를 막는다.

### `/oauth/callback` - OAuth 콜백 진입

현재 진입점: `app/oauth/callback/page.tsx`

현재 역할:
- 외부 OAuth provider에서 돌아오는 callback 페이지
- 이후 서버 라우트/마무리 페이지로 인증 흐름 연결

마이그레이션 후 남길 이벤트:
- `oauth_callback_received`
- `oauth_callback_failed`
- `oauth_callback_redirected`

필수 메타데이터:
- `oauthProvider`
- `returnTo`
- `hasCode`
- `hasState`
- `errorCategories`

대시보드 판단값:
- OAuth provider에서 앱으로 돌아오는 단계가 정상인지
- code/state 누락이나 provider error가 많은지

외부 연결:
- Sentry: callback 처리 예외
- Vercel: callback route status, redirect 실패

우선순위: 중간.

### `/oauth/finalize` - OAuth 완료

현재 진입점: `app/oauth/finalize/page.tsx`

현재 역할:
- OAuth 완료 후 클라이언트/세션 상태를 정리하고 앱으로 복귀

마이그레이션 후 남길 이벤트:
- `oauth_finalize_started`
- `oauth_finalize_succeeded`
- `oauth_finalize_failed`
- `oauth_finalize_redirected`

필수 메타데이터:
- `userEmail`
- `returnTo`
- `sessionEstablished`
- `errorCategories`

대시보드 판단값:
- 로그인은 성공했지만 세션 정리/복귀에서 막히는 사용자가 있는지
- 특정 보호 페이지로 돌아갈 때 실패하는지

외부 연결:
- Sentry: 세션 저장/복구 예외
- Vercel: finalize route status

우선순위: 중간.

### `(shell)/layout` - 보호된 앱 프레임

현재 진입점: `app/(shell)/layout.tsx`

현재 역할:
- 보호된 플로우 공통 레이아웃
- 서버 세션 확인과 redirect의 기준점

마이그레이션 후 남길 이벤트:
- `protected_shell_entered`
- `protected_shell_auth_missing`
- `protected_shell_auth_succeeded`

필수 메타데이터:
- `userEmail`
- `page`
- `returnTo`
- `environment`

대시보드 판단값:
- 보호된 페이지 접근 시 인증 누락으로 얼마나 자주 튕기는지
- 로그인 이후 원래 페이지로 복귀하지 못하는 흐름이 있는지

외부 연결:
- Sentry: 서버 세션 조회 예외
- Vercel: shell SSR failure, redirect status

우선순위: 중간. 공통 계측 지점으로 쓰되 이벤트를 과도하게 남기지 않는다.

## 1차 구현 순서

1. 공통 운영 이벤트 타입과 전송 함수 정의
2. `projectId`, `userEmail`, `page`, `flow`, `step`, `status`를 모든 핵심 플로우에 통일
3. `/analysis`, `/planning-setup`, `/ai-planning`, `/shooting-guide`에 page viewed / started / succeeded / failed 이벤트 추가
4. API 실패를 `http_400`, `validation_error`, `auth_error`, `network_error`, `timeout`, `server_error`, `unknown`으로 정규화
5. Sentry scope에 동일한 `projectId`, `flow`, `step`, `apiEndpoint`, `httpStatus`, `requestId` 태그/컨텍스트 추가
6. 대시보드에서는 상세 로그 대신 프로젝트/사용자/단계/에러그룹 기준 집계만 표시

## 현재 계측 커버리지 감사

마이그레이션 전에 각 페이지와 주요 client flow가 실제로 에러/운영 이벤트를 남기는지 먼저 확인한다. 현재 코드 스캔 기준으로는 공통 Sentry wrapper는 존재하지만, 모든 페이지/플로우에서 일관되게 호출되는 상태는 아니다.

현재 확인된 기반:
- `lib/monitoring/sentry.ts`: `captureAppError`, `classifyApiError`, `getErrorStatus` 기반 공통 Sentry wrapper 존재
- `app/global-error.tsx`: root global error를 Sentry로 전송
- `lib/services/planning.ts`: planning service 계열에서 Sentry wrapper 사용 흔적 존재
- `lib/analytics/vercelEvents.ts`: Vercel Analytics custom event wrapper 존재

현재 gap 후보:
- `/analysis`: 일부 polling 실패가 `console.error`에 머무는 흔적이 있어 운영 이벤트/Sentry 연결 여부 재확인 필요
- `/planning-setup`: 제출 실패를 Sentry/운영 이벤트로 남기는지 확인 필요
- `/ai-planning`: PT1 flow는 일부 계측 가능성이 있으나 follow-up/chatbot flow는 누락 가능성이 있어 확인 필요
- `/shooting-guide`: bootstrap/generation 실패 계측은 있을 가능성이 있으나 export/렌더링 실패까지 포함되는지 확인 필요
- `/login`: 로그인 시작/실패/성공 및 OAuth 실패 계측이 없는지 확인 필요
- `/`: 홈 진입, 벤치마크 제출 실패, localStorage 초기화, logout 액션 계측이 없는지 확인 필요
- error boundary: `app/error.tsx`, `app/(shell)/error.tsx`가 `console.error`만 수행하는 경우 Sentry/운영 이벤트와 연결 필요

체크 방식:
- 각 페이지의 page viewed 이벤트 존재 여부 확인
- 각 주요 버튼/submit action의 started/succeeded/failed 이벤트 존재 여부 확인
- catch 블록이 `console.error`로 끝나는지, `captureAppError`와 운영 이벤트를 같이 호출하는지 확인
- 실패 이벤트에 `projectId`, `userEmail`, `flow`, `step`, `apiEndpoint`, `httpStatus`, `errorCategories`가 붙는지 확인
- Sentry 이벤트에도 동일한 `flow`, `step`, `projectId`, `requestId`가 tag/context로 들어가는지 확인

## 페이지별 계측 체크리스트

| 페이지/영역 | 확인할 계측 | 1차 판단 |
| --- | --- | --- |
| `/analysis` | bootstrap, URL submit, polling, result view, tab change | polling 실패가 `console.error`만 남지 않게 보강 |
| `/planning-setup` | page view, prefill parse, answer change, submit started/succeeded/failed, blocked | 400/validation을 UX 개선 후보로 분류 |
| `/ai-planning` PT1 | session started, question viewed, answer submitted, stage advanced, completed | 기존 계측이 있다면 운영 이벤트 필드와 통일 |
| `/ai-planning` chatbot/follow-up | message submitted, response started/succeeded/failed, parse failed, blocked | 누락 가능성이 높으므로 별도 확인 |
| `/shooting-guide` | bootstrap, generation started/succeeded/failed, export clicked/failed | export/렌더링 실패까지 포함 |
| `/login` | login page viewed, login started, oauth callback failed, finalize failed/succeeded | 인증 루프와 returnTo 실패 확인 가능하게 보강 |
| `/` home | home viewed, benchmark submit failed, localStorage reset clicked/failed, logout clicked/failed | 핵심 플로우 전 이탈/초기화 문제 확인 |
| error boundaries | root/shell/global error captured | `console.error`만 남는 boundary는 Sentry + 운영 이벤트 연결 |

## 로깅 보강 원칙

모든 실패 지점은 다음 두 경로를 동시에 고려한다.

1. 운영 이벤트
   - 대시보드 집계와 사용자 진행 상황 판단용
   - `projectId`, `userEmail`, `flow`, `step`, `status`, `errorCategories` 필수

2. Sentry 이벤트
   - 상세 stacktrace와 원인 분석용
   - 운영 이벤트와 같은 `flow`, `step`, `projectId`, `requestId`를 tag/context로 공유

`console.error`는 개발 중 보조 출력으로만 둔다. 사용자 영향이 있는 실패는 반드시 운영 이벤트 또는 Sentry 중 하나 이상에 남기고, 핵심 플로우 실패는 둘 다 남긴다.

## Sentry Webhook 저장 정책

Sentry 대시보드의 webhook 설정에서는 `error`와 `issue`를 켜둘 수 있다. 단, Supabase에 저장할 이벤트는 우리 webhook handler에서 insert 전에 필터링한다.

권장 설정:
- Sentry dashboard: `error` ON
- Sentry dashboard: `issue` ON
- Sentry dashboard: `comment` OFF
- Sentry dashboard: `seer` OFF
- Sentry dashboard: `preprod_artifact` OFF

저장할 이벤트:
- `error.created`: 실제 에러 이벤트 발생
- `issue.created`: 새로운 에러 그룹/문제 유형 생성

저장하지 않을 이벤트:
- `issue.resolved`
- `issue.unresolved`
- `issue.assigned`
- `issue.archived`
- `comment.*`
- `seer.*`
- `preprod_artifact.*`

이유:
- Sentry에서 테스트나 triage를 위해 issue를 resolve/unresolve하면 webhook이 발생한다.
- 이 상태 변경은 실제 사용자에게 새로 발생한 에러가 아니므로 운영 이벤트 raw table에 누적하지 않는다.
- issue 생성 시점은 “새로운 문제 유형 등장”으로 의미가 있으므로 선택적으로 저장한다.

handler 필터링 예시:

```ts
const shouldStore =
  (payload.resource === 'error' && payload.action === 'created') ||
  (payload.resource === 'issue' && payload.action === 'created')

if (!shouldStore) {
  return Response.json({ skipped: true })
}
```

정리하면, Sentry webhook에서 `issue`를 끄는 대신 켜둔 상태로 유지하고, 우리 webhook handler에서 `created` 외 상태 변경을 skip한다. 이렇게 하면 `issue.created`는 대시보드에서 활용할 수 있고, 수동 resolve/unresolve 테스트 노이즈는 Supabase에 쌓이지 않는다.

## 대시보드 기본 뷰

1차 대시보드는 다음 테이블을 정본으로 둔다.

- 최근 운영 이벤트: `createdAt`, `projectId`, `userEmail`, `page`, `flow`, `step`, `status`, `errorCategories`
- 사용자 진행 상황: 사용자별 마지막 성공 단계와 마지막 실패 단계
- 프로젝트 진행 상황: 프로젝트별 analysis → planning setup → ai planning → shooting guide 도달 여부
- 에러 우선순위: error category, affected users, occurrence count, latest seen, related Sentry issue
- 단계별 이탈/실패: flow/step별 started 대비 succeeded/failed/blocked 비율

상세 확인은 Sentry issue permalink와 Vercel deployment/log 링크로 이동한다.

## 대시보드 페이지 구성과 출시 단계

대시보드는 한 번에 모든 화면을 만들지 않고 운영 판단에 필요한 순서대로 확장한다.

UI 기본 방향:
- 다크모드를 기본 UI로 한다.
- 운영툴 성격에 맞게 조밀한 테이블, 상태 배지, 필터 바, 오른쪽 상세 패널 중심으로 구성한다.
- 랜딩 페이지식 큰 카드/히어로 구성은 사용하지 않는다.
- 상세 로그 전문은 화면에 길게 펼치지 않고 Sentry/Vercel 링크로 이동한다.
- 문제 항목은 ViewModel에서 만든 짧은 한국어 문구와 원시 코드 suffix를 함께 보여준다.

### MVP

#### Overview

목적:
- 오늘/최근 7일 기준으로 무엇을 먼저 봐야 하는지 판단한다.

주요 UI:
- 전체 운영 이벤트 수
- 실패 이벤트 수
- 영향받은 사용자 수
- 영향받은 프로젝트 수
- 신규 Sentry issue 수
- 가장 많이 실패한 flow/step
- 최근 심각 이벤트
- 실패 급증 단계
- analysis → planning setup → ai planning → shooting guide 진행률 요약

#### Recent Operational Events

목적:
- `projectId + userEmail` 기준으로 누가 어디까지 진행됐는지 확인한다.

주요 UI:
- 시간
- 사용자 이메일
- 프로젝트 ID
- page / flow / step
- status
- 감지된 문제 목록
- HTTP status
- Sentry 링크
- Vercel 링크

필터:
- 사용자 이메일
- 프로젝트 ID
- flow
- step
- status
- error code
- 기간

#### User / Project Progress

목적:
- 사용자 또는 프로젝트가 제작 플로우 어디에서 멈췄는지 확인한다.

주요 UI:
- 사용자별 마지막 성공 단계
- 사용자별 마지막 실패 단계
- 프로젝트별 현재 단계
- flow progress: analysis → planning setup → ai planning → shooting guide
- 대표 실패 원인

#### Error Priority

목적:
- 무엇을 먼저 고쳐야 하는지 판단한다.

주요 UI:
- 에러 코드
- 표시 문구
- flow / step
- 발생 횟수
- 영향받은 사용자 수
- 영향받은 프로젝트 수
- 첫 발생 / 최근 발생
- 대표 Sentry issue
- severity

기본 정렬:
- affected users desc
- recent increase desc
- severity desc

#### Data Quality / Ingestion Health

목적:
- 대시보드 데이터가 실제로 믿을 수 있는 상태인지 확인한다.

주요 UI:
- Sentry webhook 수신 수
- Supabase insert 성공/실패 수
- skipped webhook 수
- unknown error category 비율
- `projectId`, `userEmail`, `flow`, `step` 누락 비율
- cron cleanup 마지막 실행 시각
- 최근 7일 raw event 용량
- summary table 마지막 갱신 시각

판단 기준:
- 에러 수가 줄어든 것이 실제 개선인지, 계측 누락인지 구분한다.
- webhook handler 또는 cron cleanup 장애를 빠르게 감지한다.

### 2차

#### Flow Drop-off

목적:
- 사용자가 어느 단계에서 다음으로 못 넘어가는지 확인한다.

주요 UI:
- flow별 funnel
- 단계별 started / succeeded / failed / blocked 비율
- 각 단계의 실패 top 3
- 이전 단계 대비 이탈률

활용:
- 기술 에러가 아니라 UX 개선으로 풀어야 하는 구간을 찾는다.

#### UX Blockers

목적:
- 에러로 잡히지 않지만 사용자가 막히는 상황을 확인한다.

대상 예시:
- submit 버튼 비활성 상태에서 오래 머묾
- 필수 입력 누락 반복
- 같은 validation error 반복
- 같은 step에서 새로고침 반복
- started 후 succeeded/failed 없이 세션 종료

활용:
- 400/validation/error가 아닌 사용성 문제를 찾는다.

#### Unknown / Unclassified Errors

목적:
- 아직 분류하지 못한 에러를 줄이고 ViewModel 매핑을 개선한다.

주요 UI:
- raw message
- flow / step
- count
- affected users
- 대표 Sentry issue
- 최근 발생
- 추천 분류 후보

활용:
- `unknown`, `parse_error`, `missing_context`, 뭉개진 `Failed to fetch`류를 실제 운영 판단 가능한 코드로 승격한다.

### 3차

#### Sentry Issues

목적:
- Sentry issue를 운영 이벤트 관점으로 얇게 연결한다.

주요 UI:
- issue title
- issue id
- linked flow / step
- affected users
- count
- first seen / last seen
- status
- permalink

주의:
- stacktrace 상세는 복제하지 않고 Sentry로 이동한다.

#### Deploy Health

목적:
- 특정 배포 이후 문제가 증가했는지 확인한다.

주요 UI:
- deployment / release
- branch
- deployed at
- error count before / after
- 신규 issue 수
- 실패 flow top 3
- Vercel deployment 링크

활용:
- 배포 단위 회귀 여부를 빠르게 판단한다.

## Supabase Free Tier 운영 정책

초기 운영 이벤트 저장소는 Supabase Free tier 사용을 전제로 한다. Free tier에서 병목은 MAU 한도보다 500MB DB 용량과 shared compute 성능이 먼저 올 가능성이 높다.

현재 운영 정책:
- raw 운영 이벤트는 cron function으로 7일마다 정리한다.
- 장기 추세가 필요한 값은 raw event가 아니라 daily summary table에 누적한다.
- Sentry/Vercel 상세 로그 전문은 저장하지 않고 ID/link와 최소 메타데이터만 저장한다.
- request body, response body, stacktrace 전문, 긴 로그 메시지는 Supabase operational event row에 저장하지 않는다.

저장 전략:
- raw table: 최근 7일 상세 이벤트 확인용
- summary table: 일자/flow/step/status/errorCategory/project 기준 장기 집계용. raw event는 `errorCategories` 배열을 가질 수 있으므로 summary 적재 시 코드별로 펼쳐서 집계한다.
- dashboard query: raw 전체 scan이 아니라 최근 이벤트 limit 조회 또는 summary 조회

Free tier 기준 경고선:
- 7일 raw event가 350-400MB에 가까워지면 Pro 전환 또는 보관 정책 재조정 검토
- dashboard 주요 쿼리가 느려지면 summary table 우선 조회로 변경
- DAU 700명 이상 또는 DAU 1,000명 근접 시 실제 row size와 쿼리 성능을 점검

예상 사용 가능 범위:
- DAU 100-300명: 안정권
- DAU 300-700명: 이벤트 row 크기와 인덱스 설계에 따라 가능
- DAU 700명 이상: Free tier 한계 모니터링 필요
- DAU 1,000명 이상: Pro 전환을 진지하게 검토

row 크기 관리 원칙:
- `projectId`, `userEmail`, `page`, `flow`, `step`, `status`, `errorCategories`, `httpStatus`, `requestId`, `sentryIssueId`, `createdAt` 중심으로 저장
- JSONB metadata는 짧은 scalar 값 위주로 제한
- 긴 메시지는 truncate하고 상세는 Sentry/Vercel 링크로 이동
- 인덱스는 조회에 필요한 최소 필드만 둔다.

## 대시보드 데이터 갱신 정책

대시보드는 기본적으로 실시간 관제 화면이 아니라 판단용 운영 화면이다. 따라서 1분 자동 polling을 기본값으로 두지 않고, 사용자가 필요할 때 데이터를 다시 주입받는 방식을 기본으로 한다.

기본 정책:
- 페이지 진입 시 1회 데이터를 조회한다.
- 이후 자동 갱신은 기본 OFF다.
- 사용자가 직접 `정보 주입` 버튼을 눌렀을 때 현재 페이지 데이터를 다시 조회한다.
- 마지막 주입 시각을 표시한다.
- 데이터 조회 중에는 버튼 loading state를 표시한다.

상단 컨트롤:
- `정보 주입` 버튼
- `자동 ON/OFF` 토글

UI 예시:

```txt
[정보 주입] [자동 OFF] 마지막 주입: 14:32:10
```

자동 갱신 정책:
- MVP에서는 자동 갱신 기본값을 OFF로 둔다.
- 자동 ON 상태에서는 1분 또는 5분 주기로 데이터를 다시 조회할 수 있다.
- Supabase Free tier 안정성을 위해 기본 자동 주기는 5분을 우선 검토한다.
- 브라우저 탭이 hidden 상태이면 자동 갱신을 중지한다.
- 대시보드 페이지를 벗어나면 interval을 반드시 정리한다.

페이지별 적용:
- Overview: `정보 주입` 중심
- Recent Operational Events: `정보 주입` 중심, 자동 ON 선택 가능
- User / Project Progress: `정보 주입` 중심
- Error Priority: `정보 주입` 중심
- Data Quality / Ingestion Health: `정보 주입` 중심

이 정책은 Supabase Free tier에서 불필요한 반복 쿼리를 줄이고, 사용자가 실제로 판단이 필요할 때만 최신 데이터를 가져오도록 하기 위한 것이다.

## ViewModel 표시 규칙

운영 이벤트의 원시 필드와 화면 표시 문구는 분리한다. 대시보드 UI는 원시 `errorCategories`, `httpStatus`, `step`, `flow` 값을 직접 문자열로 보여주지 않고, ViewModel에서 사람이 읽기 쉬운 문제 항목으로 변환한다.

예상 위치:
- `features/operationalDashboard/lib/createOperationalEventViewModel.ts`
- `features/operationalDashboard/types/viewModel.ts`

기본 원칙:
- 하나의 운영 이벤트는 0개 이상의 표시 문제 항목으로 변환될 수 있다.
- `timeout`과 `http_400`처럼 여러 문제가 동시에 감지되면 각각 별도 줄로 보여준다.
- 화면 문구는 원인 판단을 돕는 짧은 한국어 설명과 원시 코드 suffix를 함께 포함한다.
- 원시 코드는 필터/집계/디버깅 기준으로 유지한다.

표시 모델 예시:

```ts
type OperationalIssueViewItem = {
  label: string
  code: string
  severity: 'info' | 'warning' | 'error' | 'fatal'
}
```

매핑 예시:

```ts
[
  {
    label: '분석 결과 로딩에서 시간초과',
    code: 'timeout',
    severity: 'error',
  },
  {
    label: '분석 결과 로딩에서 400 에러 발생',
    code: 'http_400',
    severity: 'warning',
  },
]
```

화면 표시 예시:

```txt
분석 결과 로딩에서 시간초과 (timeout)
분석 결과 로딩에서 400 에러 발생 (http_400)
```

단계명 매핑은 ViewModel 내부에서 관리한다.

```ts
const stepLabels = {
  bootstrap: '초기 데이터 로딩',
  reference_url: '레퍼런스 URL 제출',
  result_view: '분석 결과 로딩',
  planning_setup_submit: '기획 입력 제출',
  ai_planning_answer: 'AI 기획 답변 제출',
  shooting_guide_generation: '촬영 가이드 생성',
}
```

에러 코드 매핑 초안:

```ts
const issueLabelByCode = {
  timeout: (stepLabel: string) => `${stepLabel}에서 시간초과`,
  http_400: (stepLabel: string) => `${stepLabel}에서 400 에러 발생`,
  validation_error: (stepLabel: string) => `${stepLabel}에서 입력값 검증 실패`,
  auth_error: (stepLabel: string) => `${stepLabel}에서 인증 오류 발생`,
  network_error: (stepLabel: string) => `${stepLabel}에서 네트워크 요청 실패`,
  server_error: (stepLabel: string) => `${stepLabel}에서 서버 오류 발생`,
  unknown: (stepLabel: string) => `${stepLabel}에서 알 수 없는 오류 발생`,
}
```

감지 흐름:
- 미리 정의한 문제 조건에 감지되지 않고 정상 완료되면 `status=succeeded`, `errorCategories=[]`, 화면 상태는 `ok`로 처리한다.
- `timeout`, `http_400`, `http_500`, `network_error`처럼 하나 이상 감지되면 감지된 모든 코드를 `errorCategories`에 넣고, ViewModel에서 각각 별도 표시 항목으로 펼친다.
- `httpStatus`와 `errorCategories`가 함께 존재할 경우 둘 다 검사한다. 예를 들어 `errorCategories=['timeout']`, `httpStatus=400`이면 `timeout` 항목과 `http_400` 항목을 모두 생성한다.
- 단, `errorCategories`에 `http_400`이 이미 있고 `httpStatus=400`처럼 같은 의미가 중복될 때는 하나만 표시한다.
