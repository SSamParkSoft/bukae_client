# 계정·결제 설정 모달 1차 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 완료 프로젝트 전용 `/projects`와 데스크톱 설정 모달을 만들고, 기존 수동 Pro 결제 기록을 인증 사용자가 목록·상세에서 안전하게 조회하게 한다.

**Architecture:** Backend는 기존 `payment_transactions`와 연결된 `subscriptions`를 읽는 profile-independent query API를 추가한다. Frontend는 DTO/Zod → mapper → domain → query hook → settings UI 경계를 지키며, 계정·구독·크레딧은 기존 API를 재사용하고 결제내역만 새 조회 계약을 사용한다. 쓰기 API가 없는 해지·철회·환불·충전·회원탈퇴 액션은 렌더링하지 않는다.

**Tech Stack:** Java 21, Spring Boot, Spring Data JPA, PostgreSQL, JUnit 5/Mockito/MockMvc, Next.js 16 App Router, React 19, TypeScript strict, TanStack Query 5, Zod 4, Vitest, Testing Library, Playwright.

## Global Constraints

- 작업 범위는 Backend `/Users/phw/bukae-backend`와 Frontend `/Users/phw/bukae_client/apps/bukae_analyze`다. `bukae-ai` 변경은 없다.
- 실제 구매는 `BILLING_PURCHASE_ENABLED=false`, `BILLING_PAYMENT_ADAPTER=disabled`로 유지한다. local/test 수동 구매만 기존대로 허용한다.
- 과거 결제내역 조회는 구매 플래그와 결제 adapter 설정에 의존하지 않는다.
- 수동 결제는 명시적 `PaymentOrigin.MANUAL_TEST`로 저장하고 `테스트 결제내역`, `법적 영수증이 아닙니다`로 표시한다. `paymentReference` prefix를 표시 계약의 정본으로 사용하지 않는다.
- 실제 PG 영수증은 서버가 검증한 HTTPS URL이 있을 때만 외부 링크로 표시한다.
- 다른 사용자의 거래 ID는 존재 여부를 노출하지 않고 `404`로 응답한다.
- `/projects`에는 Backend가 `ProjectStatus.COMPLETED`로 반환한 완료 프로젝트만 표시한다. 실패·취소·진행 중 프로젝트와 재진입은 범위 밖이다.
- 설정 모달은 데스크톱 전용이다. 기존 모바일 접근 차단 정책은 변경하지 않는다.
- `reserved`와 `refundHeld`는 사용 가능 크레딧에 합산하지 않는다.
- Backend additive DDL은 local/Testcontainers에서 검증하고 운영 적용은 별도 승인 뒤 수행한다. Backend·Frontend 배포와 remote push는 이 계획의 실행 완료 조건이 아니다.
- 이번 거래 목록은 `payment_transactions`에 연결된 Pro 월간·6개월 구독 결제만 포함한다. 별도 `top_up_purchases` 거래 통합은 Top-up 결제 연결 작업에서 다룬다.
- Frontend production build는 `pnpm --filter bukae_analyze exec next build --webpack`을 사용한다.

---

## 확정 Cross-Repo 조회 계약

`GET /api/v1/user/billing/transactions?page=0&size=20`:

```json
{
  "items": [{
    "paymentTransactionId": "11111111-1111-4111-8111-111111111111",
    "productCode": "PRO_SIX_MONTH",
    "status": "PAID",
    "amountKrw": 41400,
    "currency": "KRW",
    "paidAt": "2026-07-15T12:30:00",
    "createdAt": "2026-07-15T12:29:00",
    "testPayment": true
  }],
  "page": 0,
  "size": 20,
  "totalElements": 1,
  "totalPages": 1,
  "hasPrevious": false,
  "hasNext": false
}
```

`GET /api/v1/user/billing/transactions/{paymentTransactionId}`:

```json
{
  "paymentTransactionId": "11111111-1111-4111-8111-111111111111",
  "displayReference": "BKA-11111111",
  "productCode": "PRO_SIX_MONTH",
  "status": "PAID",
  "amountKrw": 41400,
  "currency": "KRW",
  "paidAt": "2026-07-15T12:30:00",
  "createdAt": "2026-07-15T12:29:00",
  "statusChangedAt": "2026-07-15T12:30:00",
  "serviceStartAt": "2026-07-15T12:30:00",
  "serviceEndAt": "2027-01-15T12:30:00",
  "refundedAmountKrw": 0,
  "remainingAmountKrw": 41400,
  "refundStatus": "NONE",
  "testPayment": true,
  "receiptUrl": null
}
```

`refundStatus`는 `NONE | PROCESSING | COMPLETED | REVIEW_REQUIRED`다. 이번 migration은 `payment_origin`, `currency`, `receipt_url`, `status_changed_at`만 additive로 추가한다. 기존 행은 실제 PG가 비활성화된 기간의 수동 거래이므로 `MANUAL_TEST`, `KRW`, `receipt_url = NULL`, `COALESCE(paid_at, updated_at, created_at)`로 backfill한다. provider 비밀값과 raw `payment_reference`는 API로 반환하지 않는다.

---

### Task 1: Backend 결제 거래 읽기 모델과 소유권 계약

**Files:**
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/dto/billing/BillingTransactionSummaryResponse.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/dto/billing/BillingTransactionPageResponse.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/dto/billing/BillingTransactionDetailResponse.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/dto/billing/BillingRefundStatus.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/billing/PaymentOrigin.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/billing/BillingTransactionQueryService.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/controller/BillingHistoryController.java`
- Create: `/Users/phw/bukae-backend/ops/database/2026-07-16-billing-transaction-read-model.sql`
- Modify: `/Users/phw/bukae-backend/api-server/build.gradle`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/billing/PaymentTransaction.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/billing/ManualSubscriptionPurchaseService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/billing/PaymentTransactionRepository.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/billing/BillingTransactionQueryServiceTest.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/controller/BillingHistoryControllerTest.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/billing/BillingTransactionReadModelPostgresTest.java`
- Modify Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/billing/ManualSubscriptionPurchaseServiceTest.java`

**Interfaces:**
- Consumes: `PaymentTransaction`, optional linked `Subscription`, authenticated `UserPrincipal#getId()`.
- Produces: `BillingTransactionQueryService#getTransactions(UUID, int, int)` and `#getTransaction(UUID, UUID)`.
- Produces: profile-independent GET endpoints. `BillingProperties`와 `PaymentPort`를 참조하지 않는다.

- [ ] **Step 1: Write failing query-service tests**

