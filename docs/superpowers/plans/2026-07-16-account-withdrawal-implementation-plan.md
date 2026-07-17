# Account Withdrawal and Re-registration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add safe account withdrawal, immediate session revocation, asynchronous project cleanup, and same-Google-account re-registration without a second Beta credit grant.

**Architecture:** Backend owns withdrawal eligibility and state transition. One locked transaction rechecks blockers, records an HMAC identity tombstone, anonymizes the user, closes spendable credit, revokes refresh sessions, removes roles, and enqueues cleanup. A scheduler deletes both Supabase project prefixes, anonymizes retained telemetry, and explicitly deletes every owner-scoped project row in the audited order before completing the cleanup. Frontend only presents the server-authoritative check and clears all local auth/cache state after `204`.

**Tech Stack:** Spring Boot, Spring Security Resource Server, JPA/PostgreSQL, Supabase Storage REST API, Next.js 16, React Query, Zustand, Zod, Vitest, Playwright.

## Global Constraints

- No hard delete of `users`, billing/refund rows, or credit-ledger rows.
- No Google reauthentication in the withdrawal UI.
- Same Google `provider + subject` may create a new user after withdrawal, but receives no Beta initial grant and recovers no old project or credit.
- Never store raw Google subject or email in the tombstone. Use HMAC-SHA-256 with a production secret distinct from JWT and refresh-token secrets.
- `DELETE /api/v1/users/me` must repeat the blocker check while holding the user row lock.
- Existing access JWTs must fail immediately after withdrawal; no cache on this validator.
- Delete `user_roles` in the locked withdrawal transaction. Do not retain authorization rows for a withdrawn identity.
- Revoke every `refresh_tokens` row immediately, but retain the hash rows until a separate retention policy purges expired/revoked tokens.
- Retain `ai_observability_events`, `audit_events`, and `product_events` only after removing direct user/project/session/trace linkage and clearing free-form JSON payloads.
- Storage network calls must not run inside the withdrawal DB transaction.
- Storage deletion must finish before telemetry anonymization or project-row deletion starts.
- Do not add project/user FKs in this feature. The live project baseline is externally managed and has 34 audited `NO_FK` scope keys; cleanup uses one explicit owner-scoped JDBC repository instead.
- Do not add PG cancellation or billing-key deletion. Current manual adapter has none. Add those later through the cleanup/outbox boundary.
- Task 1 executed with `STOP`. Do not alter or apply production DDL until this revised explicit-cleanup plan passes Backend review and Main approval.
- Backend and Frontend commits stay in their owning repositories.

---

## Task 1: Audit the live schema before destructive cleanup work — executed `STOP`

**Files:**

- Create after query execution: `/Users/phw/bukae-backend/docs/reports/2026-07-16-account-withdrawal-schema-audit.md`
- Inspect: `/Users/phw/bukae-backend/ops/database/*.sql`

- [x] Run the following read-only query in the target Supabase SQL editor and save the result counts, column shapes, and FK delete rules in the report. Redact user values; retain only schema metadata and aggregate counts.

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

The first FK query cannot emit missing constraints. Put this exact companion query in `ops/database/2026-07-17-account-withdrawal-schema-verification.sql` and use it before implementation and again before rollout:

