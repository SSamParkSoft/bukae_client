# 레퍼런스 분석 시작 응답 entitlement 필드 Zod 설계

## 목표

POST `/api/v1/reference-analyses`의 시작 응답에 포함된 `promptUnlocked`와 `reportUnlocked`를 Frontend가 엄격하게 검증한다. GET polling 응답의 기존 `reference-analysis-response.v2` strict 계약과 사용자 UI 동작은 유지한다.

이 문서는 설계만 정의하며 제품 코드, API 서버, DB, 배포, 트래픽을 변경하지 않는다.

## 현재 근거

- `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/referenceIntelligence.ts:41-52`의 `createReferenceAnalysis`가 POST 응답을 `ReferenceAnalysisStatusResponseSchema.parse()`로 파싱한다.
- `/Users/phw/bukae_client/apps/bukae_analyze/lib/types/api/referenceIntelligence.ts:171-186`의 `ReferenceAnalysisResponseSchema`는 기존 14개 envelope 필드만 정의하고 `.strict()`를 적용한다.
- `ReferenceAnalysisStatusResponseSchema`는 같은 파일 `:229`에서 위 schema의 alias다. 따라서 POST와 GET이 같은 payload 계약을 공유한다.
- `ReferenceArtifactUnlockResponseSchema`의 `promptUnlocked/reportUnlocked`는 같은 파일 `:232-242`에 있지만 unlock 응답 전용이다.
- 실제 POST 오류는 두 필드가 strict status schema의 unrecognized top-level keys로 거절되면서 발생한다.

## Brainstorming 결정 기록

### 대안 A — 기존 공통 schema에 두 필드를 optional로 추가

채택하지 않는다. 운영 GET와 POST 모두 두 필드가 계약에 포함되므로 optional로 만들 이유가 없다. optional은 필드 누락을 통과시켜 실제 계약을 약화한다.

### 대안 B — `.strict()` 제거 또는 `passthrough()` 적용

채택하지 않는다. API 오탈자와 예기치 않은 필드를 숨기고 현재 V2 fail-closed 검증 원칙을 훼손한다.

### 대안 C — POST 전용 strict schema/type 추가

채택하지 않는다. 운영 GET 응답에도 두 필드가 포함되므로 POST와 GET을 서로 다른 envelope로 나누면 실제 공통 계약을 잘못 표현한다.

### 대안 D — 공통 strict schema에 두 required boolean 추가

채택한다. POST와 GET이 동일한 V2 envelope을 사용하므로 공통 `ReferenceAnalysisResponseSchema`에 두 필드를 required boolean으로 추가한다. 기존 service adapter parse 경로를 유지하고 변경 파일을 2개로 제한한다.

## 확정 계약

### POST 시작 응답

Endpoint는 `/api/v1/reference-analyses`이며 request body와 idempotency 동작은 변경하지 않는다. 응답은 기존 `reference-analysis-response.v2` envelope의 14개 필드에 다음 두 필드를 추가한 closed object다.

- `schemaVersion`: `reference-analysis-response.v2`
- `referenceAnalysisId`, `sourceId`: UUID string
- `sourceUrl`: URL string
- `platform`: 기존 `INSTAGRAM | YOUTUBE | TIKTOK`
- `platformVideoId`: non-empty string
- `durationSec`, `title`, `memo`, `status`, `failure`, `createdAt`, `updatedAt`, `result`: 기존 start/status 계약 유지
- `promptUnlocked`: boolean, required, nullable 금지
- `reportUnlocked`: boolean, required, nullable 금지
- unknown key: 거부

기존 lifecycle, duration matrix, result/failure terminality, failure code와 retryability 검증은 POST와 GET 모두 동일하게 유지한다. `createReferenceAnalysis`와 `getReferenceAnalysis`는 공통 schema/type을 그대로 사용하고, 반환값에서 기존 `referenceAnalysisId`를 계속 소비한다. UI가 두 entitlement 값을 새로 표시하거나 unlock 흐름을 변경하지 않는다.

