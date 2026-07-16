# Account Withdrawal and Re-registration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add safe account withdrawal, immediate session revocation, asynchronous project cleanup, and same-Google-account re-registration without a second Beta credit grant.

**Architecture:** Backend owns withdrawal eligibility and state transition. One locked transaction rechecks blockers, records an HMAC identity tombstone, anonymizes the user, closes spendable credit, revokes refresh sessions, and enqueues cleanup. A scheduler deletes both Supabase project prefixes and then project rows. Frontend only presents the server-authoritative check and clears all local auth/cache state after `204`.

**Tech Stack:** Spring Boot, Spring Security Resource Server, JPA/PostgreSQL, Supabase Storage REST API, Next.js 16, React Query, Zustand, Zod, Vitest, Playwright.

## Global Constraints

- No hard delete of `users` or billing/refund audit rows.
- No Google reauthentication in the withdrawal UI.
- Same Google `provider + subject` may create a new user after withdrawal, but receives no Beta initial grant and recovers no old project or credit.
- Never store raw Google subject or email in the tombstone. Use HMAC-SHA-256 with a production secret distinct from JWT and refresh-token secrets.
- `DELETE /api/v1/users/me` must repeat the blocker check while holding the user row lock.
- Existing access JWTs must fail immediately after withdrawal; no cache on this validator.
- Storage network calls must not run inside the withdrawal DB transaction.
- Do not add PG cancellation or billing-key deletion. Current manual adapter has none. Add those later through the cleanup/outbox boundary.
- Do not alter or apply production DDL until Task 1 audit passes.
- Backend and Frontend commits stay in their owning repositories.

---

## Task 1: Audit the live schema before destructive cleanup work

**Files:**

- Create after query execution: `/Users/phw/bukae-backend/docs/reports/2026-07-16-account-withdrawal-schema-audit.md`
- Inspect: `/Users/phw/bukae-backend/ops/database/*.sql`

- [ ] Run the following read-only query in the target Supabase SQL editor and save the result counts, column shapes, and FK delete rules in the report. Redact user values; retain only schema metadata and aggregate counts.

```sql
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN (
    'users', 'projects', 'refresh_tokens', 'subscriptions',
    'subscription_periods', 'payment_transactions', 'top_up_purchases',
    'user_credits', 'credit_buckets', 'credit_events', 'credit_allocations',
    'credit_history'
  )
ORDER BY table_name, ordinal_position;

SELECT tc.table_name,
       kcu.column_name,
       ccu.table_name AS referenced_table,
       ccu.column_name AS referenced_column,
       tc.constraint_name,
       rc.delete_rule
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON tc.constraint_name = kcu.constraint_name
 AND tc.constraint_schema = kcu.constraint_schema
JOIN information_schema.constraint_column_usage ccu
  ON tc.constraint_name = ccu.constraint_name
 AND tc.constraint_schema = ccu.constraint_schema
JOIN information_schema.referential_constraints rc
  ON tc.constraint_name = rc.constraint_name
 AND tc.constraint_schema = rc.constraint_schema
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND (ccu.table_name IN ('users', 'projects') OR tc.table_name IN (
    'refresh_tokens', 'subscriptions', 'subscription_periods',
    'payment_transactions', 'top_up_purchases', 'user_credits',
    'credit_buckets', 'credit_events', 'credit_allocations', 'credit_history'
  ))
ORDER BY referenced_table, tc.table_name, tc.constraint_name;

SELECT status, count(*) FROM public.users GROUP BY status ORDER BY status;
SELECT status, count(*) FROM public.projects GROUP BY status ORDER BY status;
SELECT status, count(*) FROM public.subscriptions GROUP BY status ORDER BY status;
SELECT status, count(*) FROM public.payment_transactions GROUP BY status ORDER BY status;
SELECT status, count(*) FROM public.top_up_purchases GROUP BY status ORDER BY status;
SELECT status, count(*) FROM public.credit_events GROUP BY status ORDER BY status;

SELECT surface, count(*) AS pii_hits
FROM (
  SELECT 'generated_artifacts.metadata' AS surface
  FROM public.generated_artifacts
  WHERE metadata::text ~* '(email|phone|providerId|access_token)'
  UNION ALL
  SELECT 'generation_views.artifact_manifest'
  FROM public.generation_views
  WHERE artifact_manifest::text ~* '(email|phone|providerId|access_token)'
  UNION ALL
  SELECT 'project_workflow_outbox.payload'
  FROM public.project_workflow_outbox
  WHERE payload::text ~* '(email|phone|providerId|access_token)'
) pii
GROUP BY surface
ORDER BY surface;
```