```java
@Test
void returnsNewestTransactionsForAuthenticatedOwner() {
    UUID userId = UUID.randomUUID();
    PaymentTransaction payment = paidTransaction(userId, PaymentOrigin.MANUAL_TEST);
    given(transactions.findByUserIdOrderByCreatedAtDescPaymentTransactionIdDesc(
            eq(userId), any(Pageable.class)))
            .willReturn(new PageImpl<>(List.of(payment), PageRequest.of(0, 20), 1));

    BillingTransactionPageResponse response = service.getTransactions(userId, 0, 20);

    assertThat(response.items()).singleElement().satisfies(item -> {
        assertThat(item.currency()).isEqualTo("KRW");
        assertThat(item.testPayment()).isTrue();
    });
}

@Test
void hidesForeignAndMissingTransactionsBehindTheSameNotFound() {
    UUID userId = UUID.randomUUID();
    UUID paymentId = UUID.randomUUID();
    given(transactions.findByPaymentTransactionIdAndUserId(paymentId, userId))
            .willReturn(Optional.empty());

    assertThatThrownBy(() -> service.getTransaction(userId, paymentId))
            .isInstanceOfSatisfying(BusinessException.class,
                    error -> assertThat(error.getErrorCode()).isEqualTo(ErrorCode.NOT_FOUND));
}
```

- [ ] **Step 2: Run focused service test and confirm red**

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*BillingTransactionQueryServiceTest'
```

Expected: missing DTO/service/repository symbols.

- [ ] **Step 3: Write and verify the additive read-model migration**

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.payment_transactions
    ADD COLUMN IF NOT EXISTS payment_origin varchar(30),
    ADD COLUMN IF NOT EXISTS currency varchar(3),
    ADD COLUMN IF NOT EXISTS receipt_url varchar(2048),
    ADD COLUMN IF NOT EXISTS status_changed_at timestamp(6);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.payment_transactions
               WHERE payment_origin IS NULL
                 AND payment_reference IS NOT NULL
                 AND payment_reference NOT LIKE 'manual:%') THEN
        RAISE EXCEPTION 'unexpected pre-PG payment reference; classify origin manually';
    END IF;
END $$;

UPDATE public.payment_transactions
SET payment_origin = COALESCE(payment_origin, 'MANUAL_TEST'),
    currency = COALESCE(currency, 'KRW'),
    status_changed_at = COALESCE(status_changed_at, paid_at, updated_at, created_at)
WHERE payment_origin IS NULL OR currency IS NULL OR status_changed_at IS NULL;

ALTER TABLE public.payment_transactions
    ALTER COLUMN payment_origin SET NOT NULL,
    ALTER COLUMN currency SET NOT NULL,
    ALTER COLUMN status_changed_at SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'ck_payment_transactions_origin') THEN
        ALTER TABLE public.payment_transactions
            ADD CONSTRAINT ck_payment_transactions_origin
            CHECK (payment_origin IN ('MANUAL_TEST', 'PG'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'ck_payment_transactions_currency') THEN
        ALTER TABLE public.payment_transactions
            ADD CONSTRAINT ck_payment_transactions_currency
            CHECK (currency = 'KRW');
    END IF;
END $$;

DO $$
BEGIN
    IF (SELECT count(*) FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'payment_transactions'
          AND column_name IN (
              'payment_origin', 'currency', 'receipt_url', 'status_changed_at')) <> 4 THEN
        RAISE EXCEPTION 'payment transaction read model columns are incomplete';
    END IF;
END $$;

COMMIT;
```

Test it by applying the original 2026-07-15 DDL to a PostgreSQL fixture with one paid row, applying this file twice, and booting Hibernate with `ddl-auto=validate`.

Add both billing SQL files to `postgresTest.inputs.files(...)` so Gradle invalidates the task when either changes:

```groovy
file('../ops/database/2026-07-15-billing-payment-transactions.sql'),
file('../ops/database/2026-07-16-billing-transaction-read-model.sql')
```

- [ ] **Step 4: Extend entity and manual purchase creation**

```java
public enum PaymentOrigin { MANUAL_TEST, PG }

@Enumerated(EnumType.STRING)
@Column(name = "payment_origin", nullable = false, length = 30)
private PaymentOrigin paymentOrigin;

@Column(name = "currency", nullable = false, length = 3)
private String currency;

@Column(name = "receipt_url", length = 2048)
private String receiptUrl;

@Column(name = "status_changed_at", nullable = false)
private LocalDateTime statusChangedAt;
```

`ManualSubscriptionPurchaseService` supplies `PaymentOrigin.MANUAL_TEST`, `KRW`, and `now()` when creating a transaction. `markPaid` and `markReviewRequired` receive the application clock time and update `statusChangedAt`. Do not use `LocalDateTime.now()` in the service path.

Update every `PaymentTransaction.builder()` fixture in `ManualSubscriptionPurchaseServiceTest` with the explicit origin, currency, and status-change time, then assert a new purchase persists those values.

- [ ] **Step 5: Add owner-scoped repository methods**

```java
Page<PaymentTransaction> findByUserIdOrderByCreatedAtDescPaymentTransactionIdDesc(
        UUID userId, Pageable pageable);

Optional<PaymentTransaction> findByPaymentTransactionIdAndUserId(
        UUID paymentTransactionId, UUID userId);
```

Do not use `findById()` followed by an ownership check.

- [ ] **Step 6: Add explicit response records**

```java
public enum BillingRefundStatus { NONE, PROCESSING, COMPLETED, REVIEW_REQUIRED }

public record BillingTransactionSummaryResponse(
        UUID paymentTransactionId,
        ProductCode productCode,
        PaymentTransactionStatus status,
        long amountKrw,
        String currency,
        LocalDateTime paidAt,
        LocalDateTime createdAt,
        boolean testPayment
) {}

public record BillingTransactionPageResponse(
        List<BillingTransactionSummaryResponse> items,
        int page, int size, long totalElements, int totalPages,
        boolean hasPrevious, boolean hasNext
) {}

public record BillingTransactionDetailResponse(
        UUID paymentTransactionId,
        String displayReference,
        ProductCode productCode,
        PaymentTransactionStatus status,
        long amountKrw,
        String currency,
        LocalDateTime paidAt,
        LocalDateTime createdAt,
        LocalDateTime statusChangedAt,
        LocalDateTime serviceStartAt,
        LocalDateTime serviceEndAt,
        long refundedAmountKrw,
        long remainingAmountKrw,
        BillingRefundStatus refundStatus,
        boolean testPayment,
        String receiptUrl
) {}
```

- [ ] **Step 7: Implement the read-only query service**

