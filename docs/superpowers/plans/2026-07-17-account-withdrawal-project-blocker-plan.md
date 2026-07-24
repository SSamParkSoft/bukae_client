# Account Withdrawal Project Blocker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow account withdrawal with non-terminal projects while retaining short-lived dispatch and credit-reservation safety blockers.

**Architecture:** Remove project status from withdrawal eligibility and keep the existing `PROJECT_IN_PROGRESS` contract only for an actively `DISPATCHING` Temporal outbox. Serialize project cancellation and command reservation against withdrawal through the existing account lifecycle fence, then rely on the existing asynchronous cleanup to remove every owned project graph and Storage prefix.

**Tech Stack:** Java 21, Spring Boot, Spring Data JPA, PostgreSQL advisory locks, JUnit 5, Mockito, Testcontainers, Gradle

## Global Constraints

- Backend implementation and tests only; no Frontend, AI, DB schema, or migration change.
- Keep blocker code `PROJECT_IN_PROGRESS` stable.
- Use exact retry copy: `프로젝트 작업을 정리하고 있습니다. 잠시 후 다시 시도해 주세요.`
- Non-terminal `ProjectStatus` values never block withdrawal by themselves.
- `DISPATCHING` outbox and active credit reservations remain short-lived blockers.
- Account lifecycle fence must be acquired before project cancellation row locks and before command reservation `REQUIRES_NEW` work.
- Do not enable or disable production withdrawal flags as part of the code change.

---

### Task 1: Correct withdrawal blocker semantics

**Files:**
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/user/service/account/AccountWithdrawalService.java:1-161`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalServiceTest.java:1-228`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalConcurrencyPostgresTest.java:94-173`

**Interfaces:**
- Consumes: `ProjectWorkflowOutboxRepository.existsDispatchingByUserId(UUID)`.
- Produces: unchanged `WithdrawalCheckResponse`; `PROJECT_IN_PROGRESS` now means only active dispatch.

- [ ] **Step 1: Write failing blocker tests**

Update the dispatch test to assert both stable code and new message:

```java
@Test
void check_reportsDispatchingOutboxAsTransientProjectBlocker() {
    given(projectWorkflowOutboxRepository.existsDispatchingByUserId(userId)).willReturn(true);

    WithdrawalCheckResponse result = service.check(userId);

    assertThat(result.blockers()).singleElement().satisfies(blocker -> {
        assertThat(blocker.code()).isEqualTo("PROJECT_IN_PROGRESS");
        assertThat(blocker.message()).isEqualTo(
                "프로젝트 작업을 정리하고 있습니다. 잠시 후 다시 시도해 주세요.");
    });
}
```

Replace status-based withdrawal recheck setup with `existsDispatchingByUserId(userId)=true`. Remove terminal-status parameterized tests and all stubbing/verifications of `ProjectRepository.existsByUserIdAndStatusNotIn(...)`. In `AccountWithdrawalConcurrencyPostgresTest`, seed a `CREATED` project for `withdrawalFirst_realAccountWithdrawalService_then_realLockActiveCreatorFailsClosed` and assert withdrawal remains allowed and the user becomes `WITHDRAWN`.

- [ ] **Step 2: Run focused tests and confirm failure**

Run:

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test --tests 'com.java.bukae.user.service.account.AccountWithdrawalServiceTest'
./gradlew postgresTest --tests 'com.java.bukae.user.service.account.AccountWithdrawalConcurrencyPostgresTest'
```

Expected: message/status expectations fail against the old status-based blocker.

- [ ] **Step 3: Implement minimum eligibility change**

Remove `ProjectStatus`, `ProjectRepository`, `TERMINAL_PROJECT_STATUSES`, and the injected `projectRepository` dependency from `AccountWithdrawalService`. Replace the combined project predicate with:

```java
if (projectWorkflowOutboxRepository.existsDispatchingByUserId(userId)) {
    blockers.add(new WithdrawalBlockerResponse(PROJECT_IN_PROGRESS,
            "프로젝트 작업을 정리하고 있습니다. 잠시 후 다시 시도해 주세요."));
}
```

Update the test constructor and mocks to match the smaller service constructor. In the stable blocker-order test, set `existsDispatchingByUserId(userId)=true` so order remains subscription, refund, payment, project dispatch, credit reservation.

- [ ] **Step 4: Run focused tests and confirm pass**

Run the two commands from Step 2.

Expected: both test classes pass; Docker-unavailable Testcontainers execution may skip but must not fail.

- [ ] **Step 5: Commit Task 1**

```bash
git -C /Users/phw/bukae-backend add \
  api-server/src/main/java/com/java/bukae/user/service/account/AccountWithdrawalService.java \
  api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalServiceTest.java \
  api-server/src/test/java/com/java/bukae/user/service/account/AccountWithdrawalConcurrencyPostgresTest.java
git -C /Users/phw/bukae-backend commit -m 'fix: 진행 중 프로젝트의 회원탈퇴 차단 제거'
```