- [ ] Record these pass conditions in the report:

  - all listed tables and expected UUID user/project keys exist;
  - every direct child of `projects` is either `ON DELETE CASCADE` or has an explicit repository delete step;
  - billing/refund FK delete rules are recorded; because this feature never deletes `users`, withdrawal preserves those rows regardless of their current `ON DELETE` rule;
  - JSONB PII matches are zero, or each matching key has an explicit scrub/delete owner;
  - status values are representable by current Java enums.

- [ ] Stop condition: if any project child FK is neither cascade nor covered by an exact delete step, or JSONB contains unexplained identity data, stop after this task. Do not write or apply migration SQL. Main must revise the cleanup delete order from the captured constraint names.

- [ ] Commit only the sanitized audit report.

```bash
git add docs/reports/2026-07-16-account-withdrawal-schema-audit.md
git commit -m "[backend] docs: 회원탈퇴 스키마 감사 기록"
```

---

## Task 2: Add additive account lifecycle schema and production secret

**Files:**

- Create: `/Users/phw/bukae-backend/ops/database/2026-07-16-account-withdrawal-lifecycle.sql`
- Modify: `/Users/phw/bukae-backend/ops/database/README.md`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/resources/application.properties`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/resources/application-prod.properties`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/config/ProductionSecurityConfigValidator.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/config/ProductionSecurityConfigValidatorTest.java`
- Modify: `/Users/phw/bukae-backend/.github/workflows/deploy-api.yml`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/account/AccountIdentityTombstone.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/account/AccountWithdrawalCleanup.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/account/AccountWithdrawalCleanupStatus.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/account/AccountIdentityTombstoneRepository.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/account/AccountWithdrawalCleanupRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/account/User.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/repository/account/AccountWithdrawalPostgresTest.java`

- [ ] Write the PostgreSQL integration test first. It must fail before the DDL/entity changes and prove:

  - `users.withdrawn_at`, `anonymized_at`, `access_revoked_at`, and `beta_initial_grant_eligible` map under `ddl-auto=validate`;
  - `(provider, provider_subject_hash)` is unique;
  - one cleanup row exists per withdrawn user;
  - `ACCOUNT_WITHDRAWAL` is accepted by `ck_credit_events_type_v2` while non-enum values are rejected;
  - billing rows remain when a user becomes `WITHDRAWN`;
  - no table introduced here cascades deletion of `users`.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew postgresTest --tests '*AccountWithdrawalPostgresTest' --rerun-tasks
```

Expected before implementation: missing columns/tables or unmapped entities.

- [ ] Add one transactional, idempotent DDL with `SET LOCAL lock_timeout = '5s'`:

```sql
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS withdrawn_at timestamptz,
  ADD COLUMN IF NOT EXISTS anonymized_at timestamptz,
  ADD COLUMN IF NOT EXISTS access_revoked_at timestamptz,
  ADD COLUMN IF NOT EXISTS beta_initial_grant_eligible boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.account_identity_tombstones (
  tombstone_id uuid PRIMARY KEY,
  provider varchar(20) NOT NULL,
  provider_subject_hash varchar(64) NOT NULL,
  withdrawn_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  beta_granted boolean NOT NULL,
  retention_until timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT uk_account_identity_tombstones_identity
    UNIQUE (provider, provider_subject_hash)
);

