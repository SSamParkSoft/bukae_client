# 계정탈퇴·요금제 진입·구형 촬영가이드 복구 설계

## 목표

설정 모달에 실제 회원탈퇴 흐름을 추가하고, 프로필 메뉴와 `/pricing`의 요금제 진입 경험을 정리하며, 과거 프로젝트의 만료된 Supabase reference capture URL을 안전하게 복구한다. 동시에 Frontend E2E를 개발 서버 포트에서 격리하고 구독·크레딧 로딩 중 레이아웃 이동을 제거한다.

이 문서는 승인된 제품·계약 설계다. 실제 구현 순서와 파일별 작업은 별도 구현 계획에서 정의한다.

## 승인된 사용자 경험

### 프로필 메뉴와 요금제 진입

프로필 드롭다운 순서는 다음으로 고정한다.

1. `내 프로젝트`
2. `업그레이드`
3. `설정`
4. `로그아웃`

`업그레이드`는 Beta와 Pro 사용자 모두에게 표시하고 `/pricing`으로 이동한다. Pro 사용자도 같은 메뉴명을 사용하며, `/pricing`의 Pro 카드가 `이용 중` 상태를 보여준다.

설정의 `구독 및 크레딧` 탭에는 `/pricing`으로 가는 중복 CTA를 두지 않는다. 요금제 탐색의 기본 진입점은 프로필 드롭다운의 `업그레이드`다.

`/pricing`의 `돌아가기`는 `/projects`가 아니라 홈 `/`로 이동한다.

### Pricing 카드

- 현재 이용 중인 Beta 또는 Pro 카드는 `이용 중`으로 표시한다.
- 실제 결제 기능은 운영 구매 flag와 payment adapter가 준비되기 전까지 활성화하지 않는다.
- 크레딧 충전 카드는 다시 표시하되 실제 구매 액션은 만들지 않는다.
  - Beta: `Pro 전용`
  - Pro: `충전 준비 중`
- Top-up API와 결제 수명주기가 완성될 때까지 충전 버튼은 제공하지 않는다.

### 회원탈퇴 UI

설정의 `계정` 탭 하단에 별도 위험 영역과 `회원탈퇴` 액션을 둔다.

`회원탈퇴`를 누르면 Bukae 자체 확인 모달을 표시한다. Google 재인증이나 별도 본인인증은 요구하지 않는다. 모달은 다음 내용을 명확히 알린다.

- 프로젝트와 생성 결과는 삭제되며 복구할 수 없다.
- 남은 크레딧은 사용할 수 없고 현금으로 환급되지 않는다.
- 법령상 보존해야 하는 결제·환불 기록은 개인정보와 분리해 보존한다.
- 차단 상태가 있으면 먼저 해당 상태를 정리해야 한다.

모달을 열면 탈퇴 사전 점검을 조회한다. 차단 사유가 있으면 구체적인 항목을 표시하고 최종 탈퇴 버튼을 비활성화한다. 가능한 상태에서는 `취소`와 destructive `회원탈퇴` 버튼을 제공한다. 중복 제출을 막고, 성공하면 인증 상태와 사용자별 query cache를 모두 제거한 뒤 홈 `/`로 이동한다.

## 회원탈퇴 서버 계약

### API

#### `GET /api/v1/users/me/withdrawal-check`

확인 모달에 필요한 서버 권위 사전 점검을 반환한다.

```json
{
  "allowed": false,
  "blockers": [
    {
      "code": "ACTIVE_SUBSCRIPTION",
      "message": "이용 중인 구독을 먼저 정리해 주세요."
    }
  ]
}
```

응답은 내부 식별자나 다른 사용자의 상태를 노출하지 않는다.

#### `DELETE /api/v1/users/me`

별도 body나 재인증 토큰 없이 현재 인증 사용자의 탈퇴를 요청한다. 사전 점검 결과를 신뢰하지 않고 사용자 행을 잠근 뒤 모든 조건을 다시 검사한다.

- 성공: `204 No Content`
- 차단: `409 ACCOUNT_WITHDRAWAL_BLOCKED`와 최신 blocker 목록
- 이미 탈퇴했거나 인증이 무효해진 사용자: 일반 인증 실패 계약 사용

### 차단 조건

다음 중 하나라도 존재하면 탈퇴하지 않는다.

