# Error Logging Architecture

이 문서는 `bukae_analyze` 앱의 에러 체크/로깅 구조를 정리한다.
목표는 각 기능의 운영 체크포인트에서 발생한 실패를 운영자가 빠르게 분류하고, ops 대시보드/Sentry/Vercel 로그를 같은 기준으로 추적할 수 있게 하는 것이다.

## 목표

- 실패 이벤트가 `unknown`만 남지 않게 한다.
- 운영자가 실패 1건을 보고 다음 중 하나로 빠르게 분류할 수 있게 한다.
  - 사용자 입력/상태 문제
  - 인증/권한 문제
  - API 4xx/5xx 문제
  - 네트워크 문제
  - 프론트 예외
  - 결과 누락 또는 mapper/validation 문제
- 기능이 늘어나도 같은 방식으로 진단 필드를 남긴다.
- Sentry issue, Supabase `ops_events`, Vercel Runtime Logs를 `traceId`로 연결할 수 있게 한다.

## 현재 레이어

### 1. 에러 탐지 레이어

각 기능의 운영 체크포인트에 있는 `catch` 지점이 에러 탐지 레이어다.

예:

- `planning_setup_submit`
- `pt1_answer_save`
- `chatbot_answer_submit`
- `planning_finalize_wait`
- `generation_start`
- `generation_polling`
- `analysis_polling`

탐지 레이어는 에러를 직접 분류하지 않는다. 대신 공통 reporter에 넘긴다.

```ts
const diagnostic = reportOperationalError(error, {
  eventName: 'planning_setup_submit_failed',
  appErrorContext: 'planning_setup_submit',
  projectId,
  feature: 'planning_setup',
  checkPoint: 'planning_setup_submit',
  traceId,
  opsProperties: {
    endpointGroup: 'project_intake',
  },
})
```

### 2. 에러 분류/매핑 레이어

위치:

- `lib/errors/appError.ts`
- `lib/monitoring/operationalError.ts`

`resolveAppError()`가 앱 기준 에러 타입을 만든다.

- `auth_expired`
- `forbidden`
- `invalid_project_state`
- `missing_result`
- `server_error`
- `network_error`
- `timeout_error`
- `unknown`

`resolveOperationalError()`가 앱 에러 타입을 운영용 카테고리로 매핑한다.

- `auth_error`
- `permission_error`
- `project_state_error`
- `server_error`
- `network_error`
- `timeout_error`
- `missing_result`
- `unknown`

운영용 진단 결과는 다음 필드를 가진다.

```ts
{
  errorCategory,
  appErrorKind,
  appErrorContext,
  status,
  retryable,
  title,
  userMessage,
  errorName,
}
```

### 3. 전송 레이어

위치:

- `lib/monitoring/clientOperationalReporter.ts`
- `lib/analytics/vercelEvents.ts`
- `lib/monitoring/sentry.ts`

`reportOperationalError()`는 다음 역할을 한다.

- `resolveOperationalError()`로 에러를 구조화한다.
- ops 이벤트 payload에 공통 진단 필드를 붙인다.
- 옵션이 있으면 같은 진단 정보를 Sentry tag/context에도 붙인다.
- 호출부에는 `OperationalErrorDiagnostic`을 반환해서 사용자 메시지 표시에도 재사용하게 한다.

현재 `planning_setup` 기능의 `planning_setup_submit` 체크포인트에서는 서비스 레이어가 이미 Sentry capture를 수행하므로, UI catch 지점에서는 ops 이벤트 중심으로 reporter를 사용한다. 중복 Sentry issue를 만들지 않기 위해서다.

## 필수 필드

실패 이벤트에는 가능한 한 다음 필드를 남긴다.

| 필드 | 설명 |
| --- | --- |
| `eventName` | ops 이벤트 이름. 예: `planning_setup_submit_failed` |
| `projectId` | 프로젝트 식별자 |
| `feature` | 기능 단위. 예: `planning_setup`, `ai_planning`, `generation` |
| `checkPoint` | 실제 체크 지점. 예: `planning_setup_submit` |
| `flow` | 기존 ops 호환 필드. `feature`와 같은 값을 남긴다. |
| `step` | 기존 ops 호환 필드. `checkPoint`와 같은 값을 남긴다. |
| `traceId` | ops/Sentry/Vercel 로그 연결용 ID |
| `errorCategory` | 운영용 에러 분류 |
| `appErrorKind` | 앱 내부 에러 타입 |
| `appErrorContext` | 에러가 발생한 앱 문맥 |
| `status` | HTTP status. 없으면 `null` |
| `retryable` | 사용자 재시도 또는 자동 재시도 가능 여부 |
| `userMessage` | 사용자에게 보여준 메시지 |
| `endpointGroup` | API 그룹. 예: `project_intake`, `planning_messages` |