```sql
WITH scoped_columns AS (
  SELECT table_name, column_name, data_type, is_nullable
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND column_name IN ('user_id', 'project_id', 'generation_request_id')
    AND table_name IN (
      'ai_observability_events', 'audit_events', 'benchmark_analyses',
      'benchmark_analysis_views', 'benchmark_submissions',
      'benchmark_transcript_unit_traces', 'brief_versions', 'brief_views',
      'credit_allocations', 'credit_buckets', 'credit_events', 'credit_history',
      'generated_artifacts', 'generation_requests', 'generation_views',
      'intake_submissions', 'payment_transactions', 'planning_messages',
      'planning_sessions', 'planning_views', 'product_events',
      'product_fact_sheets', 'project_command_reservations', 'project_events',
      'project_runtime_callback_receipts', 'project_views',
      'project_workflow_outbox', 'projects', 'reference_template_preparations',
      'refresh_tokens', 'subscription_periods', 'subscriptions',
      'top_up_purchases', 'user_credits', 'user_roles'
    )
), foreign_keys AS (
  SELECT tc.table_name,
         kcu.column_name,
         tc.constraint_name,
         ccu.table_name AS referenced_table,
         ccu.column_name AS referenced_column,
         rc.delete_rule,
         pg_get_constraintdef(pc.oid) AS definition
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu
    ON kcu.constraint_schema = tc.constraint_schema
   AND kcu.constraint_name = tc.constraint_name
  JOIN information_schema.constraint_column_usage ccu
    ON ccu.constraint_schema = tc.constraint_schema
   AND ccu.constraint_name = tc.constraint_name
  JOIN information_schema.referential_constraints rc
    ON rc.constraint_schema = tc.constraint_schema
   AND rc.constraint_name = tc.constraint_name
  JOIN pg_constraint pc
    ON pc.conname = tc.constraint_name
   AND pc.conrelid = format('%I.%I', tc.table_schema, tc.table_name)::regclass
  WHERE tc.table_schema = 'public' AND tc.constraint_type = 'FOREIGN KEY'
)
SELECT 'FK_COVERAGE' AS section,
       scoped.table_name,
       scoped.column_name AS scope_key,
       CASE WHEN fk.constraint_name IS NULL THEN 'NO_FK' ELSE 'FK' END AS coverage,
       jsonb_build_object(
         'data_type', scoped.data_type,
         'is_nullable', scoped.is_nullable,
         'constraint', fk.constraint_name,
         'definition', fk.definition,
         'delete_rule', fk.delete_rule,
         'referenced_table', fk.referenced_table,
         'referenced_column', fk.referenced_column
       ) AS detail
FROM scoped_columns scoped
LEFT JOIN foreign_keys fk
  ON fk.table_name = scoped.table_name AND fk.column_name = scoped.column_name
ORDER BY scoped.table_name, scoped.column_name;

SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (table_name, column_name) IN (
    ('ai_observability_events', 'user_id'),
    ('ai_observability_events', 'project_id'),
    ('ai_observability_events', 'idempotency_key'),
    ('ai_observability_events', 'workflow_id'),
    ('ai_observability_events', 'workflow_run_id'),
    ('ai_observability_events', 'artifact_storage_key'),
    ('ai_observability_events', 'artifact_checksum'),
    ('ai_observability_events', 'failure_reason'),
    ('ai_observability_events', 'payload_summary'),
    ('ai_observability_events', 'privacy_classification'),
    ('ai_observability_events', 'redaction_status'),
    ('audit_events', 'actor_user_id'),
    ('audit_events', 'target_user_id'),
    ('audit_events', 'project_id'),
    ('audit_events', 'trace_id'),
    ('audit_events', 'ip_hash'),
    ('audit_events', 'user_agent_hash'),
    ('audit_events', 'properties'),
    ('product_events', 'user_id'),
    ('product_events', 'project_id'),
    ('product_events', 'session_id'),
    ('product_events', 'trace_id'),
    ('product_events', 'page_path'),
    ('product_events', 'properties'),
    ('product_events', 'privacy_classification'),
    ('product_events', 'redaction_status')
  )
ORDER BY table_name, column_name;

SELECT indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename = 'ai_observability_events'
  AND indexdef ILIKE '%UNIQUE%idempotency_key%';
```

The first result must be exactly 43 rows: 9 `FK`, 34 `NO_FK`. All telemetry columns named above must exist; every column set to `NULL` by Task 7 must report nullable, both JSON columns must be `jsonb NOT NULL`, privacy/redaction columns must be non-null strings, and AI `idempotency_key` must be non-null with a unique index. Any drift is a new `STOP` requiring plan revision.

- [x] Record these pass conditions in the report:

  - all listed tables and expected UUID user/project keys exist;
  - every direct child of `projects` is either `ON DELETE CASCADE` or has an explicit repository delete step;
  - billing/refund FK delete rules are recorded; because this feature never deletes `users`, withdrawal preserves those rows regardless of their current `ON DELETE` rule;
  - JSONB PII matches are zero, or each matching key has an explicit scrub/delete owner;
  - status values are representable by current Java enums.

- [x] Stop condition triggered. Operator exports found 43 scoped rows, 9 actual user FKs, and 34 `NO_FK` keys. There is no `projects.user_id -> users.id`, no `*.project_id -> projects.project_id`, and no JPA cascade/repository cleanup path. No DDL or destructive SQL was applied.

- [x] Commit only the sanitized audit report. Evidence: `/Users/phw/bukae-backend/docs/reports/2026-07-16-account-withdrawal-schema-audit.md`, commit `8a8d3e3`.

```bash
git add docs/reports/2026-07-16-account-withdrawal-schema-audit.md
git commit -m "[backend] docs: 회원탈퇴 스키마 감사 기록"
```

### Approved resolution of the `STOP` gate

The user approved this replacement contract on 2026-07-17. It supersedes the audit report's provisional `user_roles: RETAIN` suggestion:

| surface | final disposition |
|---|---|
| `users` | anonymize and keep one `WITHDRAWN` row; never hard-delete |
| project/content tables and both Storage prefixes | delete explicitly after write/outbox fencing |
| `ai_observability_events`, `audit_events`, `product_events` | retain aggregate facts only; remove direct/linkable identifiers and clear free-form JSON |
| billing/refund tables | retain |
| `user_credits`, buckets, events, allocations, `credit_history` | retain ledger; close available balance to zero with `ACCOUNT_WITHDRAWAL` event |
| `refresh_tokens` | revoke immediately; retain hashes until separate retention purge |
| `user_roles` | delete in the locked withdrawal transaction |

Task 2 may start only after Backend independently verifies this revised plan. This feature does not convert the 34 `NO_FK` keys to FKs.

---

## Task 2: Add additive account lifecycle schema and production secret

**Files:**

- Create: `/Users/phw/bukae-backend/ops/database/2026-07-16-account-withdrawal-lifecycle.sql`
- Create: `/Users/phw/bukae-backend/ops/database/2026-07-17-account-withdrawal-schema-verification.sql`
- Modify: `/Users/phw/bukae-backend/ops/database/README.md`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/resources/application.properties`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/resources/application-prod.properties`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/config/ProductionSecurityConfigValidator.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/schema/ReferenceTemplateSchemaCompatibilityRunner.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/config/ProductionSecurityConfigValidatorTest.java`
- Modify: `/Users/phw/bukae-backend/.github/workflows/deploy-api.yml`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/account/AccountIdentityTombstone.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/account/AccountWithdrawalCleanup.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/account/AccountWithdrawalCleanupStatus.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/account/AccountIdentityTombstoneRepository.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/account/AccountWithdrawalCleanupRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/account/User.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/repository/account/AccountWithdrawalPostgresTest.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/repository/account/AccountWithdrawalMigrationPostgresTest.java`

- [ ] Write the PostgreSQL integration tests first. They must fail before the DDL/entity changes and prove:

  - `users.withdrawn_at`, `anonymized_at`, `access_revoked_at`, and `beta_initial_grant_eligible` map under `ddl-auto=validate`;
  - `(provider, provider_subject_hash)` is unique;
  - one cleanup row exists per withdrawn user;
  - nullable `claim_token` maps on the cleanup entity; claim ownership behavior is tested in Task 7;
  - `ACCOUNT_WITHDRAWAL` is accepted by `ck_credit_events_type_v2` while non-enum values are rejected;
  - billing rows remain when a user becomes `WITHDRAWN`;
  - no table introduced here cascades deletion of `users`.
  - the migration adds no FK to `projects.user_id` or any audited `*.project_id`; the 34-key `NO_FK` cleanup matrix remains application-owned.

`AccountWithdrawalMigrationPostgresTest` starts from a pre-migration fixture containing existing user, project, billing, credit, role, and refresh-token rows; applies the lifecycle SQL twice; asserts IDs, amounts, row counts, and data are unchanged except intended additive defaults; then starts the application against that same database with `ddl-auto=validate`. Add `@ConditionalOnProperty(prefix = "app.schema.reference-template-compatibility", name = "enabled", havingValue = "true", matchIfMissing = true)` to `ReferenceTemplateSchemaCompatibilityRunner` and disable only that startup mutator in this validation test. A `ddl-auto=create` test is not migration evidence.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew postgresTest --tests '*AccountWithdrawalPostgresTest' --rerun-tasks
./gradlew postgresTest --tests '*AccountWithdrawalMigrationPostgresTest' --rerun-tasks
```

Expected before implementation: missing columns/tables or unmapped entities.

- [ ] Add one transactional, idempotent DDL with `SET LOCAL lock_timeout = '5s'`:

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';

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
  claim_token uuid,
  last_error text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CONSTRAINT uk_account_withdrawal_cleanups_user UNIQUE (user_id),
  CONSTRAINT ck_account_withdrawal_cleanups_status CHECK (
    status IN ('PENDING', 'PROCESSING', 'RETRYABLE_FAILED', 'REVIEW_REQUIRED', 'COMPLETED')
  ),
  CONSTRAINT ck_account_withdrawal_cleanups_claim CHECK (
    (status = 'PROCESSING' AND processing_started_at IS NOT NULL AND claim_token IS NOT NULL)
    OR
    (status <> 'PROCESSING' AND processing_started_at IS NULL AND claim_token IS NULL)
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

COMMIT;
```

`retention_until` stays nullable and no automatic tombstone purge is added. Production retention policy remains a legal/operations release gate, not guessed application logic.

