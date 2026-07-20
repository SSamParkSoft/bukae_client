# Bukae 요금제·결제 수명주기 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 실제 PG 연동 전에는 수동 결제 어댑터로 결제 완료 상태를 재현하고, `/pricing`의 Pro 구매부터 구독·청구서·환불·해지·크레딧 충전·회원탈퇴까지 서버가 일관되게 처리하도록 만든다.

**Architecture:** 클라이언트는 상품 코드와 멱등키만 제출하고, 상품 가격·권한·크레딧·환불 가능 금액은 서버 카탈로그와 상태 머신이 결정한다. 결제 모듈은 `PaymentPort` 뒤에 두며 현재는 `ManualPaymentAdapter`로 완료 상태를 재현하고, 사업자 등록 후 같은 계약에 실제 PG 어댑터와 웹훅을 교체한다.

**Tech Stack:** Spring Boot/Java 21, JPA/PostgreSQL, existing credit ledger and subscription services, Next.js/React/TypeScript, TanStack Query, Zod.

## Global Constraints

- 요금 정책의 기준 문서는 `/Users/phw/bukae-credit-policy-v1-final.md`다.
- Beta는 계정당 1회 3,000크레딧, Pro는 월 13,800원/월 7,000크레딧, 6개월 41,400원/월 7,000크레딧 지급이다.
- Pro 크레딧은 최대 3개월 이월되고, 충전 크레딧은 만료되지 않는다.
- 결제 완료 전에는 Pro 권한이나 크레딧을 지급하지 않는다. 클라이언트가 `plan=PRO`를 직접 보낼 수 없다.
- 결제·환불·웹훅·크레딧 지급은 모두 멱등 처리하며, 결제 상태가 불명확하면 `REVIEW_REQUIRED`로 보류한다.
- `BILLING_PURCHASE_ENABLED=false`, `BILLING_PAYMENT_ADAPTER=disabled`는 실제 PG 연동 전까지 유지한다. 개발 검증은 local/test 프로필의 수동 어댑터로만 수행한다.
- 현재 Pro 카드에 표시 중인 `신규 기능 및 AI 모델 얼리 액세스`, `분석 결과 2배 장기 보관`, `작업 우선 처리`는 실제 권한·보관·큐 우선순위가 구현되거나 카피에서 제거될 때까지 출시 약속으로 취급하지 않는다.

---

## 1. 현재 상태와 이번 범위

### 이미 있는 기반

- 백엔드 크레딧 버킷/원장/예약/만료와 Beta 초기 지급
- Pro 구독·기간·해지 예정·환불 정책 서비스와 수동/비활성 결제 포트
- 서버 카탈로그 기반 `/api/v1/user/credit/account`, 잔액, 견적, 히스토리 API
- 프론트 `/pricing`, 마이페이지의 동적 Beta/Pro 카드와 Top-up 카드

### 현재 구현 체크포인트 (2026-07-16)

- [x] local/test 수동 결제 어댑터로 Pro 구매를 재현하는 `payment_transactions` 멱등 기록 추가
- [x] 구매 승인 후 Pro 구독과 첫 기간 7,000크레딧을 한 번만 활성화
- [x] `/pricing` CTA가 선택한 상품 코드로 구매 mutation을 호출하고 성공 후 계정 캐시를 갱신
- [x] 계정·구독·결제 설정 모달 정보구조와 결제내역 1차 구현 계획 확정
- [x] 인증 사용자용 Pro 결제 거래 목록·상세 API와 `/projects`·데스크톱 설정 모달 구현
- [x] 수동 테스트 결제와 PG HTTPS 영수증 링크 표시 경계를 unit·PostgreSQL·desktop E2E로 검증
- [ ] 청구서·환불·해지·Top-up 결제·회원탈퇴 전체 수명주기 연결
- [ ] 실제 PG 어댑터·웹훅·법적 영수증 연동

이번 체크포인트는 결제 모듈 없이 동작을 검증하기 위한 첫 슬라이스다. 운영 환경의 구매 플래그와 disabled 어댑터는 그대로 유지한다.

### 사용자가 요청한 핵심 흐름