Clamp `page >= 0`, `size` to `1..50`. `paymentOrigin == MANUAL_TEST`만 테스트 거래로 분류한다. `displayReference`는 UUID의 첫 8자를 uppercase한 `BKA-XXXXXXXX`로 만들고 provider reference 원문은 반환하지 않는다.

```java
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BillingTransactionQueryService {
    private final PaymentTransactionRepository transactions;
    private final SubscriptionRepository subscriptions;

    public BillingTransactionPageResponse getTransactions(UUID userId, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(50, Math.max(1, size));
        Page<PaymentTransaction> result = transactions
                .findByUserIdOrderByCreatedAtDescPaymentTransactionIdDesc(
                        userId, PageRequest.of(safePage, safeSize));
        return toPage(result);
    }

    public BillingTransactionDetailResponse getTransaction(UUID userId, UUID paymentId) {
        PaymentTransaction payment = transactions
                .findByPaymentTransactionIdAndUserId(paymentId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        Subscription subscription = Optional.ofNullable(payment.getSubscriptionId())
                .flatMap(subscriptions::findById)
                .orElse(null);
        return toDetail(payment, subscription);
    }

    private BillingTransactionPageResponse toPage(Page<PaymentTransaction> page) {
        List<BillingTransactionSummaryResponse> items = page.getContent().stream()
                .map(this::toSummary)
                .toList();
        return new BillingTransactionPageResponse(
                items, page.getNumber(), page.getSize(), page.getTotalElements(),
                page.getTotalPages(), page.hasPrevious(), page.hasNext());
    }

    private BillingTransactionSummaryResponse toSummary(PaymentTransaction payment) {
        return new BillingTransactionSummaryResponse(
                payment.getPaymentTransactionId(), payment.getProductCode(), payment.getStatus(),
                payment.getAmountKrw(), payment.getCurrency(), payment.getPaidAt(),
                payment.getCreatedAt(), payment.getPaymentOrigin() == PaymentOrigin.MANUAL_TEST);
    }

    private BillingTransactionDetailResponse toDetail(
            PaymentTransaction payment, Subscription subscription) {
        RefundProjection refund = refundProjection(subscription);
        return new BillingTransactionDetailResponse(
                payment.getPaymentTransactionId(), displayReference(payment),
                payment.getProductCode(), payment.getStatus(), payment.getAmountKrw(),
                payment.getCurrency(), payment.getPaidAt(), payment.getCreatedAt(),
                payment.getStatusChangedAt(),
                subscription == null ? null : subscription.getServiceStartAt(),
                subscription == null ? null : subscription.getServiceEndAt(),
                refund.refundedAmountKrw(),
                Math.max(0L, payment.getAmountKrw() - refund.refundedAmountKrw()),
                refund.status(), payment.getPaymentOrigin() == PaymentOrigin.MANUAL_TEST,
                safeReceiptUrl(payment));
    }

    private RefundProjection refundProjection(Subscription subscription) {
        if (subscription == null || subscription.getRefundAttemptId() == null) {
            return new RefundProjection(0L, BillingRefundStatus.NONE);
        }
        if (subscription.getRefundProviderStatus() == SubscriptionRefundProviderStatus.SUCCEEDED) {
            return new RefundProjection(
                    Optional.ofNullable(subscription.getRefundAmountKrw()).orElse(0L),
                    BillingRefundStatus.COMPLETED);
        }
        if (subscription.getStatus() == SubscriptionStatus.REVIEW_REQUIRED) {
            return new RefundProjection(0L, BillingRefundStatus.REVIEW_REQUIRED);
        }
        return new RefundProjection(0L, BillingRefundStatus.PROCESSING);
    }

    private String displayReference(PaymentTransaction payment) {
        String compact = payment.getPaymentTransactionId().toString().replace("-", "");
        return "BKA-" + compact.substring(0, 8).toUpperCase(Locale.ROOT);
    }

    private String safeReceiptUrl(PaymentTransaction payment) {
        if (payment.getPaymentOrigin() != PaymentOrigin.PG || payment.getReceiptUrl() == null) {
            return null;
        }
        try {
            URI receipt = URI.create(payment.getReceiptUrl());
            return "https".equalsIgnoreCase(receipt.getScheme()) ? receipt.toString() : null;
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    private record RefundProjection(long refundedAmountKrw, BillingRefundStatus status) {}
}
```

Manual rows keep `receiptUrl = null`. A non-null value is returned only after a PG adapter has stored a validated HTTPS URL.

- [ ] **Step 8: Write controller tests, then add a profile-independent controller**

```java
@RestController
@RequestMapping("/api/v1/user/billing/transactions")
@RequiredArgsConstructor
public class BillingHistoryController {
    private final BillingTransactionQueryService queryService;

    @GetMapping
    ResponseEntity<BillingTransactionPageResponse> getTransactions(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(queryService.getTransactions(principal.getId(), page, size));
    }

    @GetMapping("/{paymentTransactionId}")
    ResponseEntity<BillingTransactionDetailResponse> getTransaction(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID paymentTransactionId) {
        return ResponseEntity.ok(queryService.getTransaction(
                principal.getId(), paymentTransactionId));
    }
}
```

MockMvc tests assert authenticated list/detail, unauthenticated rejection, and owner-scoped 404. Existing local/test purchase `BillingController` remains unchanged.

- [ ] **Step 9: Run Backend checks and PostgreSQL migration verification**

```bash
cd /Users/phw/bukae-backend
java -version
python3 scripts/check_agent_docs.py
cd api-server
./gradlew test --tests '*BillingTransactionQueryServiceTest' --tests '*BillingHistoryControllerTest'
./gradlew postgresTest --tests '*BillingTransactionReadModelPostgresTest'
./gradlew test --tests 'com.java.bukae.user.*'
```

Expected: Java 21 and exit `0`. Docker is required for `postgresTest`. If Docker is unavailable, report that exact blocker and do not claim the migration validated. No shared DB is mutated in this task.

- [ ] **Step 10: Commit Backend slice**