CREATE TABLE IF NOT EXISTS public.account_withdrawal_cleanups (
  cleanup_id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  status varchar(30) NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL,
  processing_started_at timestamptz,
  last_error text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT uk_account_withdrawal_cleanups_user UNIQUE (user_id),
  CONSTRAINT ck_account_withdrawal_cleanups_status CHECK (
    status IN ('PENDING', 'PROCESSING', 'RETRYABLE_FAILED', 'REVIEW_REQUIRED', 'COMPLETED')
  )
);

CREATE INDEX IF NOT EXISTS idx_account_withdrawal_cleanups_due
  ON public.account_withdrawal_cleanups (status, next_attempt_at, cleanup_id);

ALTER TABLE public.credit_events
  DROP CONSTRAINT IF EXISTS ck_credit_events_type,
  DROP CONSTRAINT IF EXISTS ck_credit_events_type_v2;
ALTER TABLE public.credit_events
  ADD CONSTRAINT ck_credit_events_type_v2 CHECK (
    event_type IN (
      'GRANT', 'RESERVATION', 'USE', 'SYSTEM_REFUND', 'PURCHASE_REFUND',
      'SUBSCRIPTION_REFUND', 'EXPIRY', 'ADMIN_ADJUSTMENT', 'ACCOUNT_WITHDRAWAL'
    )
  );
```

`retention_until` stays nullable and no automatic tombstone purge is added. Production retention policy remains a legal/operations release gate, not guessed application logic.

- [ ] Map timestamps as `Instant`. Add these `User` methods instead of exposing setters:

```java
public void markBetaInitialGrantIneligible() {
    this.betaInitialGrantEligible = false;
}

public void withdraw(Instant now) {
    this.status = UserStatus.WITHDRAWN;
    this.withdrawnAt = now;
    this.anonymizedAt = now;
    this.accessRevokedAt = now;
    this.email = "withdrawn+" + id + "@deleted.bukae.invalid";
    this.name = "탈퇴한 사용자";
    this.profileImageUrl = null;
    this.provider = "withdrawn";
    this.providerId = id.toString();
}
```

- [ ] Add `app.security.account-identity-pepper=${APP_ACCOUNT_IDENTITY_PEPPER:dev-only-account-identity-32-byte-key}` only for local/default configuration. Production property must require `${APP_ACCOUNT_IDENTITY_PEPPER}`. Add the property to `REQUIRED_SECRET_KEYS` and deploy env generation. Production value must be at least 32 bytes and `ProductionSecurityConfigValidator` must reject equality with `app.jwt.secret`, `app.security.refresh-token.pepper`, or `app.security.cookie-signing-secret`.

- [ ] Run focused and PostgreSQL validation.

```bash
cd /Users/phw/bukae-backend
python3 scripts/check_agent_docs.py
cd api-server
./gradlew test --tests '*ProductionSecurityConfigValidatorTest'
./gradlew postgresTest --tests '*AccountWithdrawalPostgresTest' --rerun-tasks
```

- [ ] Commit.

```bash
git add ops/database/2026-07-16-account-withdrawal-lifecycle.sql ops/database/README.md \
  api-server/src/main api-server/src/test .github/workflows/deploy-api.yml
git commit -m "[backend] feat: 회원탈퇴 수명주기 스키마 추가"
```

---

## Task 3: Prevent duplicate Beta grants on same-identity re-registration

**Files:**

- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/account/AccountIdentityHasher.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/account/UserRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/security/oauth/OAuth2UserProcessingService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/credit/BetaCreditGrantService.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountIdentityHasherTest.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/security/oauth/OAuth2UserProcessingServiceTest.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/credit/BetaCreditGrantServiceTest.java`

- [ ] Write tests for deterministic HMAC output, different peppers/subjects, and absence of raw subject in the digest.

- [ ] Implement only this interface, using JCA `Mac` with `HmacSHA256` and lowercase hex. Add no crypto dependency.

```java
public String hash(String provider, String providerSubject)
```

Canonical input is `provider.trim().toLowerCase(Locale.ROOT) + "\n" + providerSubject.trim()` encoded as UTF-8.