- [ ] Add `app.account-withdrawal.enabled=${APP_ACCOUNT_WITHDRAWAL_ENABLED:false}` and `app.account-withdrawal.canary-user-ids=${APP_ACCOUNT_WITHDRAWAL_CANARY_USER_IDS:}` to default and production configuration. Both controller commands and cleanup scheduler fail closed while disabled. The canary allowlist is enforced by Task 5 before any command. No account-withdrawal endpoint or cleanup mutation runs until rollout explicitly enables the environment variable.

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
./gradlew postgresTest --tests '*AccountWithdrawalMigrationPostgresTest' --rerun-tasks
```

- [ ] Commit.

```bash
git add ops/database/2026-07-16-account-withdrawal-lifecycle.sql ops/database/README.md \
  ops/database/2026-07-17-account-withdrawal-schema-verification.sql \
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
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/account/AccountWithdrawalFeatureGate.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/account/AccountLifecycleFence.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/account/AccountWithdrawalService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/subscription/SubscriptionRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/billing/PaymentTransactionRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/purchase/TopUpPurchaseRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/repository/ProjectRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/repository/ProjectWorkflowOutboxRepository.java`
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
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalFeatureGateTest.java`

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
  - `PROJECT_IN_PROGRESS`: project not in `COMPLETED`, `FAILED`, `CANCELLED`, or any owned outbox row currently `DISPATCHING`;
  - `CREDIT_RESERVATION_IN_PROGRESS`: credit event `RESERVED` or `PARTIALLY_SETTLED`.

Future PG statuses `PENDING` and `UNKNOWN` must be added to the same payment query when those enum values and DB constraints are introduced; do not add unused states now.

- [ ] Add the locked user lookup used by the command path:

```java
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("select u from User u where u.id = :userId")
Optional<User> findByIdForUpdate(@Param("userId") UUID userId);
```

- [ ] Add one shared PostgreSQL transaction fence. `AccountLifecycleFence.lock(userId)` acquires `pg_advisory_xact_lock(hashtextextended(CAST(:userId AS text), 936))`. `lockActive(userId)` calls `lock` and then verifies the user still exists with `ACTIVE` status. It adds no cache and performs no external I/O.

- [ ] Acquire this fence before the first blocker-producing mutation in:

  - `ProjectService.createProject`;
  - `ManualSubscriptionPurchaseService.purchase`;
  - `TopUpPurchaseApplicationService.request`;
  - `TopUpPurchaseTransactionService.prepareRefund`;
  - `SubscriptionRefundTransactionService.prepare`;
  - `CreditReservationService.reserve`.

`AccountWithdrawalService.withdraw` calls `lock` before the user row lock and blocker recheck. Paths that already hold another row lock may resolve the user ID first, but must call `lockActive` before changing status or inserting data. This makes the check authoritative against concurrent blocker creation.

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

`withdraw` begins with `AccountLifecycleFence.lock(userId)`, then `UserRepository.findByIdForUpdate`, verifies `ACTIVE`, reruns all blocker queries, and returns the latest blocked response without partial writes.

- [ ] Add controller contract:

```text
GET    /api/v1/users/me/withdrawal-check -> 200 WithdrawalCheckResponse
DELETE /api/v1/users/me                  -> 204, or 409 WithdrawalCheckResponse
```

No request body. No internal IDs in blockers.

Add `app.account-withdrawal.canary-user-ids=${APP_ACCOUNT_WITHDRAWAL_CANARY_USER_IDS:}`. `AccountWithdrawalFeatureGate` enforces:

```text
enabled=false                         -> deny every user
enabled=true + non-empty canary set   -> allow only exact listed user UUIDs
enabled=true + empty canary set       -> allow every authenticated user
```

Denied users receive `404` from both endpoints and cause no repository write. Invalid UUID configuration fails startup. Add unit/controller tests for disabled default, canary allow/deny, broad enable, and invalid configuration.