```bash
cd /Users/phw/bukae-backend
git add api-server/src/main/java/com/java/bukae/user/dto/billing \
  api-server/src/main/java/com/java/bukae/user/service/billing/BillingTransactionQueryService.java \
  api-server/src/main/java/com/java/bukae/user/controller/BillingHistoryController.java \
  api-server/src/main/java/com/java/bukae/user/entity/billing/PaymentOrigin.java \
  api-server/src/main/java/com/java/bukae/user/entity/billing/PaymentTransaction.java \
  api-server/src/main/java/com/java/bukae/user/service/billing/ManualSubscriptionPurchaseService.java \
  api-server/src/main/java/com/java/bukae/user/repository/billing/PaymentTransactionRepository.java \
  api-server/build.gradle \
  api-server/src/test/java/com/java/bukae/user/service/billing/BillingTransactionQueryServiceTest.java \
  api-server/src/test/java/com/java/bukae/user/controller/BillingHistoryControllerTest.java \
  api-server/src/test/java/com/java/bukae/user/service/billing/BillingTransactionReadModelPostgresTest.java \
  api-server/src/test/java/com/java/bukae/user/service/billing/ManualSubscriptionPurchaseServiceTest.java \
  ops/database/2026-07-16-billing-transaction-read-model.sql
git commit -m "[bukae-backend] feat: 결제 거래 조회 API 추가"
```

---

### Task 2: Frontend billing DTO·domain·mapper·service 계약

**Files:**
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/types/api/billing.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/types/domain/billing.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/billingMapper.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/billingMapper.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/billing.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/billing.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/endpoints.ts`

**Interfaces:**
- Consumes: Task 1 JSON.
- Produces: `BillingTransactionPage`, `BillingTransactionDetail`, `getBillingTransactions`, `getBillingTransaction`.
- Keeps existing `purchaseSubscription(productCode)` unchanged.

- [ ] **Step 1: Write failing mapper and service tests**

```ts
it('keeps manual transactions receipt-free', () => {
  const mapped = mapBillingTransactionDetail(manualDetailDto)
  expect(mapped.testPayment).toBe(true)
  expect(mapped.receiptUrl).toBeNull()
  expect(mapped.productLabel).toBe('Pro 6개월')
})

it('serializes the page request', async () => {
  await getBillingTransactions({ page: 1, size: 20 })
  expect(apiFetch).toHaveBeenCalledWith(
    '/api/v1/user/billing/transactions?page=1&size=20',
  )
})
```

- [ ] **Step 2: Run focused tests and confirm red**

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze test -- lib/services/billing.test.ts lib/services/mappers/billingMapper.test.ts
```

Expected: missing schemas/functions.

- [ ] **Step 3: Add exact Zod schemas and domain types**

```ts
const BillingDateTimeSchema = z.string().regex(
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/,
)

export const BillingRefundStatusSchema = z.enum([
  'NONE', 'PROCESSING', 'COMPLETED', 'REVIEW_REQUIRED',
])

export const BillingTransactionSummarySchema = z.object({
  paymentTransactionId: z.string().uuid(),
  productCode: z.enum(['PRO_MONTHLY', 'PRO_SIX_MONTH']),
  status: PaymentTransactionStatusSchema,
  amountKrw: z.number().int().nonnegative(),
  currency: z.literal('KRW'),
  paidAt: BillingDateTimeSchema.nullable(),
  createdAt: BillingDateTimeSchema,
  testPayment: z.boolean(),
})

export const BillingTransactionDetailSchema = BillingTransactionSummarySchema.extend({
  displayReference: z.string().regex(/^BKA-[A-F0-9]{8}$/),
  statusChangedAt: BillingDateTimeSchema,
  serviceStartAt: BillingDateTimeSchema.nullable(),
  serviceEndAt: BillingDateTimeSchema.nullable(),
  refundedAmountKrw: z.number().int().nonnegative(),
  remainingAmountKrw: z.number().int().nonnegative(),
  refundStatus: BillingRefundStatusSchema,
  receiptUrl: z.string().url().startsWith('https://').nullable(),
})

export const BillingTransactionPageSchema = z.object({
  items: z.array(BillingTransactionSummarySchema),
  page: z.number().int().nonnegative(),
  size: z.number().int().positive(),
  totalElements: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasPrevious: z.boolean(),
  hasNext: z.boolean(),
})
```

Domain types use camelCase and add `productLabel` in the mapper, not the component:

```ts
export interface BillingTransactionSummary {
  paymentTransactionId: string
  productCode: ProductCode
  productLabel: string
  status: PaymentTransactionStatus
  amountKrw: number
  currency: 'KRW'
  paidAt: string | null
  createdAt: string
  testPayment: boolean
}

export interface BillingTransactionDetail extends BillingTransactionSummary {
  displayReference: string
  statusChangedAt: string
  serviceStartAt: string | null
  serviceEndAt: string | null
  refundedAmountKrw: number
  remainingAmountKrw: number
  refundStatus: 'NONE' | 'PROCESSING' | 'COMPLETED' | 'REVIEW_REQUIRED'
  receiptUrl: string | null
}

export interface BillingTransactionPage {
  items: BillingTransactionSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  hasPrevious: boolean
  hasNext: boolean
}
```

- [ ] **Step 4: Add exhaustive mapper and endpoints**

```ts
const PRODUCT_LABELS: Record<ProductCode, string> = {
  PRO_MONTHLY: 'Pro 월간',
  PRO_SIX_MONTH: 'Pro 6개월',
}

billing: {
  subscriptionPurchase: `${BASE}/user/billing/subscriptions/purchase`,
  transactions: `${BASE}/user/billing/transactions`,
  transaction: (id: string) => `${BASE}/user/billing/transactions/${id}`,
},
```

Do not add a default product label for unknown enum values; Zod must reject them.

- [ ] **Step 5: Add read services**

```ts
export async function getBillingTransactions({
  page = 0,
  size = 20,
}: BillingTransactionRequest = {}): Promise<BillingTransactionPage> {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  const res = await apiFetch(`${API_ENDPOINTS.billing.transactions}?${params}`)
  await throwServiceResponseError(res, '결제내역 조회 실패')
  return mapBillingTransactionPage(BillingTransactionPageSchema.parse(await res.json()))
}

export async function getBillingTransaction(id: string): Promise<BillingTransactionDetail> {
  const res = await apiFetch(API_ENDPOINTS.billing.transaction(id))
  await throwServiceResponseError(res, '결제 상세 조회 실패')
  return mapBillingTransactionDetail(BillingTransactionDetailSchema.parse(await res.json()))
}
```

- [ ] **Step 6: Verify and commit Frontend contract**

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze test -- lib/services/billing.test.ts lib/services/mappers/billingMapper.test.ts
pnpm --filter bukae_analyze typecheck
git add apps/bukae_analyze/lib/types/api/billing.ts \
  apps/bukae_analyze/lib/types/domain/billing.ts \
  apps/bukae_analyze/lib/services/mappers/billingMapper.ts \
  apps/bukae_analyze/lib/services/mappers/billingMapper.test.ts \
  apps/bukae_analyze/lib/services/billing.ts \
  apps/bukae_analyze/lib/services/billing.test.ts \
  apps/bukae_analyze/lib/services/endpoints.ts