1. `/pricing`에서 Pro 결제하기를 누른다.
2. 결제 성공을 가정한 수동 어댑터가 Pro 구독과 첫 기간 크레딧을 한 번만 활성화한다.
3. 이후 마이페이지에서 청구서 확인, 환불 요청, 구독 취소, 크레딧 충전을 할 수 있다.
4. 회원탈퇴 시 구독·환불·미정산 결제·크레딧을 안전하게 정리한다.

### 추가로 반드시 필요한 항목

- 서버 권위 상품 카탈로그/견적과 구매 멱등키
- 월간 갱신 및 6개월 6개 기간 지급, 실패·지연 복구
- 결제 성공/실패/취소/환불 웹훅 계약과 순서 뒤바뀜 처리
- 결제내역·영수증·세금계산서 제공 범위
- 해지 즉시 종료가 아닌 기간 말 종료와 재구독 정책
- 환불 가능 금액 산출, 크레딧 보류, PG 결과 저장 후 DB 재시도
- Pro 종료 후 충전 차단, 기존 크레딧 사용 허용
- 결제 실패/환불 완료/해지 예정/크레딧 만료 안내
- 관리자용 대사·수동 검토·감사 로그·알림
- 개인정보/결제정보 보존과 회원탈퇴 법적 예외
- Pro 기능 카피에 대응하는 실제 entitlement enforcement
- DDL 적용, 운영 `ddl-auto=validate`, feature flag 롤아웃과 장애 복구

---

## 2. 파일 책임 경계

### Backend (`/Users/phw/bukae-backend/api-server`)

**Modify:**

- `src/main/java/com/java/bukae/user/config/BillingProperties.java` — 구매/어댑터/카탈로그/갱신 설정
- `src/main/java/com/java/bukae/user/entity/subscription/*` — 상태 전이와 상품 기간 모델
- `src/main/java/com/java/bukae/user/entity/purchase/*` — Pro/Top-up 구매 및 결제 상태
- `src/main/java/com/java/bukae/user/service/payment/PaymentPort.java` — 승인·조회·환불 포트 계약
- `src/main/java/com/java/bukae/user/service/subscription/*` — 활성화·기간 지급·해지·환불 서비스
- `src/main/java/com/java/bukae/user/service/purchase/*` — Top-up 결제·환불·권한 검사
- `src/main/java/com/java/bukae/user/scheduler/SubscriptionCreditScheduler.java` — 기간 지급/만료/복구
- `src/main/java/com/java/bukae/user/controller/CreditController.java` — 계정 응답에 결제/구독 상태 연결

**Create:**

- `src/main/java/com/java/bukae/user/controller/BillingController.java` — 카탈로그, 구매, 결제내역, 해지, 환불 API
- `src/main/java/com/java/bukae/user/service/billing/BillingCatalogService.java` — 서버 가격·크레딧·상품 검증
- `src/main/java/com/java/bukae/user/service/billing/BillingPurchaseApplicationService.java` — Pro/6개월/Top-up 구매 유스케이스
- `src/main/java/com/java/bukae/user/service/billing/BillingReconciliationService.java` — 결제·웹훅·DB 대사
- `src/main/java/com/java/bukae/user/service/billing/BillingAccountDeletionService.java` — 탈퇴 사전조건과 비식별화/삭제
- `src/main/java/com/java/bukae/user/entity/billing/PaymentTransaction.java` 및 repository — 결제 시도/승인/환불/영수증 식별자
- `src/main/java/com/java/bukae/user/entity/billing/BillingWebhookEvent.java` 및 repository — 이벤트 ID 멱등·감사 로그
- `src/main/java/com/java/bukae/user/scheduler/BillingReconciliationScheduler.java` — 미확정 결제/환불 재처리

**Test:**

- `src/test/java/com/java/bukae/user/service/billing/*Test.java`
- `src/test/java/com/java/bukae/user/controller/BillingControllerTest.java`
- `src/test/java/com/java/bukae/user/service/subscription/*Test.java`
- `src/test/java/com/java/bukae/user/service/purchase/*Test.java`
- `src/test/resources/db/credit-policy-v1-phase2a.sql`
- `src/test/resources/db/credit-policy-v1-phase2b.sql`
- 운영 DB 적용 SQL 또는 정식 migration 파일 — 적용 후 `ddl-auto=validate` 확인

### Frontend (`/Users/phw/bukae_client/apps/bukae_analyze`)

**Modify:**