- [ ] Add repository methods:

```java
@EntityGraph(attributePaths = "roles")
Optional<User> findWithRolesByProviderAndProviderId(String provider, String providerId);

Optional<User> findByEmail(String email);

@Query("select u.betaInitialGrantEligible from User u where u.id = :userId")
Optional<Boolean> findBetaInitialGrantEligible(@Param("userId") UUID userId);
```

- [ ] Change OAuth processing order:

  1. Find active account by exact provider/provider subject.
  2. If absent, reject an active same-email account owned by another provider identity.
  3. HMAC the provider identity and check the tombstone.
  4. Create a fresh user. If tombstone exists, call `markBetaInitialGrantIneligible()`.
  5. Never revive the old `WITHDRAWN` row and never restore its project or credit.

- [ ] Change `BetaCreditGrantService.ensureGranted` so an ineligible user still gets a zero-balance wallet but no Beta bucket/event/history. Check eligibility before creating the grant key. Tombstone lookup or eligibility lookup failure must fail closed.

- [ ] Prove four cases:

  - first Google identity receives one Beta grant;
  - repeat balance lookup stays idempotent;
  - withdrawn same identity re-registers as a new user with zero Beta credit;
  - different Google identity receives the normal first grant.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*AccountIdentityHasherTest' \
  --tests '*OAuth2UserProcessingServiceTest' \
  --tests '*BetaCreditGrantServiceTest'
```

- [ ] Commit.

```bash
git add api-server/src/main api-server/src/test
git commit -m "[backend] feat: 재가입 Beta 중복 지급 차단"
```

---

## Task 4: Reject withdrawn access JWTs immediately

**Files:**

- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/security/jwt/UserAccessTokenValidator.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/account/UserRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/config/SecurityConfig.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/security/jwt/UserAccessTokenValidatorTest.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/config/SecurityConfigTest.java`

- [ ] Add a minimal projection:

```java
interface UserAccessState {
    UserStatus getStatus();
    Instant getAccessRevokedAt();
}

@Query("select u.status as status, u.accessRevokedAt as accessRevokedAt from User u where u.id = :userId")
Optional<UserAccessState> findAccessState(@Param("userId") UUID userId);
```

- [ ] Write validator tests first. Reject malformed UUID subject, missing user, non-`ACTIVE` user, missing `iat`, and `iat <= accessRevokedAt`. Accept only an active user whose `iat` is later than any revocation timestamp.

- [ ] Implement `OAuth2TokenValidator<Jwt>`. Keep `JwtPrincipalAuthenticationConverter` pure and unchanged. Do not cache repository results.

- [ ] Append the validator to the existing issuer/timestamp/audience validator list in `SecurityConfig.jwtDecoder()`.

```java
decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(List.of(
    JwtValidators.createDefaultWithIssuer(jwtIssuer),
    timestampValidator,
    audienceValidator,
    userAccessTokenValidator
)));
```

- [ ] Verify.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*UserAccessTokenValidatorTest' --tests '*SecurityConfigTest'
```

- [ ] Commit.

```bash
git add api-server/src/main api-server/src/test
git commit -m "[backend] fix: 탈퇴 계정 JWT 즉시 차단"
```

---

## Task 5: Implement authoritative withdrawal blockers and API contract

**Files:**

- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/dto/account/WithdrawalBlockerResponse.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/dto/account/WithdrawalCheckResponse.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/account/AccountLifecycleFence.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/account/AccountWithdrawalService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/subscription/SubscriptionRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/billing/PaymentTransactionRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/purchase/TopUpPurchaseRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/repository/ProjectRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/credit/CreditEventRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ProjectService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/billing/ManualSubscriptionPurchaseService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/purchase/TopUpPurchaseApplicationService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/purchase/TopUpPurchaseTransactionService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/subscription/SubscriptionRefundTransactionService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/credit/CreditReservationService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/controller/UserController.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/controller/docs/UserControllerDocs.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalServiceTest.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalConcurrencyPostgresTest.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/controller/UserControllerTest.java`