git commit -m "[analyze] feat: 결제 거래 조회 계약 추가"
```

---

### Task 3: `/projects` 완료 프로젝트 전용 경로 전환

**Files:**
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/projects/page.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/projects/page.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/my-page/page.tsx`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/my-page/page.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/projectHistory/ui/ProjectHistoryList.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/projectHistory/ui/ProjectHistoryList.test.tsx`

**Interfaces:**
- Consumes: existing `GET /api/v1/projects/history`, already filtered by Backend `ProjectStatus.COMPLETED`.
- Produces: canonical `/projects?page=N`; `/my-page` is redirect-only.
- Removes: credit/account UI from project page without deleting reusable credit components.
- Scopes project-history query keys by the current authenticated email because `/users/me` does not yet expose an opaque user ID.

- [ ] **Step 1: Write failing canonical-route and redirect tests**

```ts
it('renders only completed project history on /projects', () => {
  render(createElement(ProjectsPage))
  expect(screen.getByRole('heading', { name: '내 프로젝트' })).toBeVisible()
  expect(screen.getByText('프로젝트 히스토리 영역')).toBeVisible()
  expect(screen.queryByText('크레딧 계정 영역')).not.toBeInTheDocument()
})

it('redirects legacy my-page and preserves a valid page', async () => {
  await MyPage({ searchParams: Promise.resolve({ page: '3' }) })
  expect(redirect).toHaveBeenCalledWith('/projects?page=3')
})
```

- [ ] **Step 2: Run tests and confirm red**

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze test -- 'app/(shell)/projects/page.test.ts' 'app/(shell)/my-page/page.test.ts'
```

Expected: `/projects` is missing and `/my-page` still renders account UI.

- [ ] **Step 3: Create the project page and server redirect**

```tsx
export const metadata: Metadata = { ...noIndexMetadata, title: '내 프로젝트' }

export default function ProjectsPage() {
  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-[1296px] space-y-8 px-8 pb-8 pt-10">
        <PageTitle
          title="내 프로젝트"
          description="완료된 프로젝트 결과를 다시 확인하세요."
        />
        <Suspense fallback={(
          <div className="relative min-h-[440px]">
            <AnalysisLoadingOverlay
              visible
              label="완료된 프로젝트를 불러오는 중입니다"
              stageLabel="잠시만 기다려 주세요."
            />
          </div>
        )}>
          <ProjectHistoryList />
        </Suspense>
      </div>
      <HomeFooter />
    </div>
  )
}
```

`/projects` page must not import `CreditAccountSection`.

```tsx
export default async function MyPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const { page } = await searchParams
  const suffix = /^\d+$/.test(page ?? '') && Number(page) > 1 ? `?page=${page}` : ''
  redirect(`/projects${suffix}`)
}
```

- [ ] **Step 4: Change pagination URLs and isolate the user cache**

In `ProjectHistoryList.tsx`, replace both `/my-page?page=` occurrences with `/projects?page=` and change the key to:

```ts
function projectHistoryQueryKey(userKey: string | null, page: number, size: number) {
  return ['project-history', userKey, page, size] as const
}

const user = useAuthStore((state) => state.user)
const userKey = user?.email ?? null
const historyQuery = useQuery({
  queryKey: projectHistoryQueryKey(userKey, apiPage, PROJECT_HISTORY_PAGE_SIZE),
  queryFn: () => getProjectHistory({ page: apiPage, size: PROJECT_HISTORY_PAGE_SIZE }),
  enabled: userKey !== null,
  staleTime: PROJECT_HISTORY_CACHE_TTL_MS,
  gcTime: PROJECT_HISTORY_GC_TIME_MS,
})
```

Use the same `userKey` in prefetch keys. Add a component test that changes from `first@example.com` to `second@example.com` and proves the second render does not reuse the first user's cached projects.

- [ ] **Step 5: Verify and commit route slice**

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze test -- \
  'app/(shell)/projects/page.test.ts' \
  'app/(shell)/my-page/page.test.ts' \
  lib/services/mappers/projectHistoryMapper.test.ts \
  features/projectHistory/ui/ProjectHistoryList.test.tsx
pnpm --filter bukae_analyze typecheck
git add 'apps/bukae_analyze/app/(shell)/projects' \
  'apps/bukae_analyze/app/(shell)/my-page/page.tsx' \
  'apps/bukae_analyze/app/(shell)/my-page/page.test.ts' \
  apps/bukae_analyze/features/projectHistory/ui/ProjectHistoryList.tsx \
  apps/bukae_analyze/features/projectHistory/ui/ProjectHistoryList.test.tsx
git commit -m "[analyze] feat: 완료 프로젝트 전용 경로로 분리"
```

---

### Task 4: 접근 가능한 설정 모달 shell과 프로필 드롭다운

**Files:**
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/hooks/useDialogFocus.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/hooks/useDialogFocus.test.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SettingsDialogFrame.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SettingsDialogFrame.test.tsx`

**Interfaces:**
- Consumes: open/close state, settings trigger ref, and a complete panel map supplied by the composition component.
- Produces: `SettingsDialogFrame({ open, onClose, returnFocusRef, panels })` without exposing it from Header yet.
- Uses local tab IDs `account | subscription-credit | billing`; no URL or Zustand state.

- [ ] **Step 1: Write failing dialog interaction tests**

```tsx
it('switches tabs, closes with Escape, and restores trigger focus', async () => {
  render(<SettingsDialogFrame open panels={panels} {...handlers} />)
  await userEvent.click(screen.getByRole('tab', { name: '결제 및 청구' }))
  expect(screen.getByRole('tab', { name: '결제 및 청구' }))
    .toHaveAttribute('aria-selected', 'true')
  await userEvent.keyboard('{Escape}')
  expect(handlers.onClose).toHaveBeenCalledOnce()
})
```

Also test close-button/backdrop close, inside click not closing, body overflow restoration, Tab wrapping, focus return, ArrowLeft/ArrowRight/Home/End tab navigation, and account-tab reset after reopen.

- [ ] **Step 2: Run tests and confirm red**

```bash
pnpm --filter bukae_analyze test -- features/settings/hooks/useDialogFocus.test.tsx features/settings/ui/SettingsDialogFrame.test.tsx
```

Expected: settings files are missing.

- [ ] **Step 3: Implement focus and scroll management without a dependency**