- `app/pricing/page.tsx`, `features/pricing/ui/PricingPage.tsx` — 구매 시작/처리중/성공/실패/재시도
- `app/(shell)/my-page/page.tsx`, `features/creditAccount/ui/SubscriptionCard.tsx` — 구독 상태·해지·충전·청구서 진입
- `features/creditAccount/lib/createCreditAccountViewModel.ts` — 서버 상태를 액션/권한으로 매핑
- `lib/services/endpoints.ts`, `lib/services/creditAccount.ts` — billing API 계약
- `lib/types/api/credit.ts`, `lib/types/domain/credit.ts` — 결제/구독/청구 DTO와 Zod 검증

**Create:**

- `app/(shell)/billing/page.tsx` — 결제내역·청구서·구독 관리 화면
- `app/(shell)/billing/refund/page.tsx` — 환불 예상 금액과 요청 확인
- `features/billing/ui/*` — 결제 확인, 영수증, 해지, 환불, 충전 모달
- `features/billing/hooks/*` — mutation/query와 성공 후 계정·히스토리 캐시 무효화
- `lib/services/billing.ts`, `lib/services/mappers/billingMapper.ts`
- `lib/types/api/billing.ts`, `lib/types/domain/billing.ts`

**Test:**

- `features/billing/**/*.test.ts(x)`
- `app/(shell)/billing/page.test.ts`
- 기존 `app/pricing/page.test.ts`, `features/pricing/ui/PricingPage.test.ts`
- 기존 `features/creditAccount/ui/SubscriptionCard.test.ts`, `lib/services/mappers/creditAccountMapper.test.ts`

---

## 3. 구현 작업

### Task 0: 정책·상태·법적 표시를 먼저 고정

- [ ] `ProductCode`, `SubscriptionStatus`, `TopUpPurchaseStatus`, 환불 정책을 정책 문서와 대조한다.
- [ ] 구매 상태를 `CREATED → PAID → ACTIVE` 또는 `FAILED/REVIEW_REQUIRED`로 고정한다.
- [ ] 해지는 `ACTIVE → CANCEL_SCHEDULED → ENDED`, 재구독은 종료 전 취소 철회 또는 새 구매로 정의한다.
- [ ] 월간은 1기간, 6개월 상품은 6기간이며 각 기간의 Pro 크레딧 지급 키를 `membershipId + creditPeriod`로 고정한다.
- [x] 영수증과 세금계산서를 구분한다. PG가 발행할 수 없는 개발 수동 결제에서는 “테스트 결제내역”만 표시하고 법적 영수증으로 표시하지 않는다.
- [ ] 회원탈퇴 정책을 고정한다. 활성/해지 예정 구독은 기간 말 해지 또는 환불 처리가 끝나야 탈퇴를 완료하고, 결제·환불 감사 기록은 법적 보존 기간 동안 비식별 보존한다.
- [ ] Pro 카드의 얼리 액세스·2배 보관·우선 처리를 실제 구현할지, 출시 전 카피에서 제거할지 결정한다. 카피만 남긴 상태로 결제 기능을 완료로 판정하지 않는다.

**검증:** 정책 체크리스트 리뷰와 API 상태 전이 표 승인.

### Task 1: 서버 카탈로그와 구매 견적 API

- [ ] `BillingCatalogService`가 상품 코드, 결제 금액, 기간 수, 기간당 크레딧, 환불 기준액, Top-up 가격/크레딧을 반환한다.
- [ ] `GET /api/v1/billing/catalog`와 `POST /api/v1/billing/quotes`를 추가한다. 클라이언트는 표시용 가격을 보내지 않고 상품 코드만 보낸다.
- [ ] 견적에 `quoteId`, 만료 시각, 카탈로그 버전, 금액, 통화를 포함한다.
- [ ] 가격·크레딧 tampering, 비활성 상품, 구매 플래그 off를 4xx/409로 거절한다.

**검증:** catalog/quote 서비스 단위 테스트, 잘못된 금액 요청 컨트롤러 테스트.

### Task 2: 수동 결제 기반 Pro 구매와 업그레이드