- 구독: `ACTIVE`, `CANCEL_SCHEDULED`
- 구독·결제·Top-up 환불: `REFUND_PENDING`, `REVIEW_REQUIRED`
- 미확정 결제: `CREATED` 및 향후 PG의 `PENDING`, `UNKNOWN`
- 프로젝트: `COMPLETED`, `FAILED`, `CANCELLED`가 아닌 상태
- 크레딧 예약: `RESERVED`, `PARTIALLY_SETTLED`

탈퇴 직전 같은 트랜잭션 경계에서 상태를 다시 검사한다. 늦게 도착한 Temporal callback이나 내부 worker 결과는 `WITHDRAWN` 사용자의 프로젝트와 크레딧을 되살리지 못하도록 fencing한다.

### 상태 변경과 세션 폐기

사용자 행은 hard delete하지 않는다. 탈퇴 트랜잭션은 다음을 수행한다.

1. 사용자 상태를 `WITHDRAWN`으로 변경한다.
2. `withdrawn_at`, `access_revoked_at`을 기록한다.
3. 모든 refresh token family를 폐기한다.
4. email, name, profile image, provider identity 원문을 비식별화한다.
5. identity tombstone을 기록한다.
6. 사용 가능한 크레딧을 0으로 종료하되 회계·감사용 원장은 보존한다.
7. 프로젝트·생성 결과·Storage 정리를 위한 멱등 cleanup 작업을 생성한다.

현재 access JWT converter는 DB의 사용자 상태를 확인하지 않고 토큰을 `ACTIVE`로 간주한다. 탈퇴 후 최대 1시간 동안 기존 토큰이 살아남는 문제를 막기 위해, 인증 요청마다 최소한의 사용자 상태와 `access_revoked_at`을 확인한다. 탈퇴 사용자는 즉시 거부하며 이 경로에는 지연 캐시를 사용하지 않는다.

### 비식별화와 보존

`users.id`는 결제·환불 감사 FK를 유지하기 위해 보존한다. 사용자 표시정보와 OAuth 원문은 제거하고, 법적 보존 대상은 일반 서비스 데이터와 분리된 접근 경계에서 최소 정보로 유지한다.

프로젝트 콘텐츠, 생성 결과, Supabase Storage 파일과 비법정 사용자 데이터는 withdrawal cleanup 작업이 삭제한다. 외부 Storage 삭제 실패는 작업 상태로 남겨 멱등 재시도한다. 탈퇴 API 성공 후 계정을 자동 복구하지 않는다.

전자상거래 거래기록은 법정 기간 동안 보존하되 탈퇴한 사용자의 일반 서비스 데이터와 섞어 사용하지 않는다. 실제 보존기간과 개인정보처리방침 문구는 출시 전 법무·운영 정책과 최종 대조한다.

### 재가입과 Beta 중복 지급 방지

hard delete 후 같은 이메일로 반복 가입하는 방식의 무료 크레딧 악용을 허용하지 않는다.

- `provider + Google subject`를 서버 비밀키로 HMAC 처리해 identity tombstone에 저장한다.
- 원본 Google subject와 이메일은 tombstone에 저장하지 않는다.
- OAuth 신규 가입 전에 같은 identity hash의 탈퇴 이력을 확인한다.
- 동일 Google 계정의 재가입은 허용한다.
- 재가입은 새 계정으로 시작하며 이전 프로젝트·크레딧을 복구하지 않는다.
- tombstone이 있으면 Beta 초기 지급을 건너뛴다.
- 서로 다른 Google 계정을 여러 개 만드는 행위는 현재 OAuth 정보만으로 완전히 막을 수 없으며 이번 범위에서 제외한다.

### DB 변경

운영 DDL은 additive migration으로 제공한다.

- `users.withdrawn_at`
- `users.anonymized_at`
- `users.access_revoked_at`
- `account_identity_tombstones`
  - provider
  - provider subject HMAC
  - 과거 사용자 참조 또는 감사 식별자
  - Beta 지급 이력
  - 정책상 retention metadata
  - provider와 hash의 unique constraint
- withdrawal cleanup/outbox 상태 저장소
  - 멱등키
  - 정리 상태
  - 재시도 횟수와 마지막 오류
  - 생성·완료 시각