- [ ] Test all blocker combinations and prove `DELETE` does not trust a previously allowed GET result.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*AccountWithdrawalServiceTest' --tests '*UserControllerTest'
./gradlew test --tests '*AccountWithdrawalFeatureGateTest'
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
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/auth/RefreshTokenRepository.java`
- Inspect: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/scheduler/TokenCleanupScheduler.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/repository/ProjectWorkflowOutboxRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/account/User.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/credit/CreditBucket.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/entity/credit/CreditEventType.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/credit/CreditBucketRepository.java`
- Modify test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalServiceTest.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalCreditServiceTest.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalTransactionPostgresTest.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/scheduler/TokenCleanupSchedulerTest.java`

- [ ] Add `CreditEventType.ACCOUNT_WITHDRAWAL` and `CreditBucket.closeForWithdrawal()` that requires `reservedAmount == 0` and `refundHeldAmount == 0`, moves only `availableAmount` to zero, and returns the closed amount.

- [ ] In `AccountWithdrawalCreditService`, lock wallet then all user buckets. Assert closed bucket total equals wallet balance before mutation; mismatch aborts the transaction for manual review. If `closedTotal > 0`, write one settled `ACCOUNT_WITHDRAWAL` event with `requestedAmount == committedAmount == closedTotal`, `releasedAmount == 0`, and `balanceSnapshot == 0`; write one allocation per positive closed bucket and one `CreditHistory` row with negative amount. If `closedTotal == 0`, write no zero-amount ledger rows. In both cases set/assert wallet balance zero. Test both branches.

- [ ] Remove `clearAutomatically = true` from `RefreshTokenRepository.revokeAllByUserId`; use `@Modifying(flushAutomatically = true)` so the bulk token update cannot detach the locked `User` before role/status changes are flushed. Keep the bulk update and token rows.

- [ ] Withdrawal itself never purges refresh hashes. Existing `TokenCleanupScheduler` is the separate retention boundary: it deletes only `expires_at < now`. Prove an unexpired revoked row survives withdrawal and scheduler execution, while an expired revoked row is deleted. Do not add a second retention duration in this feature.

- [ ] Complete `withdraw` in this exact order while the user lock is held:

  1. Acquire the shared account lifecycle advisory fence, lock the user row, then recheck blockers, including owned `DISPATCHING` outbox rows.
  2. Atomically mark owned `PENDING`/`FAILED` outbox rows `DEAD_LETTERED` with fixed reason `owner_withdrawn`; never touch an active `DISPATCHING` row.
  3. Compute the HMAC identity from the still-original provider/provider ID.
  4. Insert the tombstone idempotently, recording whether Beta was ever granted.
  5. Close spendable credit with an audit event.
  6. `RefreshSessionService.revokeAllForUser(userId)`; update `revoked_at`, never delete token hashes here.
  7. `user.clearRolesForWithdrawal()`; clear the mapped `user_roles` collection so Hibernate deletes those rows in this transaction.
  8. `user.withdraw(now)` to set status, security timestamps, and anonymized fields.
  9. Insert one `PENDING` cleanup row with `nextAttemptAt = now` and null `claimToken`.
  10. Flush and commit, then return `204` from the controller.

Add only this domain method; no one-off `UserRoleRepository` is needed:

```java
public void clearRolesForWithdrawal() {
    roles.clear();
}
```

- [ ] Prove in PostgreSQL—not only mocks—rollback on any failure, idempotent tombstone/cleanup creation, persisted `WITHDRAWN` fields after the bulk token update, preserved billing/credit-ledger rows, zero spendable balance, revoked-but-retained refresh-token rows, deleted `user_roles`, and anonymized identity.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*AccountWithdrawalServiceTest' \
  --tests '*AccountWithdrawalCreditServiceTest' \
  --tests '*RefreshSessionServiceTest' \
  --tests '*TokenCleanupSchedulerTest'
./gradlew postgresTest --tests '*AccountWithdrawalTransactionPostgresTest' --rerun-tasks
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
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/account/AccountWithdrawalProjectDataRepository.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/scheduler/AccountWithdrawalCleanupScheduler.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ProjectStorageAssetService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/repository/ProjectRepository.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/workflow/ProjectWorkflowOutboxService.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/observability/service/TelemetryOwnerGuard.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/observability/service/AiObservabilityEventRecorder.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/observability/service/ProductEventRecorder.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/observability/service/AuditEventRecorder.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/repository/account/UserRepository.java`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalCleanupServiceTest.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/repository/account/AccountWithdrawalProjectDataPostgresTest.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/service/ProjectStorageAssetServiceTest.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/workflow/ProjectWorkflowOutboxServiceTest.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/runtime/ProjectRuntimeInternalServiceTest.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/observability/service/TelemetryOwnerGuardTest.java`
- Create: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalRacePostgresTest.java`

- [ ] Add internal storage cleanup for both canonical prefixes, with no filename inference:

```text
users/{userId}/projects/{projectId}
projects/{projectId}
```

Reuse existing recursive listing. Add `STORAGE_DELETE_BATCH_SIZE = 100` and delete fixed-size chunks; current code sends all paths in one request and is not reusable batching. Listing an empty prefix is success. Never accept a caller-supplied arbitrary prefix. Test 201 objects produce three delete calls and a middle-chunk failure leaves DB finalization untouched; retry must re-list and safely delete remaining objects.