- [ ] Define the stable response shape:

```java
public record WithdrawalBlockerResponse(String code, String message) {}

public record WithdrawalCheckResponse(
        boolean allowed,
        String code,
        List<WithdrawalBlockerResponse> blockers
) {
    public static WithdrawalCheckResponse allowed() {
        return new WithdrawalCheckResponse(true, "ACCOUNT_WITHDRAWAL_ALLOWED", List.of());
    }
}
```

- [ ] Add repository `exists` queries and tests for these exact blocker codes:

  - `ACTIVE_SUBSCRIPTION`: subscription `ACTIVE` or `CANCEL_SCHEDULED`;
  - `REFUND_IN_PROGRESS`: any subscription/payment/top-up `REFUND_PENDING` or `REVIEW_REQUIRED`;
  - `PAYMENT_IN_PROGRESS`: payment/top-up `CREATED`;
  - `PROJECT_IN_PROGRESS`: project not in `COMPLETED`, `FAILED`, `CANCELLED`;
  - `CREDIT_RESERVATION_IN_PROGRESS`: credit event `RESERVED` or `PARTIALLY_SETTLED`.

Future PG statuses `PENDING` and `UNKNOWN` must be added to the same payment query when those enum values and DB constraints are introduced; do not add unused states now.

- [ ] Add the locked user lookup used by the command path:

```java
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("select u from User u where u.id = :userId")
Optional<User> findByIdForUpdate(@Param("userId") UUID userId);
```

- [ ] Add one shared PostgreSQL transaction fence. `AccountLifecycleFence.lockActive(userId)` first acquires `pg_advisory_xact_lock(hashtextextended(CAST(:userId AS text), 936))`, then verifies the user still exists with `ACTIVE` status. It adds no cache and performs no external I/O.

- [ ] Acquire this fence before the first blocker-producing mutation in:

  - `ProjectService.createProject`;
  - `ManualSubscriptionPurchaseService.purchase`;
  - `TopUpPurchaseApplicationService.request`;
  - `TopUpPurchaseTransactionService.prepareRefund`;
  - `SubscriptionRefundTransactionService.prepare`;
  - `CreditReservationService.reserve`.

`AccountWithdrawalService.withdraw` acquires the same fence before the user row lock and blocker recheck. Paths that already hold another row lock may resolve the user ID first, but must call the fence before changing status or inserting data. This makes the check authoritative against concurrent blocker creation.

Any future PG `PENDING`/`UNKNOWN`, refund, project-resume, or credit-reservation command that can create a withdrawal blocker must acquire this same fence before its first write.

- [ ] Add PostgreSQL concurrency tests with latches for both orderings:

  - blocker creator owns the fence first: withdrawal waits, then returns blocked;
  - withdrawal owns the fence first: withdrawal commits, then blocker creation fails because user is no longer active.

- [ ] Implement:

```java
@Transactional(readOnly = true)
public WithdrawalCheckResponse check(UUID userId)

@Transactional
public WithdrawalCheckResponse withdraw(UUID userId)
```

`withdraw` begins with `AccountLifecycleFence.lockActive(userId)`, then `UserRepository.findByIdForUpdate`, reruns all blocker queries, and returns the latest blocked response without partial writes.

- [ ] Add controller contract:

```text
GET    /api/v1/users/me/withdrawal-check -> 200 WithdrawalCheckResponse
DELETE /api/v1/users/me                  -> 204, or 409 WithdrawalCheckResponse
```

No request body. No internal IDs in blockers.