- [ ] `BillingPurchaseApplicationService`가 인증 사용자·상품·`Idempotency-Key`를 검증한다.
- [ ] 수동 어댑터에서는 결제 완료를 재현하는 테스트 전용 경로를 사용하되, 공개 API가 임의로 `PAID`를 만들지 못하게 한다.
- [ ] 승인 확인 후 같은 트랜잭션에서 구매 레코드, 구독, 첫 기간, Pro 크레딧 원장을 생성한다.
- [ ] 동일 멱등키 재요청은 동일 결과를 반환하고, 다른 상품/사용자의 키 재사용은 거절한다.
- [ ] 프론트 Pro 버튼은 결제 중 상태를 표시하고 성공 시 credit-account/plan/history 캐시를 갱신한다.

**검증:** 구매 1회당 구독·첫 크레딧이 정확히 1개 생성되는 통합 테스트, 중복 클릭 테스트, 수동 어댑터 테스트.

### Task 3: 월간 갱신·6개월 기간 지급·실패 복구

- [ ] 월간 갱신과 6개월의 다음 기간 지급을 scheduler/outbox로 분리한다.
- [ ] 지연·중복 실행에도 멱등키로 크레딧이 중복 지급되지 않게 한다.
- [ ] 결제 실패는 즉시 기존 크레딧을 삭제하지 않고 `PAYMENT_PAST_DUE` 또는 검토 상태로 기록한다. 재시도/유예 기간을 정책값으로 고정한다.
- [ ] 기간 종료·3개월 만료·미확정 결제를 재처리하는 복구 작업을 추가한다.

**검증:** scheduler 단위 테스트, 중복 실행/재시작 복구 테스트, 기간별 크레딧 만료 테스트.

### Task 4: 결제내역·청구서·영수증

상세 실행 계획: `docs/superpowers/plans/2026-07-16-account-billing-settings-modal-plan.md`

이 첫 슬라이스는 Pro 구독 거래 목록·상세, 테스트 결제 구분, PG 영수증 링크 경계, `/projects`, 데스크톱 설정 모달까지 포함한다. Top-up 거래 통합과 해지·환불·탈퇴 mutation은 포함하지 않는다.

- [ ] 결제 시도, 승인, 실패, 환불, 환불 실패를 `PaymentTransaction`과 원장에 남긴다.
- [x] `GET /api/v1/user/billing/transactions`와 `GET /api/v1/user/billing/transactions/{id}`를 추가한다.
- [x] `/projects`는 완료 프로젝트만 표시하고 `/my-page`는 query를 보존해 redirect한다.
- [x] 설정 모달에서 계정, 구독 및 크레딧, 결제 및 청구를 한 화면으로 제공하고 미구현 mutation은 렌더링하지 않는다.
- [ ] 화면에는 결제일, 상품, 결제 금액, 상태, 환불 금액, PG 거래 식별자를 표시한다.
- [ ] 사업자 등록/PG 발행 전에는 법적 세금계산서 다운로드를 제공하지 않고, 사업자 등록 후 PG의 영수증/현금영수증/세금계산서 제공 여부를 연결한다.

**검증:** 최신순 정렬, 사용자 간 조회 차단, 상태별 표시 테스트.

**후속 gate:** 현재 첫 슬라이스는 `1 payment ↔ 1 subscription`과 가변 `Subscription` projection을 사용한다. 월간 갱신·부분 환불·실제 PG 전에 거래별 billing period/refund attempt 연결 또는 immutable snapshot을 추가해 과거 내역이 최신 구독 상태로 바뀌지 않게 한다. 실제 PG adapter는 provider identity와 검증된 receipt host를 ingest 경계에서 확인한 뒤에만 URL을 저장한다.

**인증 cache 후속:** Backend `/users/me`의 opaque UUID를 Frontend `CurrentUser`가 아직 버리고 있다. 계정별 query key는 email 대신 UUID로 전환하고 email은 표시 전용으로 남긴다.

### Task 5: 구독 취소·재구독

- [ ] `POST /api/v1/billing/subscriptions/{id}/cancel`은 즉시 권한을 끊지 않고 기간 말 종료를 예약한다.
- [ ] `POST /api/v1/billing/subscriptions/{id}/resume`은 종료 전 해지 예약을 철회한다.
- [ ] 종료 후에는 Pro 월간 지급과 Top-up 구매를 막되, 이미 받은 Pro/Top-up 크레딧은 정책에 따라 사용한다.
- [ ] 마이페이지와 billing 화면에 현재 상태, 종료일, 재구독/취소 철회 버튼을 표시한다.