- [ ] Add the owner snapshot query; do not load full project entities:

```java
@Query("select project.projectId from Project project where project.userId = :userId")
List<UUID> findIdsByUserId(@Param("userId") UUID userId);
```

- [ ] Add one focused `NamedParameterJdbcTemplate` repository. Do not spread delete methods across every domain repository and do not build SQL from caller-supplied table names. Its public contract is:

```java
public void anonymizeRetainedTelemetry(UUID userId, List<UUID> projectIds)
public void deleteProjectData(UUID userId, List<UUID> projectIds)
```

Guard `null`/empty project lists in Java. Every project ID comes from `ProjectRepository.findIdsByUserId(userId)`. Use fixed `PROJECT_DELETE_ID_BATCH_SIZE = 500` chunks inside the same final transaction; never emit one unbounded `IN` list. Every SQL table is hardcoded and schema-qualified with `public.`. The final `projects` delete must include both `user_id = :userId` and `project_id IN (:projectIds)`. Tables with a direct `user_id` scope also include `OR user_id = :userId`, so orphaned owner rows cannot survive.

- [ ] Anonymize retained telemetry before project deletion in the same final DB transaction. Preserve event names, timestamps, outcomes, workflow stage, model/token/cost/latency aggregates, and actor role only. Apply these exact mutations to rows linked by `userId` or owned `projectIds`:

```sql
UPDATE public.ai_observability_events
SET user_id = NULL,
    project_id = NULL,
    idempotency_key = 'withdrawn:' || ai_event_id::text,
    workflow_id = NULL,
    workflow_run_id = NULL,
    artifact_storage_key = NULL,
    artifact_checksum = NULL,
    failure_reason = NULL,
    payload_summary = '{}'::jsonb,
    privacy_classification = 'INTERNAL_OPERATIONAL',
    redaction_status = 'REDACTED'
WHERE user_id = :userId OR project_id IN (:projectIds);

UPDATE public.audit_events
SET actor_user_id = NULL,
    target_user_id = NULL,
    project_id = NULL,
    trace_id = NULL,
    ip_hash = NULL,
    user_agent_hash = NULL,
    properties = '{}'::jsonb
WHERE actor_user_id = :userId
   OR target_user_id = :userId
   OR project_id IN (:projectIds);

UPDATE public.product_events
SET user_id = NULL,
    project_id = NULL,
    session_id = NULL,
    trace_id = NULL,
    page_path = NULL,
    properties = '{}'::jsonb,
    privacy_classification = 'INTERNAL_OPERATIONAL',
    redaction_status = 'REDACTED'
WHERE user_id = :userId OR project_id IN (:projectIds);
```

The repository must branch when `projectIds` is empty instead of emitting `IN ()`; user-only predicates still run. `idempotency_key` stays unique and non-null while losing old linkage.

- [ ] Delete project data with these fixed statements in this exact order. Each statement uses `project_id IN (:projectIds)`; `project_command_reservations` and `project_views` additionally delete `user_id = :userId`; `projects` additionally requires `user_id = :userId`:

```text
project_workflow_outbox
project_runtime_callback_receipts
project_command_reservations
generation_views
generated_artifacts
benchmark_analysis_views
benchmark_transcript_unit_traces
planning_messages
planning_views
brief_views
benchmark_analyses
benchmark_submissions
generation_requests
brief_versions
planning_sessions
product_fact_sheets
intake_submissions
reference_template_preparations
project_views
project_events
projects
```

Do not delete or update billing/refund tables, `credit_events`, `credit_allocations`, `credit_buckets`, `credit_history`, or the withdrawn `users` row in this repository.

- [ ] Split cleanup into short transactions around external I/O:

  1. Claim one due `PENDING`/`RETRYABLE_FAILED` row, or a stale `PROCESSING` row whose `processing_started_at` is older than 10 minutes, using `FOR UPDATE SKIP LOCKED`; generate a new UUID `claimToken`, set `PROCESSING`, set `processing_started_at = now`, increment attempts, and return claim token, user, plus current project IDs.
  2. Outside a DB transaction, delete both prefixes for every project.
  3. In a new transaction, re-lock cleanup and require both `status == PROCESSING` and `claim_token == claimToken`; otherwise the stale worker exits without mutation. Then anonymize retained telemetry, issue the explicit ordered owner-scoped deletes above, and only then mark `COMPLETED`.
  4. Success/failure updates use the same claim-token predicate, then clear `processing_started_at` and `claim_token`. On retryable Storage/DB failure, set `RETRYABLE_FAILED`, store a redacted error, and exponential retry capped at one hour.
  5. After 10 failed attempts, set `REVIEW_REQUIRED`; never restore user access.