```ts
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

interface UseDialogFocusOptions {
  open: boolean
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
}

export function useDialogFocus(options: UseDialogFocusOptions) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const { open, onClose, returnFocusRef } = options

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusable = () => Array.from(
      dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [],
    )
    const frame = window.requestAnimationFrame(() => {
      focusable()[0]?.focus()
    })
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items.length) {
        event.preventDefault()
        return
      }
      const first = items[0]
      const last = items.at(-1)!
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      returnFocusRef.current?.focus()
    }
  }, [onClose, open, returnFocusRef])

  return dialogRef
}
```

The implementation must attach and remove one `keydown` listener per open cycle and restore the previous `document.body.style.overflow` value.

- [ ] **Step 4: Implement the desktop dialog frame**

```ts
const SETTINGS_TABS = [
  { id: 'account', label: '계정' },
  { id: 'subscription-credit', label: '구독 및 크레딧' },
  { id: 'billing', label: '결제 및 청구' },
] as const
```

Use a full-screen `z-[100]` backdrop, `max-w-[960px]`, `max-h-[680px]`, minimum 32px viewport margin, 220px fixed sidebar, and right-pane-only scrolling. Dialog semantics: `role="dialog"`, `aria-modal="true"`, `aria-labelledby="settings-dialog-title"`. Tabs use `role="tab"`, `aria-selected`, `aria-controls`; panels use `role="tabpanel"`.

Add a top-right close button with accessible name `설정 닫기`. The tablist handles ArrowLeft/ArrowRight with wraparound and Home/End jumps while moving focus and selection together. Text labels must communicate active/payment/refund state without relying on color.

```tsx
onMouseDown={(event) => {
  if (event.target === event.currentTarget) onClose()
}}
```

- [ ] **Step 5: Keep the primitive non-user-facing until all panels exist**

The frame accepts a complete panel map:

```ts
type SettingsTabId = 'account' | 'subscription-credit' | 'billing'

interface SettingsDialogFrameProps {
  open: boolean
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
  panels: Record<SettingsTabId, ReactNode>
}
```

Task 4 does not modify `Header.tsx`; this prevents empty or nonfunctional tabs from becoming reachable between commits.

- [ ] **Step 6: Verify and commit modal shell**

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze test -- features/settings/hooks/useDialogFocus.test.tsx features/settings/ui/SettingsDialogFrame.test.tsx
pnpm --filter bukae_analyze typecheck
git add apps/bukae_analyze/features/settings
git commit -m "[analyze] feat: 접근 가능한 설정 모달 프레임 추가"
```

---

### Task 5: 계정·구독·크레딧 settings panels

**Files:**
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/AccountSettingsPanel.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/AccountSettingsPanel.test.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SubscriptionCreditSettingsPanel.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SubscriptionCreditSettingsPanel.test.tsx`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/creditAccount/lib/createCreditAccountViewModel.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/creditAccount/lib/createCreditAccountViewModel.test.ts`

**Interfaces:**
- Account panel consumes `CurrentUser` and shared logout state/handler.
- Subscription panel consumes existing `useCreditAccount()` and `CreditAccountViewModel`.
- No new server state or client source of truth.

- [ ] **Step 1: Write failing panel tests**

```ts
expect(screen.getByText('박희웅')).toBeVisible()
expect(screen.getByText('heewung0105@gmail.com')).toBeVisible()
expect(screen.getByText('Google 계정으로 로그인됨')).toBeVisible()
expect(screen.queryByRole('button', { name: '회원탈퇴' })).not.toBeInTheDocument()
```

For active Pro:

```ts
expect(screen.getByText('Pro 월간')).toBeVisible()
expect(screen.getByText('이용 중')).toBeVisible()
expect(screen.getByText('Beta 크레딧')).toBeVisible()
expect(screen.getByText('Pro 크레딧')).toBeVisible()
expect(screen.getByText('충전 크레딧')).toBeVisible()
expect(screen.queryByRole('button', { name: /해지|철회|충전/ })).not.toBeInTheDocument()
```

- [ ] **Step 2: Run tests and confirm red**

```bash
pnpm --filter bukae_analyze test -- features/settings/ui/AccountSettingsPanel.test.tsx features/settings/ui/SubscriptionCreditSettingsPanel.test.tsx features/creditAccount/lib/createCreditAccountViewModel.test.ts
```

- [ ] **Step 3: Implement read-only account identity**

Render Google profile image or initial fallback, name, email, `Google 계정으로 로그인됨`, and shared logout. If email is null, render `이메일 정보를 불러오지 못했습니다`. Membership deletion stays absent until preflight/reauth/deletion APIs exist.

- [ ] **Step 4: Make unsupported credit actions absent**

Change action view model to nullable supported navigation:

```ts
export interface AccountActionViewModel {
  href: string
  label: string
}

subscriptionAction: state === 'BETA_OR_NO_CURRENT' && account.purchaseEnabled
  ? { href: '/pricing', label: 'Pro 구독하기' }
  : null,
topUpAction: null,
```

Do not render disabled cancellation, resume, refund, deletion, or Top-up controls.

- [ ] **Step 5: Implement stacked subscription and credit cards**

```tsx
<div className="space-y-4">
  <SubscriptionSettingsCard viewModel={viewModel} />
  <CreditSettingsCard viewModel={viewModel} />
</div>
```

Define both card functions privately inside `SubscriptionCreditSettingsPanel.tsx`; do not create unlisted files. Display subscription state/period, spendable total, bucket `available` values, and nearest expiry. Query loading/error/retry stays inside this tab. `reserved` and `refundHeld` never appear as spendable.

- [ ] **Step 6: Verify and commit standalone account/credit panels**

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze test -- \
  features/settings/ui/AccountSettingsPanel.test.tsx \
  features/settings/ui/SubscriptionCreditSettingsPanel.test.tsx \
  features/creditAccount/lib/createCreditAccountViewModel.test.ts
pnpm --filter bukae_analyze typecheck
git add apps/bukae_analyze/features/settings/ui \
  apps/bukae_analyze/features/creditAccount/lib/createCreditAccountViewModel.ts \
  apps/bukae_analyze/features/creditAccount/lib/createCreditAccountViewModel.test.ts
git commit -m "[analyze] feat: 설정 계정과 구독 크레딧 정보 추가"
```

---

### Task 6: 결제 목록 → 같은 pane 상세 UI