## 더 자세히 로깅하고 싶을 때

기능/체크포인트별 추가 정보는 `opsProperties`에 넣는다.

```ts
reportOperationalError(error, {
  eventName: 'planning_setup_submit_failed',
  appErrorContext: 'planning_setup_submit',
  projectId,
  feature: 'planning_setup',
  checkPoint: 'planning_setup_submit',
  traceId,
  opsProperties: {
    endpointGroup: 'project_intake',
    submitSource: 'next_button',
    answersCount,
    hasRequiredAnswers,
  },
})
```

Sentry에도 자세한 정보를 붙이고 싶으면 `sentry.context`와 `sentry.tags`를 사용한다.

```ts
reportOperationalError(error, {
  eventName: 'planning_setup_submit_failed',
  appErrorContext: 'planning_setup_submit',
  projectId,
  feature: 'planning_setup',
  checkPoint: 'planning_setup_submit',
  traceId,
  sentry: {
    flow: 'intake',
    operation: 'submit_intake',
    tags: {
      endpoint_group: 'project_intake',
    },
    context: {
      planning_setup: {
        has_required_answers: hasRequiredAnswers,
        answers_count: answersCount,
      },
    },
  },
})
```

## 로깅 금지/주의 데이터

다음 값은 ops/Sentry에 그대로 남기지 않는다.

- access token, refresh token, cookie
- 사용자의 긴 자유 입력 원문
- 프롬프트 전문
- API raw response body 전문
- 개인정보가 포함될 수 있는 URL query 전체
- 업로드 파일 내용

필요한 경우 boolean, count, enum, 짧은 code 값으로 축약한다.

예:

- `hasBrandConcept: true`
- `answersCount: 5`
- `apiErrorCode: 'PROJECT_STATE_INVALID'`
- `bodyPreview: '[redacted]'`

## 기능 체크 마이그레이션 규칙

새 기능 또는 새 운영 체크포인트에 실패 로깅을 추가할 때는 다음 순서를 따른다.

1. `lib/errors/appError.ts`에 적절한 `AppErrorContext`가 있는지 확인한다.
2. 없으면 context를 추가한다.
3. 기능명 `feature`와 체크 지점 `checkPoint`를 정한다.
4. catch 지점에서 `traceId`를 생성한다.
5. 실패 시 `reportOperationalError()`를 호출한다.
6. 기능/체크포인트 고유 진단값은 `opsProperties`에 넣는다.
7. Sentry 중복 capture 여부를 확인한다.
8. 사용자에게 보여줄 메시지는 reporter가 반환한 `diagnostic.userMessage`를 사용한다.

## Sentry 중복 capture 기준

같은 에러를 서비스 레이어와 UI 레이어에서 모두 Sentry에 보내면 issue가 중복될 수 있다.

기준:

- API/service 함수 내부에서 이미 `captureAppError()`를 호출한다면 UI catch에서는 ops 이벤트만 남긴다.
- UI 이벤트 핸들러 내부에서만 발생한 예외라면 `reportOperationalError()`의 `sentry` 옵션을 켠다.
- Error Boundary 또는 global error에서 잡히는 렌더링 예외는 기존 Sentry boundary capture를 우선한다.

## 현재 적용 상태

적용됨:

- `planning_setup_submit`
- `pt1_answer_save`
- `chatbot_answer_submit`
- `planning_finalize_wait`
- `benchmark_url_submit`
- `analysis_bootstrap`
- `analysis_polling`
- `generation_start`
- `generation_bootstrap`
- `generation_polling`
- `mobile_url_share`
- `oauth_finalize`
- `auth_session`
- `logout`
- `ops_event_collector`

다음 적용 후보:

- 신규 기능의 운영 체크포인트