DDL 적용 전 운영 `users`, `projects`, `refresh_tokens`, billing, credit 관련 FK와 JSONB 내 개인정보 분포를 read-only로 확인한다. 적용 후에는 `ddl-auto=validate`로만 기동한다.

### 향후 PG 연결

PG는 회원탈퇴 확인 UI를 결정하지 않는다. 실제 PG 도입 후에는 같은 withdrawal orchestration에 다음 작업을 추가한다.

- 자동결제 중지
- 빌링키 삭제
- 진행 중 결제·환불 상태 재확인
- provider webhook과 reconciliation

PG 호출은 DB 트랜잭션 안에서 수행하지 않는다. withdrawal intent/outbox와 provider idempotency key를 사용하고, timeout이나 `UNKNOWN`은 자동 성공 처리하지 않고 `PAYMENT_REVIEW_REQUIRED` blocker로 남긴다.

## 구형 reference capture 복구

### 원인

2026년 6월 26일 초기 reference capture 결과는 짧은 TTL의 `image_url`만 저장했다. 6월 30일부터 안정적인 `image_path`가 추가됐다. 현재 Backend hydrator는 `image_path`가 있을 때만 URL을 재발급하므로, 초기 프로젝트는 만료된 URL이 그대로 반환되어 Supabase GET `400`이 발생한다.

Storage object naming 변경이나 Frontend filename 생성이 직접 원인이라는 증거는 없다. Frontend는 API의 capture 배열을 그대로 사용하며 파일명을 추정하지 않는다.

### Backend read-time 호환

1. `image_path`가 있으면 기존 경로를 우선한다.
2. `image_path`가 없고 `image_url`만 있으면 URL에서 object path를 추출한다.
3. configured Supabase host와 bucket인지 검증한다.
4. `/storage/v1/object/sign/{bucket}/{objectPath}` 형태만 허용한다.
5. query token과 fragment를 버리고 percent decode는 한 번만 수행한다.
6. 외부 host, 다른 bucket, `..`, malformed URL을 거부한다.
7. scene 번호나 capture index로 새 파일명을 만들지 않는다.
8. 추출된 실제 object path를 그대로 새 signed URL로 교체한다.
9. 복구할 수 없는 URL은 만료 URL을 다시 노출하지 않고 이미지 없음으로 처리한다.

JSONB schema migration이나 일괄 backfill은 필요하지 않다. 실제 object 자체가 없을 때만 별도 targeted 조사 대상으로 남긴다.

### Frontend fallback

Frontend mapper는 API의 `reference_captures[].image_url`만 사용하고 `image_path`로 URL을 만들지 않는다. 개별 이미지 로딩이 실패하면 broken image를 계속 보여주지 않고 해당 capture를 숨기거나 동일 크기의 실패 안내를 표시한다. 나머지 capture와 scene은 계속 사용할 수 있어야 한다.

## 구독·크레딧 로딩 레이아웃

`구독 및 크레딧` eyebrow와 제목은 pending, success, error 상태에서 같은 위치에 항상 렌더링한다.

제목 아래 본문만 상태에 따라 바뀐다.

- pending: 실제 카드와 같은 높이·간격·border·radius를 가진 skeleton 2개
- success: 구독 카드와 크레딧 카드
- error: 같은 본문 위치의 retry card

loading 영역에는 명확한 `aria-label`과 `aria-busy`를 제공한다. 테스트는 pending 상태에서 제목이 즉시 보이고 응답 후 skeleton만 실제 카드로 교체되는지 검증한다.

## Frontend E2E 포트 격리

Mock 기반 Playwright E2E는 개발 서버 포트 `3002`를 사용하거나 종료해서는 안 된다.

고정 계약:

- Analyze E2E 기본 포트: `3302`
- Mock API 기본 포트: `4410`
- Analyze origin: `http://localhost:3302`
- Mock API origin: `http://127.0.0.1:4410`
- `reuseExistingServer: false`
- Analyze E2E port가 `3002`면 설정 단계에서 즉시 실패
- Mock API의 허용 origin도 동일 E2E 설정에서 파생
- clipboard permission 등 테스트 내부 origin 하드코딩 제거

E2E는 Playwright가 시작한 `3302`, `4410` child process만 정리한다. 검증 전후 `lsof -nP -iTCP:3002 -sTCP:LISTEN`으로 기존 개발 서버 PID가 변하지 않았음을 확인한다.