**검증:** ACTIVE/CANCEL_SCHEDULED/ENDED 각각의 권한, Top-up 허용 여부, 재구독 테스트.

### Task 6: 환불 요청과 환불 후속 처리

- [ ] `GET /api/v1/billing/refunds/quote`가 사용 기간 수, 환불 가능 기간 수, 환불 금액, 환불 불가 사유를 계산한다.
- [ ] `POST /api/v1/billing/refunds`는 미정산 예약·사용 중인 기간·중복 요청을 검사한다.
- [ ] 환불 전 환불 대상 크레딧을 `refundHeld`로 보류하고, PG 결과를 먼저 저장한 뒤 DB 상태를 완료한다.
- [ ] PG 성공 후 DB 장애는 동일 attempt ID로 재시도하며 PG 환불을 반복하지 않는다. 결과가 UNKNOWN이면 `REVIEW_REQUIRED`로 남긴다.
- [ ] 6개월 상품은 사용한 기간당 6,900원을 제외하고 미사용 기간만 환불한다. Top-up은 전혀 사용하지 않은 경우만 전액 환불한다.

**검증:** 전액/부분/불가/중복/UNKNOWN 환불 테스트, 예약 크레딧 동시성 테스트.

### Task 7: Top-up 구매

- [ ] 활성 또는 해지 예정 Pro만 Top-up 구매를 생성할 수 있다. Beta/종료 Pro는 409와 Pro 구독 안내를 반환한다.
- [ ] 서버 카탈로그의 10,000원/7,000크레딧만 사용하고, 성공 승인 후에만 Top-up 버킷을 생성한다.
- [ ] Top-up 크레딧은 만료시키지 않고 구독 종료 후에도 사용 가능하게 한다.
- [ ] 결제내역과 크레딧 히스토리에 원거래 ID를 연결한다.
- [ ] 마이페이지/가격 페이지의 disabled 상태는 `purchaseEnabled`, Pro 자격, 결제 상태를 조합해 결정한다.

**검증:** Beta/활성 Pro/해지 예정/종료 Pro별 UI·API 테스트, 중복 구매 테스트.

### Task 8: 회원탈퇴와 데이터 보존

- [ ] 탈퇴 전 활성 구독, 해지 예정, 환불 진행, 미확정 결제, 진행 중 작업을 사전 점검한다.
- [ ] 탈퇴 확인 시 refresh token/session을 폐기하고, 사용자 식별정보는 비식별화하며, 결제·환불 감사 데이터는 보존 기간 동안 최소 정보로 남긴다.
- [ ] 미사용 크레딧을 현금성 잔액처럼 환급하지 않으며, 환불 대상 결제가 있으면 먼저 환불 절차를 안내한다.
- [ ] 탈퇴 후 동일 OAuth 계정 재가입은 새 Beta 1회 지급 정책을 위반하지 않도록 계정 식별/보존 정책을 적용한다.
- [ ] 프론트는 탈퇴 전 요약, 재인증, 위험 안내, 완료 후 로그아웃 화면을 제공한다.

**검증:** 활성 구독 탈퇴 차단, 안전한 탈퇴 완료, 세션 폐기, 보존 데이터 비식별화 테스트.

### Task 9: Pro 혜택 실제 적용

- [ ] 얼리 액세스는 기능/모델 feature flag에 Pro entitlement를 연결한다.
- [ ] 분석 결과 2배 장기 보관은 보존 만료 계산과 삭제 scheduler에 Pro 정책을 연결한다.
- [ ] 작업 우선 처리는 큐 우선순위와 공정성 상한을 정의하고, Pro 작업이 무한정 선점하지 않게 한다.
- [ ] 이 세 가지를 출시하지 않기로 하면 Pricing 카드에서 해당 문구를 제거하고, 결제 구매 성공만으로는 혜택을 약속하지 않는다.

**검증:** Beta/Pro entitlement 계약 테스트, 보존 만료·큐 우선순위 테스트.

### Task 10: 알림·관리자 대사·보안