**Files:**
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/billing/hooks/useBillingTransactions.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/billing/hooks/useBillingTransaction.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/billing/hooks/billingQueries.test.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/billing/lib/createBillingViewModel.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/billing/lib/createBillingViewModel.test.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/billing/ui/BillingTransactionList.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/billing/ui/BillingTransactionDetail.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/billing/ui/BillingTransactionList.test.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/billing/ui/BillingTransactionDetail.test.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/BillingSettingsPanel.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/BillingSettingsPanel.test.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SettingsDialog.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SettingsDialog.test.tsx`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/_components/Header.tsx`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/auth/hooks/state/useHeaderProfile.ts`

**Interfaces:**
- Query keys: `['billing-transactions', userKey, page, size]` and `['billing-transaction', userKey, transactionId]`.
- Billing pane owns `selectedTransactionId: string | null`; no URL or Zustand state.
- Receipt link renders only for `!testPayment && receiptUrl !== null`.
- `SettingsDialog` supplies all three real panels to `SettingsDialogFrame`, then Header exposes the entry.

- [ ] **Step 1: Write failing display and query-key tests**

```ts
expect(createBillingSummaryViewModel(manualTransaction)).toMatchObject({
  productLabel: 'Pro 6개월',
  amountLabel: '41,400원',
  statusLabel: '결제 완료',
  testLabel: '테스트 결제내역',
})

expect(createBillingDetailViewModel(manualDetail)).toMatchObject({
  canOpenReceipt: false,
  receiptNotice: '법적 영수증이 아닙니다',
})
```

Hook tests assert the authenticated email is present in both query keys and requests are disabled when the user key is null.

- [ ] **Step 2: Run tests and confirm red**

```bash
pnpm --filter bukae_analyze test -- features/billing features/settings/ui/BillingSettingsPanel.test.tsx
```

- [ ] **Step 3: Implement exhaustive display mappings**

```ts
const PAYMENT_STATUS_LABELS: Record<PaymentTransactionStatus, string> = {
  CREATED: '결제 대기',
  PAID: '결제 완료',
  FAILED: '결제 실패',
  REFUND_PENDING: '환불 처리 중',
  REFUNDED: '환불 완료',
  REVIEW_REQUIRED: '검토 필요',
}

const canOpenReceipt = !detail.testPayment && detail.receiptUrl !== null
const receiptNotice = detail.testPayment
  ? '법적 영수증이 아닙니다'
  : detail.receiptUrl === null
    ? '제공 가능한 영수증이 없습니다'
    : null
```

Use `Intl.NumberFormat('ko-KR')` for KRW and `Intl.DateTimeFormat('ko-KR')` for dates. Invalid dates render `-`.

- [ ] **Step 4: Implement user-scoped query hooks**

```ts
export function useBillingTransactions(page = 0, size = 20) {
  const user = useAuthStore((state) => state.user)
  const userKey = user?.email ?? null
  return useQuery({
    queryKey: ['billing-transactions', userKey, page, size],
    queryFn: () => getBillingTransactions({ page, size }),
    enabled: userKey !== null,
    staleTime: 30_000,
    retry: false,
  })
}