### GET polling 응답

GET `/api/v1/reference-analyses/{referenceAnalysisId}`도 POST와 동일한 16개 field의 `ReferenceAnalysisResponseSchema`와 `ReferenceAnalysisStatusResponseSchema`를 사용한다. `promptUnlocked/reportUnlocked`는 required boolean이며, 기존 polling, mapper, status/error UI는 변경하지 않는다.

### Unlock 응답

`ReferenceArtifactUnlockResponseSchema`의 9개 closed field 계약은 이번 설계에서 변경하지 않는다. 시작 응답 schema와 unlock 응답 schema를 합치지 않는다.

## 데이터 흐름

`ReferenceSubmissionForm` → `useReferenceSubmission.submit` → `createReferenceAnalysis` → 공통 strict parse → `referenceAnalysisId`로 `/reference` 이동. Parse가 성공하면 기존 제출 흐름을 유지하고, 실패하면 기존 오류 표시를 유지한다. GET polling도 동일한 공통 schema와 기존 adapter 경로를 사용한다.

## 최소 변경 범위

구현 승인 후 변경 가능한 파일은 정확히 다음 2개다.

1. `/Users/phw/bukae_client/apps/bukae_analyze/lib/types/api/referenceIntelligence.ts`
   - 공통 response schema/type에 두 required boolean을 추가한다.
   - 기존 GET status schema alias와 unlock schema는 보존한다.
2. `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/referenceIntelligence.test.ts`
   - 동일한 두 필드를 포함한 POST/GET synthetic inline fixture와 strict 회귀를 추가한다.

service adapter는 기존 공통 schema parse를 유지하며, 별도 JSON fixture, UI, hook, mapper, API endpoint, domain type, Backend/AI, DB, 환경 변수, 의존성 파일은 변경하지 않는다.

## TDD 승인 기준

- RED: POST mock response에 `promptUnlocked/reportUnlocked`를 포함하고 기존 공통 schema가 실패하는 회귀를 재현한다.
- GREEN: 공통 schema에 두 required boolean을 적용한 뒤 POST와 GET response가 모두 parse되고 response fields가 보존된다.
- GET 보존: `METADATA_PENDING`의 `durationSec:null`과 두 entitlement boolean이 함께 parse된다.
- Strictness: 누락/null/wrong-type/unknown key는 거부된다.
- UI 불변: `ReferenceSubmissionForm`, `ReferenceSubmissionModal`, polling hook 파일이 변경 대상이 아니며 기존 submit/error 경로가 유지된다.

## 검증

Focused Vitest:

```sh
pnpm exec vitest run lib/services/referenceIntelligence.test.ts
```

Final gates after implementation approval:

```sh
pnpm typecheck
pnpm lint
pnpm exec next build --webpack
git diff --check
```

기대 결과는 POST·GET 공통 shape parse, duration nullability, strict rejection 모두 통과이며, typecheck/lint/Webpack/diff-check가 성공하는 것이다. 이 설계 단계에서는 제품 테스트를 실행하거나 제품 파일을 수정하지 않는다.

## Self-review

- Placeholder scan: PASS — TODO, 임시 endpoint, 미정 field가 없다.
- Contract scan: PASS — POST·GET 공통 16개 field 계약과 unlock 9개 field 계약을 분리했다.
- Strictness scan: PASS — `.strict()` 제거, `passthrough`, optional entitlement field를 선택하지 않았다.
- Scope scan: PASS — 구현 파일 2개로 고정했고 service adapter, UI/hook/mapper/fixture 파일을 제외했다.
- TDD scan: PASS — 실제 POST shape RED/GREEN, GET shape 보존, unknown/null rejection을 명시했다.
- Ambiguity scan: PASS — 두 필드는 POST·GET 공통이며 UI unlock 표시를 추가하지 않는다고 명시했다.