## 오류 처리

- withdrawal check 실패: 계정 탭 안에서 재시도 제공, 탈퇴 버튼 비활성화
- withdrawal 경합으로 `409`: 최신 blocker 목록으로 모달 갱신
- cleanup 실패: 사용자 접근은 계속 차단하고 운영 재시도 대상으로 기록
- OAuth tombstone 조회 실패: Beta 지급이나 신규 가입을 fail-open하지 않음
- signed URL 복구 실패: 만료 URL을 반환하지 않고 해당 capture만 unavailable 처리
- credit account 조회 실패: 제목은 유지하고 본문에 retry card 표시

## 검증 계약

### Backend

- withdrawal blocker 상태별 unit test
- 사용자 행 lock과 최종 재검사 concurrency test
- refresh session 전체 폐기 test
- 탈퇴 후 기존 access JWT 거부 test
- 개인정보 비식별화와 결제기록 보존 test
- cleanup outbox 멱등·재시도 test
- 동일 Google identity 재가입 허용 및 Beta 미지급 test
- 다른 identity의 정상 Beta 최초 지급 regression test
- legacy URL-only capture 재서명 test
- wrong host, bucket, traversal, double encoding 거부 test
- generation과 history API projection test
- PostgreSQL migration integration test

### Frontend

- 프로필 메뉴 순서와 전 사용자 `업그레이드` 노출 test
- `/pricing` back route와 Beta/Pro `이용 중` 상태 test
- Top-up 정보 카드의 Beta/Pro 문구 test
- 회원탈퇴 check, blocker, confirm, `409`, success test
- 탈퇴 성공 후 auth와 사용자별 query cache 제거 test
- pending 상태 제목 고정과 skeleton 2개 test
- reference capture 개별 onError fallback test
- typecheck, lint, Vitest
- `pnpm --filter bukae_analyze exec next build --webpack`

### E2E

- 프로필 메뉴 `업그레이드` → `/pricing`
- `/pricing` → 홈
- Beta/Pro 현재 플랜과 Top-up 정보 카드
- 계정 탭 → 탈퇴 모달 → blocker/성공 흐름
- 로딩 중 제목 선노출 → skeleton 교체
- 과거 프로젝트 reference capture 표시
- 테스트 전후 포트 `3002` PID 불변

## 출시 순서

1. 운영 FK·PII read-only 점검
2. additive withdrawal DDL 적용
3. Backend를 withdrawal feature flag off 상태로 배포
4. `ddl-auto=validate`, blocker shadow check, JWT 거부, legacy capture 재발급 검증
5. Frontend 배포 및 E2E 격리 검증
6. 프로필 CTA, Pricing, skeleton, capture production smoke
7. 내부 테스트 계정으로 withdrawal cleanup canary
8. cleanup·409·재가입·Beta 지급 지표 확인 후 기능 활성화

비식별화가 완료된 계정은 자동 rollback하지 않는다. 문제가 생기면 feature flag를 끄고 신규 탈퇴를 중단하되 이미 처리된 계정은 감사된 수동 절차만 허용한다.

## 범위 제외

- 실제 PG 결제와 빌링키 연동
- Top-up 실제 구매
- Google 재인증 또는 휴대폰 본인인증
- 서로 다른 Google 계정을 이용한 다중 계정 방지
- 모바일 설정 UI
- 진행 중 프로젝트 재진입
- 파일명을 추정하는 reference capture backfill

## 결정 근거

- 회원탈퇴 화면은 단순하게 유지하고 위험한 상태 검증과 데이터 정리는 서버가 책임진다.
- 사용자 hard delete는 FK·감사기록을 깨뜨리고 무료 Beta 반복 가입을 허용하므로 사용하지 않는다.
- 요금제 탐색은 프로필 메뉴 한 곳에 두고 설정 탭의 중복 CTA를 제거한다.
- 미구현 Top-up은 구매 가능한 것처럼 보이지 않되 상품 존재와 Pro 전용 정책은 알 수 있게 한다.
- 만료되는 signed URL은 데이터 정본이 아니며 안정적인 object path를 이용해 read-time에 재발급한다.
- Mock E2E는 개발 서버와 완전히 분리해 테스트가 개발 작업을 중단시키지 않게 한다.