- [ ] Add scheduler batching. One failed item must not stop the batch.

Before claim, scheduler reads due cleanup IDs/user IDs and applies `AccountWithdrawalFeatureGate`; disabled or non-canary users are not claimed and trigger no Storage/DB cleanup. Add a regression proving canary mode cannot claim another user's manually seeded due row.

- [ ] Fence late worker writes. Every mutating entry in `ProjectRuntimeInternalService` first resolves the immutable project owner, then calls `AccountLifecycleFence.lockActive(userId)` before callback-receipt/idempotency claim, existing project/work-item/credit locks, or any write. Include benchmark completion/progress, planning result, reference preparation completion, generation completion, and failure recording. If callback owns the fence first, withdrawal waits and rechecks blockers after the callback commits. If withdrawal owns it first, callback sees non-`ACTIVE` and exits before mutation. Add latch-based PostgreSQL tests for both orderings plus focused regressions in `ProjectRuntimeInternalServiceTest`.

- [ ] Fence every outbox mutation. `enqueue` resolves project owner and calls `AccountLifecycleFence.lockActive(ownerId)` before dedupe lookup/insert; current callers may re-enter the same transaction advisory lock. `takeForDispatch`, stale-lease recovery, `markWorkflowStarted`, `markDispatched`, `markFailed`, and dead-letter transitions all use lock order `account lifecycle fence -> outbox row`: peek outbox/project only to resolve owner, call `AccountLifecycleFence.lock(ownerId)`, then lock and re-read outbox/project. Missing/inactive/mismatched owner becomes `DEAD_LETTERED` with fixed non-PII reason and produces no dispatch command or project mutation. Active owner may become `DISPATCHING`; withdrawal uses the same fence and refuses while any owned row is `DISPATCHING`, so no Temporal call or post-dispatch project write can overlap a successful withdrawal. Add latch tests for dispatch-first and withdrawal-first orderings, plus pending/stale-retry/post-dispatch regressions proving withdrawn owners never insert outbox rows, call `TemporalWorkflowGateway`, or run `markWorkflowStarted`.

- [ ] Prevent telemetry relink after cleanup. Add `UserRepository.findByIdForShare(UUID)` as an entity query with `PESSIMISTIC_READ`. `TelemetryOwnerGuard` runs inside each recorder's `REQUIRES_NEW` transaction, resolves project owner when `projectId` exists, collects every linked user ID (request user, audit actor/target, project owner), sorts UUIDs, and share-locks each row in that stable order. AI/product request user must match project owner when both exist. All linked users must exist and be `ACTIVE`; otherwise reject before insert. An AI event carrying `workflowId`, `workflowRunId`, or `artifactStorageKey` without a resolvable `userId` or `projectId` is also rejected. Only events with no identity/project/workflow/storage linkage are treated as unlinked system events. Apply the guard to AI, product, and audit recorders. These row locks make withdrawal wait for an already-started recorder, so later cleanup scrubs that row; a recorder starting after withdrawal waits and then sees `WITHDRAWN`. Test mismatch, unresolved AI linkage, event-first, withdrawal-first, and post-cleanup ingest.

- [ ] Write the PostgreSQL cleanup test first. Seed one withdrawn user's project graph across every table in the ordered list, three retained telemetry rows, billing/refund rows, the full credit ledger, revoked refresh-token hashes, and an unrelated user's graph. Prove:

  - Storage failure leaves all DB project rows and telemetry unchanged;
  - successful finalization removes every owned project/content row and no unrelated row;
  - retained telemetry rows remain but every listed linkage/payload field is scrubbed and privacy/redaction state is `INTERNAL_OPERATIONAL`/`REDACTED`;
  - billing/refund and credit-ledger rows remain unchanged, while usable credit is already zero;
  - refresh-token hash rows remain revoked and `user_roles` are absent;
  - a second finalization is a no-op and still completes safely;
  - every claim gets a different token;
  - a stale original claim token cannot complete or fail a newly reclaimed cleanup.

- [ ] Verify repeated runs after partial Storage deletion and after DB deletion are no-ops, not failures. Simulate a process crash after claim and prove the stale 10-minute lease is reclaimed; a fresh `PROCESSING` row must not be double-claimed.

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests '*AccountWithdrawalCleanupServiceTest' \
  --tests '*ProjectStorageAssetServiceTest' \
  --tests '*ProjectRuntimeInternalServiceTest' \
  --tests '*ProjectWorkflowOutboxServiceTest' \
  --tests '*TelemetryOwnerGuardTest'