### Task 2: Fence cancellation and command reservation races

**Files:**
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ProjectService.java:119-145`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/service/ProjectCommandReservationService.java:26-61`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/service/ProjectServiceTest.java:193-220`
- Test: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/service/ProjectCommandReservationServiceTest.java:33-103`

**Interfaces:**
- Consumes: `AccountLifecycleFence.lockActive(UUID)`.
- Produces: unchanged project cancel and command reservation APIs with account-first lock ordering.

- [ ] **Step 1: Write failing lock-order tests**

In `ProjectServiceTest.cancelProject_shouldMarkCancelledAndRecordEvent`, verify:

```java
InOrder order = inOrder(lifecycleFence, projectRepository);
order.verify(lifecycleFence).lockActive(userId);
order.verify(projectRepository).findByIdForUpdate(project.getProjectId());
```

Add `AccountLifecycleFence` mock to `ProjectCommandReservationServiceTest`, pass it to the constructor, and verify it is called before any reservation lookup:

```java
InOrder order = inOrder(lifecycleFence, reservationRepository);
order.verify(lifecycleFence).lockActive(userId);
order.verify(reservationRepository).deleteByExpiresAtBefore(any());
```

- [ ] **Step 2: Run focused tests and confirm failure**

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test \
  --tests 'com.java.bukae.project.service.ProjectServiceTest' \
  --tests 'com.java.bukae.project.service.ProjectCommandReservationServiceTest'
```

Expected: lifecycle fence verification fails for cancellation and reservation.

- [ ] **Step 3: Implement account-first fencing**

At the beginning of `ProjectService.cancelProject`:

```java
lifecycleFence.lockActive(userId);
Project project = projectRepository.findByIdForUpdate(projectId)
        .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "프로젝트를 찾을 수 없습니다."));
```

Inject `AccountLifecycleFence` into `ProjectCommandReservationService`, then call it before building the reservation key or opening the `REQUIRES_NEW` transaction:

```java
public void reserveOrThrow(UUID projectId, UUID userId, String commandType,
                           Map<String, Object> semanticPayload) {
    lifecycleFence.lockActive(userId);
    ReservationKey reservationKey = buildReservationKey(projectId, userId, commandType, semanticPayload);
    // existing reservation flow
}
```

- [ ] **Step 4: Run focused tests and confirm pass**

Run the command from Step 2.

Expected: both test classes pass and existing duplicate-reservation behavior remains unchanged.

- [ ] **Step 5: Commit Task 2**

```bash
git -C /Users/phw/bukae-backend add \
  api-server/src/main/java/com/java/bukae/project/service/ProjectService.java \
  api-server/src/main/java/com/java/bukae/project/service/ProjectCommandReservationService.java \
  api-server/src/test/java/com/java/bukae/project/service/ProjectServiceTest.java \
  api-server/src/test/java/com/java/bukae/project/service/ProjectCommandReservationServiceTest.java
git -C /Users/phw/bukae-backend commit -m 'fix: 탈퇴와 프로젝트 명령 경합 차단'
```

### Task 3: Regression verification and backend deployment

**Files:**
- Verify only: `/Users/phw/bukae-backend`

**Interfaces:**
- Consumes: Tasks 1-2 commits.
- Produces: reviewed backend branch and healthy production image; no feature-flag mutation.

- [ ] **Step 1: Run backend verification**

```bash
cd /Users/phw/bukae-backend
python3 scripts/check_agent_docs.py
cd api-server
./gradlew test
./gradlew postgresTest
```

Expected: agent docs check, full unit test suite, and PostgreSQL suite pass. If Docker is unavailable, report the exact Testcontainers prerequisite instead of claiming PostgreSQL verification passed.

- [ ] **Step 2: Review the final diff**

```bash
git -C /Users/phw/bukae-backend diff origin/main...HEAD --check
git -C /Users/phw/bukae-backend diff origin/main...HEAD --stat
git -C /Users/phw/bukae-backend status --short --branch
```

Expected: only planned backend code/tests changed; worktree clean after commits.

- [ ] **Step 3: Create and merge the backend PR**

Push the backend branch, open a PR describing the stable blocker contract, passed tests, no DB change, and no feature-flag change. Merge only after required checks pass.

- [ ] **Step 4: Verify deployment**

Wait for `Deploy API Server` to finish, then verify:

```bash
curl -fsS https://api.bukae.co.kr/actuator/health
```

Expected response contains `"status":"UP"`. Confirm the deployed image uses the merged commit SHA and the EC2 monitoring smoke check passed.

- [ ] **Step 5: Verify the product contract**

With an authenticated account that owns a non-terminal project, open Settings → Account → 회원탈퇴.

Expected: ordinary non-terminal project status no longer produces a blocker; the dialog says `현재 회원탈퇴를 진행할 수 있습니다.` unless an actual dispatch, credit reservation, subscription, refund, or payment blocker exists. Do not submit the destructive DELETE until the account is explicitly disposable.