export function useBillingTransaction(transactionId: string | null) {
  const user = useAuthStore((state) => state.user)
  const userKey = user?.email ?? null
  return useQuery({
    queryKey: ['billing-transaction', userKey, transactionId],
    queryFn: () => getBillingTransaction(transactionId!),
    enabled: userKey !== null && transactionId !== null,
    staleTime: 30_000,
    retry: false,
  })
}
```

- [ ] **Step 5: Implement latest-first list and local states**

Each row is a `<button type="button">` with product, date, amount, status in its accessible name. Test transactions show a badge. Empty state is `아직 결제내역이 없습니다`; a `/pricing` link is shown only when existing account policy permits purchase. Error retry and pagination stay inside the billing tab.

- [ ] **Step 6: Implement same-pane detail and legal receipt boundary**

The `뒤로` button clears `selectedTransactionId`. Render product, service period, original/refunded/remaining amount, payment and refund status, timestamps, and `displayReference`.

```ts
const [receiptCopyStatus, setReceiptCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

const copyReceiptUrl = async () => {
  if (!viewModel.receiptUrl) return
  try {
    await navigator.clipboard.writeText(viewModel.receiptUrl)
    setReceiptCopyStatus('copied')
  } catch {
    setReceiptCopyStatus('failed')
  }
}
```

```tsx
{viewModel.canOpenReceipt ? (
  <div className="flex items-center gap-2">
    <a href={viewModel.receiptUrl!} target="_blank" rel="noopener noreferrer">
      PG 영수증 보기
    </a>
    <button
      type="button"
      onClick={() => { void copyReceiptUrl() }}
    >
      영수증 링크 복사
    </button>
    <span role="status">
      {receiptCopyStatus === 'copied'
        ? '영수증 링크를 복사했습니다'
        : receiptCopyStatus === 'failed'
          ? '링크를 복사하지 못했습니다'
          : ''}
    </span>
  </div>
) : viewModel.receiptNotice ? (
  <p>{viewModel.receiptNotice}</p>
) : null}
```

Refund is read-only. Show processing/completed/review state when `refundStatus !== 'NONE'`; do not render a request button.

- [ ] **Step 7: Add component cases and verify**

Required cases: manual/no receipt; PG/HTTPS receipt; receipt-link clipboard copy success/failure notice; PG/no URL; list empty; list error/retry; row → detail → back; billing failure does not close dialog.

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze test -- features/billing features/settings/ui/BillingSettingsPanel.test.tsx
pnpm --filter bukae_analyze typecheck
```

- [ ] **Step 8: Compose all panels and expose the Header entry**

`SettingsDialog.tsx` passes these real panels to `SettingsDialogFrame`:

```tsx
<SettingsDialogFrame
  open={open}
  onClose={onClose}
  returnFocusRef={returnFocusRef}
  panels={{
    account: (
      <AccountSettingsPanel
        user={user}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
      />
    ),
    'subscription-credit': <SubscriptionCreditSettingsPanel />,
    billing: <BillingSettingsPanel />,
  }}
/>
```

Extend `HeaderProfileState` with `email`. Keep plan/credits summary. Header menu entries are exactly:

```tsx
<Link href="/projects">내 프로젝트</Link>
<button ref={settingsButtonRef} type="button" onClick={() => setSettingsOpen(true)}>
  설정
</button>
<button type="button" onClick={handleLogout} disabled={isLoggingOut}>
  {isLoggingOut ? '로그아웃 중' : '로그아웃'}
</button>
```

Render `SettingsDialog` as a sibling of the dropdown and pass the same logout handler/pending state. `SettingsDialog.test.tsx` proves the three nonempty panels exist and reopening resets to `계정`.

- [ ] **Step 9: Commit billing UI and settings entry slice**

```bash
git add apps/bukae_analyze/features/billing \
  apps/bukae_analyze/features/settings/ui/BillingSettingsPanel.tsx \
  apps/bukae_analyze/features/settings/ui/BillingSettingsPanel.test.tsx \
  apps/bukae_analyze/features/settings/ui/SettingsDialog.tsx \
  apps/bukae_analyze/features/settings/ui/SettingsDialog.test.tsx \
  'apps/bukae_analyze/app/(shell)/_components/Header.tsx' \
  apps/bukae_analyze/features/auth/hooks/state/useHeaderProfile.ts
git commit -m "[analyze] feat: 설정 결제 내역과 상세 화면 연결"
```

---

### Task 7: Mock API와 desktop E2E

**Files:**
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/mock-api/src/main.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/specs/credit-account.spec.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/specs/settings-billing.spec.ts`

**Interfaces:**
- Mock API mirrors Task 1 exactly and uses fixture-specific values.
- E2E validates desktop only.

- [ ] **Step 1: Add stable mock list/detail fixtures**

```ts
const MANUAL_TRANSACTION_ID = '11111111-1111-4111-8111-111111111141'
const PG_TRANSACTION_ID = '11111111-1111-4111-8111-111111111142'
```

Manual detail: `testPayment: true`, `receiptUrl: null`, amount `41400`. PG detail: `testPayment: false`, `receiptUrl: 'https://receipt.example.test/pg-transaction'`, amount `13800`. Unknown IDs return 404.

- [ ] **Step 2: Rewrite old account assertions around the new IA**

`credit-account.spec.ts` visits `/projects`, opens settings, then checks Beta/active/cancel-scheduled/restricted account fixtures in `구독 및 크레딧`. Remove assumptions that credit cards live on `/my-page`.

- [ ] **Step 3: Add end-to-end settings and billing flow**

```ts
await page.goto('/projects')
await expect(page.getByRole('heading', { name: '내 프로젝트' })).toBeVisible()
await page.getByRole('button', { name: /E2E Tester/ }).hover()
await page.getByRole('button', { name: '설정' }).click()

const dialog = page.getByRole('dialog', { name: '설정' })
await expect(dialog.getByText('Google 계정으로 로그인됨')).toBeVisible()
await dialog.getByRole('tab', { name: '결제 및 청구' }).click()
await dialog.getByRole('button', { name: /Pro 6개월.*41,400원/ }).click()
await expect(dialog.getByText('법적 영수증이 아닙니다')).toBeVisible()
await expect(dialog.getByRole('link', { name: 'PG 영수증 보기' })).toHaveCount(0)
```

Open the PG fixture separately and assert exact `href`, `_blank`, and `noopener noreferrer`.

- [ ] **Step 4: Verify redirect, focus, layout, and console health**

At `1024x768`, assert `/my-page?page=2` redirects to `/projects?page=2`; Escape closes the dialog and restores focus to `설정`; no horizontal overflow; right pane scrolls; no unexpected page or console errors.

- [ ] **Step 5: Run and commit E2E**

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze typecheck:mock-api
pnpm --filter bukae_analyze exec playwright test \
  e2e/specs/credit-account.spec.ts \
  e2e/specs/settings-billing.spec.ts
git add apps/bukae_analyze/e2e/mock-api/src/main.ts \
  apps/bukae_analyze/e2e/specs/credit-account.spec.ts \
  apps/bukae_analyze/e2e/specs/settings-billing.spec.ts
git commit -m "[analyze] test: 설정과 결제내역 사용자 흐름 검증"
```

---

### Task 8: Cross-Repo 최종 검증과 lifecycle 체크포인트

**Files:**
- Modify: `/Users/phw/bukae_client/docs/superpowers/plans/2026-07-15-billing-subscription-lifecycle-plan.md`
- Modify only when execution changes a contract: `/Users/phw/bukae_client/docs/superpowers/plans/2026-07-16-account-billing-settings-modal-plan.md`

**Interfaces:**
- Consumes: Tasks 1–7 commits.
- Produces: reproducible evidence and updated Task 4 status.
- Stop condition: no deploy, DB mutation, push, or real purchase enablement.

- [ ] **Step 1: Run full relevant Backend verification**

```bash
cd /Users/phw/bukae-backend
java -version
python3 scripts/check_agent_docs.py
cd api-server
./gradlew test
```

Expected: Java 21 and all commands exit `0`.

- [ ] **Step 2: Run full relevant Frontend verification**

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze lint
pnpm --filter bukae_analyze typecheck
pnpm --filter bukae_analyze test
pnpm --filter bukae_analyze typecheck:mock-api
pnpm --filter bukae_analyze exec next build --webpack
```

Expected: all commands exit `0`. Record attempted-but-blocked checks separately with the exact missing prerequisite.

- [ ] **Step 3: Perform human desktop smoke**

Confirm: dropdown summary retained; `/projects` completed-only; three settings tabs; focus trap/return; read-only Google account; stacked subscription/credit cards; manual legal-receipt warning; PG receipt link only with URL; unsupported mutations absent.

- [ ] **Step 4: Update the parent lifecycle plan**

In `2026-07-15-billing-subscription-lifecycle-plan.md`:

- link this detailed plan from Task 4;
- mark transaction list/detail, test-payment distinction, owner 404, and settings billing pane complete only when evidence passed;
- record `/projects` and settings modal IA;
- keep cancellation, refund request, Top-up purchase, deletion, actual PG, renewal, and Pro entitlement unchecked.

- [ ] **Step 5: Commit documentation checkpoint**

```bash
cd /Users/phw/bukae_client
git add docs/superpowers/plans/2026-07-15-billing-subscription-lifecycle-plan.md \
  docs/superpowers/plans/2026-07-16-account-billing-settings-modal-plan.md
git commit -m "[analyze] docs: 설정 결제내역 구현 결과 반영"
```

- [ ] **Step 6: Report exact evidence and stop**

Report Backend/Frontend branch, commit hashes, changed files, passed commands, blocked commands, DB schema audit result, and remaining risks. Do not deploy or enable purchase.

---

## Scope After This Plan

This plan intentionally does not implement:

1. cancellation/resume mutations;
2. refund quote/request or provider reconciliation UI;
3. Pro Top-up purchase/refund;
4. account-deletion preflight, Google reauthentication, anonymization, and session revocation;
5. actual PG adapter, webhook, provider fields, receipt persistence, and production enablement;
6. renewal failure, grace period, user notifications, and admin reconciliation;
7. in-progress project re-entry and Pro early-access entitlement.

Each requires a separate approved contract and, where applicable, DB/migration/deployment investigation before implementation.