- [ ] 결제 성공/실패, 갱신 실패, 해지 예정/종료, 환불 접수/완료, Top-up 성공을 인앱 히스토리와 사용자 알림으로 기록한다.
- [ ] 웹훅은 서명·timestamp·event ID를 검증하고, 재전송·순서 뒤바뀜·늦은 이벤트를 멱등 처리한다.
- [ ] `REVIEW_REQUIRED` 결제/환불을 관리자 화면 또는 운영 API에서 조회·재처리하고 모든 수동 변경을 감사 로그에 남긴다.
- [ ] 가격/권한/환불 금액은 클라이언트 입력을 신뢰하지 않고, PG 비밀키는 환경변수/secret manager에만 둔다.
- [ ] 결제·환불·크레딧 지표와 알림을 추가하고, 대사 실패가 누적되면 운영 알림을 보낸다.

**검증:** 웹훅 위조/중복/순서 테스트, 권한 우회 테스트, 대사 재처리 테스트.

### Task 11: 실제 PG 교체와 출시 검증

- [ ] 사업자 등록, PG의 정기결제/6개월 선결제/Top-up/환불 지원, 웹훅 계약, 환불·개인정보·자동결제 약관을 확인한다.
- [ ] `PaymentPort` 구현체를 실제 PG 어댑터로 추가하고 `BILLING_PAYMENT_ADAPTER`로 선택한다.
- [ ] sandbox에서 금액 변조, 중복 승인, 웹훅 재전송, 결제 성공 후 DB 장애, 환불 UNKNOWN을 검증한다.
- [ ] 운영 DB DDL을 적용하고 `SPRING_JPA_HIBERNATE_DDL_AUTO=validate`로 기동 확인한다.
- [ ] 소수 사용자 canary 후 구매/크레딧/청구서/해지/환불/Top-up/탈퇴 smoke를 수행한다.
- [ ] 통과 전까지 운영 플래그는 `BILLING_PURCHASE_ENABLED=false`로 유지한다.

**검증:** 백엔드 Java 21 테스트와 Webpack production build, 프론트 결제 상태 UI smoke, PG sandbox 결과.

---

## 4. 권장 진행 순서

결제 모듈을 기다리지 않고 다음 순서로 진행한다.

1. **Task 0**에서 환불·탈퇴·영수증·Pro 혜택의 미결정 사항을 확정한다.
2. **Task 1~2**에서 서버 카탈로그와 수동 결제 구매를 먼저 만든다. 이 단계가 끝나면 `/pricing` 결제 버튼으로 Pro 전환을 실제로 재현할 수 있다.
3. **Task 4~8**에서 사용자에게 보이는 결제내역, 해지, 환불, Top-up, 탈퇴를 붙인다.
4. **Task 3·9·10**에서 자동 갱신/혜택/운영 안전장치를 완성한다.
5. 사업자 등록 후 **Task 11**에서 PG 어댑터와 웹훅만 교체하고 sandbox → canary 순서로 켠다.

즉, 첫 구현 단위는 “실제 결제 화면”이 아니라 **수동 결제 성공을 서버에서 재현하는 Pro 구매 수명주기**다. 이 기반 없이 프론트에서 plan 값을 임의로 바꾸면 청구서·환불·해지·충전과 원장 상태가 불일치한다.

## 5. 구현 시작 전 결정할 질문

- [x] 개발용 수동 결제 자동 성공은 local/test 프로필에서만 허용한다. 운영 관리자 승인형 수동 결제는 만들지 않는다.
- [x] Bukae는 결제내역과 구독 맥락을 제공하고, 법적 카드 매출전표·현금영수증은 검증된 PG URL로 연결한다. 수동 결제에는 가짜 영수증·승인번호·세금계산서를 만들지 않는다.
- 월간 결제 실패의 재시도 횟수와 유예 기간
- [x] 활성·해지 예정 구독, 진행 중 환불, 미확정 결제, 진행 중 작업이 있으면 회원탈퇴를 막고 먼저 정리하도록 안내한다. 탈퇴가 자동 해지 예약을 만들지 않는다.
- [x] 진행 중 프로젝트 재진입은 별도 Pro `새 기능 얼리 액세스` 후보로 둔다. 얼리 액세스·2배 보관·작업 우선 처리 문구는 실제 entitlement가 구현되지 않으면 출시 전에 제거한다.

월간 결제 실패 재시도·유예 정책은 Task 3 착수 전에 별도 확정한다. 결제내역 1차 슬라이스는 이 결정에 의존하지 않는다.