- [ ] Test all blocker combinations and prove `DELETE` does not trust a previously allowed GET result.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*AccountWithdrawalServiceTest' --tests '*UserControllerTest'
./gradlew postgresTest --tests '*AccountWithdrawalConcurrencyPostgresTest' --rerun-tasks
```

- [ ] Commit.

```bash
git add api-server/src/main api-server/src/test
git commit -m "[backend] feat: 회원탈퇴 사전 점검 API 추가"
```

---

## Task 6: Complete the locked withdrawal transaction

**Files:**

- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/account/AccountWithdrawalCreditService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/account/AccountWithdrawalService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/auth/RefreshSessionService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/credit/CreditBucket.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/credit/CreditEventType.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/credit/CreditBucketRepository.java`
- Modify test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalServiceTest.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalCreditServiceTest.java`

- [ ] Add `CreditEventType.ACCOUNT_WITHDRAWAL` and `CreditBucket.closeForWithdrawal()` that requires `reservedAmount == 0` and `refundHeldAmount == 0`, moves only `availableAmount` to zero, and returns the closed amount.

- [ ] In `AccountWithdrawalCreditService`, lock wallet then all user buckets. Write one settled `ACCOUNT_WITHDRAWAL` event with positive `requestedAmount == committedAmount == closedTotal`, `releasedAmount == 0`, and `balanceSnapshot == 0`; write one allocation per closed bucket with positive allocated/committed amount; write one `CreditHistory` row with negative amount. Then set wallet balance to zero. Assert closed bucket total equals wallet balance before mutation; mismatch aborts the transaction for manual review.

- [ ] Complete `withdraw` in this exact order while the user lock is held:

  1. Acquire the shared account lifecycle advisory fence, lock the user row, then recheck blockers.
  2. Compute the HMAC identity from the still-original provider/provider ID.
  3. Insert the tombstone idempotently, recording whether Beta was ever granted.
  4. Close spendable credit with an audit event.
  5. `RefreshSessionService.revokeAllForUser(userId)`.
  6. `user.withdraw(now)` to set status, security timestamps, and anonymized fields.
  7. Insert one `PENDING` cleanup row with `nextAttemptAt = now`.
  8. Commit, then return `204` from the controller.

- [ ] Prove rollback on any failure, idempotent tombstone/cleanup creation, preserved billing rows, zero spendable balance, revoked refresh families, and anonymized identity.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*AccountWithdrawalServiceTest' \
  --tests '*AccountWithdrawalCreditServiceTest' \
  --tests '*RefreshSessionServiceTest'
```

- [ ] Commit.

```bash
git add api-server/src/main api-server/src/test
git commit -m "[backend] feat: 회원탈퇴 트랜잭션 완성"
```

---

## Task 7: Add idempotent project and Storage cleanup

**Files:**

- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/account/AccountWithdrawalCleanupService.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/scheduler/AccountWithdrawalCleanupScheduler.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ProjectStorageAssetService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/repository/ProjectRepository.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalCleanupServiceTest.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/service/ProjectStorageAssetServiceTest.java`

- [ ] Add internal storage cleanup for both canonical prefixes, with no filename inference:

```text
users/{userId}/projects/{projectId}
projects/{projectId}
```

Reuse existing recursive list and batch delete code. Listing an empty prefix is success. Never accept a caller-supplied arbitrary prefix.

- [ ] Split cleanup into short transactions around external I/O:

  1. Claim one due `PENDING`/`RETRYABLE_FAILED` row, or a stale `PROCESSING` row whose `processing_started_at` is older than 10 minutes, using `FOR UPDATE SKIP LOCKED`; set `PROCESSING`, set `processing_started_at = now`, increment attempts, and return user plus current project IDs.
  2. Outside a DB transaction, delete both prefixes for every project.
  3. In a new transaction, re-lock cleanup, delete project rows only after Task 1 proved cascade safety, then mark `COMPLETED`.
  4. On success or failure, clear `processing_started_at`. On retryable Storage/DB failure, set `RETRYABLE_FAILED`, store a redacted error, and exponential retry capped at one hour.
  5. After 10 failed attempts, set `REVIEW_REQUIRED`; never restore user access.

- [ ] Add scheduler batching. One failed item must not stop the batch.

- [ ] Fence late worker writes. Add an active-owner assertion to every mutating entry in `ProjectRuntimeInternalService`, including benchmark completion/progress, planning result, reference preparation completion, generation completion, and failure recording. A `WITHDRAWN` owner causes the callback to be ignored before project or credit mutation. Add regression cases in `ProjectRuntimeInternalServiceTest`.

- [ ] Verify repeated runs after partial Storage deletion and after DB deletion are no-ops, not failures. Simulate a process crash after claim and prove the stale 10-minute lease is reclaimed; a fresh `PROCESSING` row must not be double-claimed.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*AccountWithdrawalCleanupServiceTest' \
  --tests '*ProjectStorageAssetServiceTest' \
  --tests '*ProjectRuntimeInternalServiceTest'
```