./gradlew postgresTest --tests '*AccountWithdrawalProjectDataPostgresTest' --rerun-tasks
./gradlew postgresTest --tests '*AccountWithdrawalRacePostgresTest' --rerun-tasks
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
  --tests '*UserAccessTokenValidatorTest' \
  --tests '*ProjectWorkflowOutboxServiceTest'
./gradlew postgresTest --rerun-tasks
```

- [ ] Before any write, Backend review must confirm this revised plan matches the live audit. Re-run the Task 1 scope query and preserve the audited 34-key `NO_FK` matrix; the lifecycle migration may add only its two expected `users`-referencing tables and must not add project FKs.

- [ ] Apply DDL manually to the target Supabase DB only after that revised-plan gate, then verify columns, constraints, indexes, and `SPRING_JPA_HIBERNATE_DDL_AUTO=validate` startup. Do not deploy application first.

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
  - cleanup success: owned project/storage gone, retained telemetry scrubbed, and unrelated user data untouched;
  - billing/credit-ledger rows remain queryable by authorized operations tooling;
  - refresh-token hashes remain revoked, and `user_roles` are gone.

- [ ] Deployment order:

  1. Configure `APP_ACCOUNT_IDENTITY_PEPPER`, `APP_ACCOUNT_WITHDRAWAL_ENABLED=false`, and empty `APP_ACCOUNT_WITHDRAWAL_CANARY_USER_IDS` in GitHub/environment secrets.
  2. Apply and verify DDL plus `2026-07-17-account-withdrawal-schema-verification.sql`.
  3. Deploy Backend with withdrawal disabled; verify health, normal auth, and that withdrawal endpoints fail closed without creating cleanup rows.
  4. Choose one designated disposable internal account, set its UUID as the only `APP_ACCOUNT_WITHDRAWAL_CANARY_USER_IDS` value, set `APP_ACCOUNT_WITHDRAWAL_ENABLED=true`, and redeploy Backend while the old Frontend still exposes no withdrawal CTA. Direct calls from every non-canary user must still return `404`.
  5. Require the canary cleanup to become `COMPLETED` within 10 minutes, then run the checks below. Any failure immediately sets the flag false and redeploys Backend; never attempt to reconstruct the intentionally deleted canary account/project data.
  6. After the canary passes, empty `APP_ACCOUNT_WITHDRAWAL_CANARY_USER_IDS`, redeploy Backend, and deploy Frontend. This is broad user activation.
  7. Monitor cleanup `RETRYABLE_FAILED`/`REVIEW_REQUIRED` counts, per-table cleanup failures, and auth `invalid_token` rate.

Use authorized operations access and capture before/after billing/ledger counts for the canary user. Replace the named parameters with the recorded canary IDs:

```sql
SELECT status, count(*)
FROM public.account_withdrawal_cleanups
GROUP BY status ORDER BY status;

SELECT status, attempts, last_error, completed_at
FROM public.account_withdrawal_cleanups
WHERE user_id = :canary_user_id;

SELECT
  (SELECT count(*) FROM public.projects WHERE user_id = :canary_user_id) AS projects_left,
  (SELECT count(*) FROM public.user_roles WHERE user_id = :canary_user_id) AS roles_left,
  (SELECT count(*) FROM public.refresh_tokens
    WHERE user_id = :canary_user_id AND revoked_at IS NULL) AS live_refresh_tokens,
  (SELECT count(*) FROM public.ai_observability_events
    WHERE user_id = :canary_user_id OR project_id IN (:canary_project_ids)) AS linked_ai_events,
  (SELECT count(*) FROM public.audit_events
    WHERE actor_user_id = :canary_user_id
       OR target_user_id = :canary_user_id
       OR project_id IN (:canary_project_ids)) AS linked_audit_events,
  (SELECT count(*) FROM public.product_events
    WHERE user_id = :canary_user_id OR project_id IN (:canary_project_ids)) AS linked_product_events;
```

Also list both Storage prefixes for every recorded canary project; both must be empty. Stop broad activation on any `RETRYABLE_FAILED`/`REVIEW_REQUIRED`, cleanup not `COMPLETED` within 10 minutes, nonzero result above, nonempty Storage prefix, billing/ledger count drift, unrelated-user row drift, or withdrawal-path HTTP 5xx. Expected `401 invalid_token` for the withdrawn canary JWT is not an error.

- [ ] Commit docs/mock E2E updates in their owning repos only after all checks pass.