- [ ] Commit.

```bash
git add api-server/src/main api-server/src/test
git commit -m "[backend] feat: 탈퇴 프로젝트 멱등 정리 추가"
```

---

## Task 8: Add the Frontend withdrawal contract and modal

**Files:**

- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/endpoints.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/lib/types/api/accountWithdrawal.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/lib/types/domain/accountWithdrawal.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/accountWithdrawalMapper.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/accountWithdrawal.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/hooks/useAccountWithdrawal.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/AccountWithdrawalDialog.tsx`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/AccountSettingsPanel.tsx`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SettingsDialog.tsx`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/auth.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/store/useAuthStore.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/billing/hooks/billingQueries.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/creditAccount/hooks/state/useCreditAccount.hook.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SettingsDialog.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/mock-api/src/main.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/mappers/accountWithdrawalMapper.test.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/hooks/useAccountWithdrawal.test.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/AccountWithdrawalDialog.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/AccountSettingsPanel.test.ts`

- [ ] First add `id: z.string().uuid()` to `CurrentUserSchema`, `CurrentUser`, and Zustand `AuthUser`. Use the ID in user-scoped query keys. Update every typed test fixture above plus `AccountSettingsPanel.test.ts` and mock `TEST_USER` with stable valid UUIDs; do not make `id` optional to preserve stale email-based keys.

- [ ] Define the domain contract exactly:

```ts
export type AccountWithdrawalBlockerCode =
  | 'ACTIVE_SUBSCRIPTION'
  | 'REFUND_IN_PROGRESS'
  | 'PAYMENT_IN_PROGRESS'
  | 'PROJECT_IN_PROGRESS'
  | 'CREDIT_RESERVATION_IN_PROGRESS'
  | 'UNKNOWN'

export interface AccountWithdrawalCheck {
  allowed: boolean
  code: 'ACCOUNT_WITHDRAWAL_ALLOWED' | 'ACCOUNT_WITHDRAWAL_BLOCKED'
  blockers: Array<{ code: AccountWithdrawalBlockerCode; message: string }>
}
```

Unknown server blocker codes map to `{ code: 'UNKNOWN', message: '계정 상태를 확인해 주세요.' }` and keep withdrawal disabled; they must not crash the modal. Add a mapper regression for this fallback.

- [ ] Add endpoints and service functions:

```ts
users: {
  me: `${BASE}/users/me`,
  withdrawalCheck: `${BASE}/users/me/withdrawal-check`,
}

export function getWithdrawalCheck(): Promise<AccountWithdrawalCheck>
export function withdrawAccount(): Promise<void>
```

Preserve the parsed `409` response on delete so the modal can replace stale blockers.

Use `['account-withdrawal-check', currentUser.id]` as the query key and enable it only while the confirmation dialog is open.

- [ ] Build an accessible nested confirmation dialog. Opening it triggers the check. Always show:

  - project/results deletion and no recovery;
  - remaining credit closure and no cash exchange;
  - separated legal billing/refund record retention;
  - blocker list or retry state.

Disable destructive action while pending, errored, blocked, or submitting. Support Escape, focus trap, focus return, and duplicate-click prevention.

- [ ] Add a danger section below the account card. Keep logout where it is. `회원탈퇴` opens the dialog; it does not call delete immediately.

- [ ] Unit-test allowed, blocked, check error/retry, stale `409`, duplicate submit, and successful `204`.

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze exec vitest run \
  lib/services/mappers/accountWithdrawalMapper.test.ts \
  features/settings/ui/AccountSettingsPanel.test.ts \
  features/settings/ui/AccountWithdrawalDialog.test.ts
```

- [ ] Commit.

```bash
git add apps/bukae_analyze
git commit -m "[analyze] feat: 회원탈퇴 확인 흐름 추가"
```

---

## Task 9: Clear all client auth and user data after withdrawal

**Files:**

- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/hooks/useAccountWithdrawal.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/auth/hooks/state/useHeaderProfile.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SettingsDialog.tsx`
- Modify test: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/hooks/useAccountWithdrawal.test.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/auth/hooks/state/useHeaderProfile.test.ts`

- [ ] Inject/use the existing React Query client. After backend `204`, perform this order:

```ts
await clearServerAccessToken().catch(() => undefined)
queryClient.clear()
clearAnalyzeWorkflowStorage()
useAuthStore.getState().clearUser()
router.replace('/')
router.refresh()
```

Do not call the upstream logout endpoint after withdrawal; backend user access is already revoked. Local session cleanup failures must not keep deleted account data rendered.

- [ ] Update normal logout to clear React Query as well, preventing cross-user cache reuse.

- [ ] Prove no account, credit, billing, project, or workflow cache remains and navigation ends at `/` after withdrawal.

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze exec vitest run \
  features/settings/hooks/useAccountWithdrawal.test.ts \
  features/auth/hooks/state/useHeaderProfile.test.ts
```

- [ ] Commit.

```bash
git add apps/bukae_analyze
git commit -m "[analyze] fix: 탈퇴 후 사용자 상태 완전 정리"
```

---

## Task 10: Cross-repository verification and guarded rollout

**Files:**

- Modify after successful verification: `/Users/phw/bukae-backend/docs/architecture/workflow-lifecycle.md`
- Modify: `/Users/phw/bukae-backend/ops/database/README.md`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/mock-api/src/main.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/specs/settings-billing.spec.ts`

- [ ] Add mock API withdrawal check/delete scenarios: allowed `204`, blocked GET, and stale delete `409`. Use E2E ports `3302`/`4410` from the separate Frontend remediation plan.

- [ ] Run backend validation before applying DDL.

```bash
cd /Users/phw/bukae-backend
python3 scripts/check_agent_docs.py
cd api-server
./gradlew test --tests '*AccountWithdrawal*' \
  --tests '*OAuth2UserProcessingServiceTest' \
  --tests '*UserAccessTokenValidatorTest'
./gradlew postgresTest --rerun-tasks
```

- [ ] Apply DDL manually to the target Supabase DB only after Task 1 pass, then verify columns, constraints, indexes, and `SPRING_JPA_HIBERNATE_DDL_AUTO=validate` startup. Do not deploy application first.

- [ ] Run Frontend validation.

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze exec vitest run \
  features/settings \
  features/auth/hooks/state/useHeaderProfile.test.ts \
  lib/services/mappers/accountWithdrawalMapper.test.ts
pnpm --filter bukae_analyze typecheck
pnpm --filter bukae_analyze lint
pnpm --filter bukae_analyze exec next build --webpack
```

- [ ] Run manual/E2E acceptance:

  - allowed account: modal warning -> `204` -> home -> protected API returns `401` with old JWT;
  - each blocker: exact list shown and delete disabled;
  - delete race: GET allowed then new blocker -> DELETE `409` updates modal;
  - same Google identity: new user ID, zero Beta credit, no old project;
  - different Google identity: normal first Beta grant;
  - cleanup retry: Storage failure leaves user blocked and task retryable;
  - billing rows remain queryable by authorized operations tooling.

- [ ] Deployment order:

  1. Configure `APP_ACCOUNT_IDENTITY_PEPPER` in GitHub/environment secrets.
  2. Apply and verify DDL.
  3. Deploy Backend and verify health plus withdrawn-JWT rejection.
  4. Deploy Frontend.
  5. Monitor cleanup `RETRYABLE_FAILED`/`REVIEW_REQUIRED` counts and auth `invalid_token` rate.

- [ ] Commit docs/mock E2E updates in their owning repos only after all checks pass.
