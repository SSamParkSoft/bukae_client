# History + Credit MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** MVP에서 완료된 프로젝트만 My Page/history에 노출하고, 완료 프로젝트는 열람/PDF export만 허용하며, 신규 분석·생성 실행에는 크레딧을 안전하게 차감/환불한다.

**Architecture:** Backend를 단일 권한/과금 source of truth로 둔다. History는 완료 프로젝트만 반환하는 별도 조회 API로 만들고, credit은 기존 `CreditService`/`CreditHistory`를 재사용해 “시작 시 차감, 실패 persistence 시 환불”로 MVP를 얇게 구현한다. Frontend는 profile hover에 plan/credit/My Page를 표시하고, My Page에서 완료 프로젝트만 `/shooting-guide?projectId=...&generationRequestId=...`로 열람한다.

**Tech Stack:** Spring Boot/JPA/Temporal persistence activities, existing backend credit domain, Next.js app router, Zod API schemas, existing `bukae_analyze` service/mapper layering.

## Global Constraints

- History에는 완료 프로젝트만 노출한다.
- 진행중/실패/취소 프로젝트는 사용자 history에 노출하지 않는다.
- 완료 프로젝트는 열람과 PDF 추출만 가능하다.
- 완료 프로젝트에서 AI 재분석/재생성/수정 저장은 MVP에서 막는다.
- PDF 추출은 export/read 행위이므로 크레딧을 차감하지 않는다.
- 신규 분석 시작과 신규 generation 시작에만 크레딧을 차감한다.
- 크레딧 차감은 1분/2분/3분 duration tier 기준으로 한다.
- 분석 시작 시점에는 실제 duration이 아직 확정되지 않을 수 있으므로 MVP는 보수적으로 3분 분석 tier를 먼저 차감하고, 분석 성공 후 확정된 duration tier가 1분/2분이면 차액을 환불한다.
- generation은 분석 결과에 확정 저장된 duration tier를 재사용해 차감한다.
- 실패 persistence가 기록되면 해당 referenceId 기준으로 기존 차감분을 환불한다.
- 초기 플랜은 10,000 credits를 기본값으로 둔다.
- 기본 tier 비용은 1분 이하 `analysis=120/generation=160`, 2분 이하 `analysis=150/generation=180`, 3분 이하 `analysis=200/generation=240`으로 둔다.
- 값은 코드 상수보다 backend config/env override가 가능해야 한다.
- Frontend는 `apps/bukae_analyze` 경계만 수정한다.
- Backend/AI repo는 `develop`에서 feature branch를 만들고 PR target은 `main`이다.
- Frontend build 검증은 Webpack build path를 사용한다.

---

## Evidence Snapshot

### Frontend

- `apps/bukae_analyze/lib/types/api/project.ts:15-34` — `ProjectDetailSchema`가 `activeGenerationRequestId`를 아직 파싱하지 않는다.
- `apps/bukae_analyze/lib/services/mappers/projectAnalysisMapper.ts:50-67` — project polling mapper도 active generation id를 domain으로 내리지 않는다.
- `apps/bukae_analyze/app/(shell)/shooting-guide/page.tsx:63-69` — 서버 bootstrap은 `projectId`와 `generationRequestId`가 모두 있을 때만 generation을 가져온다.
- `apps/bukae_analyze/features/shootingGuide/hooks/state/useShootingGuideGenerationBootstrap.ts:77-85` — query에 `generationRequestId`가 없으면 localStorage의 stored id로 보정한다.
- `apps/bukae_analyze/features/shootingGuide/hooks/state/useShootingGuideGenerationBootstrap.ts:87-137` — `briefVersionId`가 있고 active generation id가 없으면 generation을 새로 시작한다.
- `apps/bukae_analyze/features/shootingGuide/ui/ShootingGuideDocumentDownloadButton.tsx:21-38` — PDF 버튼은 기존 generation artifact를 읽어 print HTML을 여는 export/read 흐름이다.
- `apps/bukae_analyze/app/(shell)/_components/Header.tsx:13-48` — 현재 profile hover에는 logout만 있다.

### Backend

- `api-server/src/main/java/com/java/bukae/project/entity/ProjectStatus.java:3-16` — 완료 상태는 `COMPLETED`, 실패/취소는 `FAILED`/`CANCELLED`.
- `api-server/src/main/java/com/java/bukae/project/runtime/ProjectRuntimeInternalService.java:795-821` — generation 완료 시 `GenerationRequest`, `GenerationView`, `Project`, `ProjectView`가 완료 상태로 갱신된다.
- `api-server/src/main/java/com/java/bukae/project/service/ProjectResponseAssembler.java:22-46` — project detail 조립 시 `GenerationView.generationRequestId`를 `activeGenerationRequestId`로 넣을 수 있다.
- `api-server/src/main/java/com/java/bukae/project/repository/ProjectRepository.java:12-14` — 현재 사용자별 최신 20개 조회는 있으나 완료 프로젝트 전용 조회는 없다.
- `api-server/src/main/java/com/java/bukae/user/service/credit/CreditService.java:60-99` — 기존 즉시 차감 `deductCredit()`이 있다.
- `api-server/src/main/java/com/java/bukae/user/service/credit/CreditService.java:165-209` — 기존 referenceId 기반 멱등 환불 `refundCredit()`이 있다.
- `api-server/src/main/java/com/java/bukae/user/controller/CreditController.java:20-43` — 현재 credit API는 `/api/v1/user/credit/balance`, `/history`이다.
- `api-server/src/main/java/com/java/bukae/project/runtime/ProjectRuntimeInternalService.java:867-1128` — AI/Temporal failure persistence의 중앙 지점이 있다.
- `api-server/src/main/java/com/java/bukae/project/service/ProjectBenchmarkService.java:934-953` — benchmark analysis raw payload/scene duration에서 총 duration을 계산하는 helper가 이미 있다. 이 값을 credit tier 확정에도 재사용할 수 있다.

### AI Worker

- `src/platform/workflows/workflow_steps.py:57-70` — generation step은 persistence 성공 후 workflow state를 `COMPLETED`/`RESULT`로 바꾼다.
- `src/platform/workflows/project_workflow.py:455-532` — activity 실패 시 `recordProjectFailure` persistence activity를 호출하고 retryable이면 workflow를 살린다.
- `src/platform/workflows/persistence_payloads.py:58-98` — failure payload에는 `generationRequestId`가 포함될 수 있다.
- `src/platform/workflows/policies.py:13-20` — 현재 AI workflow는 `RESULT`에서도 `requestGeneration` signal을 허용한다. 완료 프로젝트 read-only 정책을 확실히 하려면 Backend에서 완료 상태 generation 시작을 막아야 한다.

---

## File Structure

### Backend (`/Users/phw/bukae-backend`)

- Create `api-server/src/main/java/com/java/bukae/user/config/CreditProperties.java`
  - `initialGrant`, `oneMinuteAnalysisCost`, `oneMinuteGenerationCost`, `twoMinuteAnalysisCost`, `twoMinuteGenerationCost`, `threeMinuteAnalysisCost`, `threeMinuteGenerationCost`, `planName`, `planTotal` config holder.
- Create `api-server/src/main/java/com/java/bukae/user/service/credit/CreditTier.java`
  - duration tier enum/value object: `ONE_MINUTE`, `TWO_MINUTE`, `THREE_MINUTE`.
- Create `api-server/src/main/java/com/java/bukae/user/service/credit/CreditCostPolicy.java`
  - maps duration seconds to tier and tier to analysis/generation costs.
- Modify `api-server/src/main/resources/application.properties`
  - `app.credit.*` default values.
- Modify `api-server/src/main/java/com/java/bukae/user/dto/credit/CreditResponse.java`
  - balance + plan metadata.
- Modify `api-server/src/main/java/com/java/bukae/user/controller/CreditController.java`
  - return enriched credit summary.
- Modify `api-server/src/main/java/com/java/bukae/user/service/credit/CreditService.java`
  - add `getSummary()`, `ensureInitialGrant()`, and idempotent partial refund/adjustment helper for analysis tier settlement.
- Create `api-server/src/main/java/com/java/bukae/project/dto/response/ProjectHistoryItemResponse.java`
  - completed project list item for My Page.
- Create `api-server/src/main/java/com/java/bukae/project/service/ProjectHistoryService.java`
  - fetch only completed projects, join/use `GenerationView` to expose `generationRequestId`.
- Modify `api-server/src/main/java/com/java/bukae/project/repository/ProjectRepository.java`
  - add `findTop20ByUserIdAndStatusOrderByUpdatedAtDesc(UUID userId, ProjectStatus status)`.
- Modify `api-server/src/main/java/com/java/bukae/project/controller/ProjectController.java`
  - add `GET /api/v1/projects/history`.
- Modify `api-server/src/main/java/com/java/bukae/project/service/ProjectBenchmarkService.java`
  - deduct max analysis tier before sending benchmark workflow signal; settle tier delta after benchmark analysis duration is known.
- Modify `api-server/src/main/java/com/java/bukae/project/service/ProjectGenerationService.java`
  - block generation if project is `COMPLETED`; deduct generation credits from persisted benchmark duration tier only for allowed new generation.
- Modify `api-server/src/main/java/com/java/bukae/project/runtime/ProjectRuntimeInternalService.java`
  - refund analysis/generation credits when failure source is `benchmark`/`generation`.
- Test files:
  - `api-server/src/test/java/com/java/bukae/project/service/ProjectHistoryServiceTest.java`
  - `api-server/src/test/java/com/java/bukae/project/controller/ProjectControllerTest.java`
  - `api-server/src/test/java/com/java/bukae/project/service/ProjectGenerationServiceTest.java`
  - `api-server/src/test/java/com/java/bukae/project/runtime/ProjectRuntimeInternalServiceTest.java`
  - `api-server/src/test/java/com/java/bukae/user/service/credit/CreditServiceTest.java`

### Frontend (`/Users/phw/bukae_client/apps/bukae_analyze`)

- Modify `lib/services/endpoints.ts`
  - add `projects.history`, `credits.summary`.
- Modify `lib/types/api/project.ts`
  - add `activeGenerationRequestId` to `ProjectDetailSchema`.
  - add `ProjectHistoryItemSchema`.
- Create `lib/types/api/credit.ts`
  - credit summary schema.
- Create `lib/services/credits.ts`
  - fetch credit summary.
- Create `lib/services/projectHistory.ts`
  - fetch completed history.
- Create `lib/services/mappers/projectHistoryMapper.ts`
  - map history item to read-only route target.
- Modify `app/(shell)/_components/Header.tsx`
  - profile hover shows plan, credit, My Page, logout.
- Create `app/(shell)/my-page/page.tsx`
  - completed projects list only.
- Create `features/projectHistory/ui/ProjectHistoryList.tsx`
  - read-only list.
- Modify shooting guide generation bootstrap guard if needed:
  - prevent history route from accidentally starting generation when only read-only IDs are present.
- Tests:
  - mapper tests for history route.
  - header profile rendering test.
  - My Page service/schema test.

### AI Worker (`/Users/phw/bukae-ai`)

- No primary code change required for MVP if Backend blocks completed-project mutation.
- Optional safety test/change:
  - `src/platform/workflows/policies.py` currently allows `requestGeneration` in `RESULT`; keep only if retry/legacy needs it, but Backend must not send this signal for completed projects.
  - Add a regression test documenting that MVP read-only completion is enforced by Backend, not AI workflow.

---

## Backend Tasks

### Task 1: Credit Config + Summary API

**Files:**
- Create: `api-server/src/main/java/com/java/bukae/user/config/CreditProperties.java`
- Create: `api-server/src/main/java/com/java/bukae/user/service/credit/CreditTier.java`
- Create: `api-server/src/main/java/com/java/bukae/user/service/credit/CreditCostPolicy.java`
- Modify: `api-server/src/main/resources/application.properties`
- Modify: `api-server/src/main/java/com/java/bukae/user/dto/credit/CreditResponse.java`
- Modify: `api-server/src/main/java/com/java/bukae/user/service/credit/CreditService.java`
- Modify: `api-server/src/main/java/com/java/bukae/user/controller/CreditController.java`
- Test: `api-server/src/test/java/com/java/bukae/user/service/credit/CreditServiceTest.java`

**Interfaces:**
- Produces:
  - `CreditService.getSummary(UUID userId): CreditResponse`
  - `CreditProperties.initialGrant(): long`
  - `CreditCostPolicy.tierForDurationSec(Double durationSec): CreditTier`
  - `CreditCostPolicy.analysisCost(CreditTier tier): long`
  - `CreditCostPolicy.generationCost(CreditTier tier): long`
  - `CreditCostPolicy.maxAnalysisCost(): long`

- [ ] **Step 1: Add backend credit properties**

```java
package com.java.bukae.user.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.credit")
public record CreditProperties(
        long initialGrant,
        long oneMinuteAnalysisCost,
        long oneMinuteGenerationCost,
        long twoMinuteAnalysisCost,
        long twoMinuteGenerationCost,
        long threeMinuteAnalysisCost,
        long threeMinuteGenerationCost,
        String planName,
        long planTotal
) {
    public CreditProperties {
        if (initialGrant <= 0) initialGrant = 10_000L;
        if (oneMinuteAnalysisCost <= 0) oneMinuteAnalysisCost = 120L;
        if (oneMinuteGenerationCost <= 0) oneMinuteGenerationCost = 160L;
        if (twoMinuteAnalysisCost <= 0) twoMinuteAnalysisCost = 150L;
        if (twoMinuteGenerationCost <= 0) twoMinuteGenerationCost = 180L;
        if (threeMinuteAnalysisCost <= 0) threeMinuteAnalysisCost = 200L;
        if (threeMinuteGenerationCost <= 0) threeMinuteGenerationCost = 240L;
        if (planName == null || planName.isBlank()) planName = "MVP Beta";
        if (planTotal <= 0) planTotal = initialGrant;
    }
}
```

- [ ] **Step 2: Add credit tier policy**

```java
package com.java.bukae.user.service.credit;

public enum CreditTier {
    ONE_MINUTE,
    TWO_MINUTE,
    THREE_MINUTE
}
```

```java
package com.java.bukae.user.service.credit;

import com.java.bukae.user.config.CreditProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class CreditCostPolicy {

    private final CreditProperties properties;

    public CreditTier tierForDurationSec(Double durationSec) {
        if (durationSec != null && durationSec > 0 && durationSec <= 60.0) {
            return CreditTier.ONE_MINUTE;
        }
        if (durationSec != null && durationSec > 60.0 && durationSec <= 120.0) {
            return CreditTier.TWO_MINUTE;
        }
        return CreditTier.THREE_MINUTE;
    }

    public long analysisCost(CreditTier tier) {
        return switch (tier) {
            case ONE_MINUTE -> properties.oneMinuteAnalysisCost();
            case TWO_MINUTE -> properties.twoMinuteAnalysisCost();
            case THREE_MINUTE -> properties.threeMinuteAnalysisCost();
        };
    }

    public long generationCost(CreditTier tier) {
        return switch (tier) {
            case ONE_MINUTE -> properties.oneMinuteGenerationCost();
            case TWO_MINUTE -> properties.twoMinuteGenerationCost();
            case THREE_MINUTE -> properties.threeMinuteGenerationCost();
        };
    }

    public long maxAnalysisCost() {
        return analysisCost(CreditTier.THREE_MINUTE);
    }
}
```

- [ ] **Step 3: Register properties**

Add default config:

```properties
app.credit.initial-grant=${CREDIT_INITIAL_GRANT:10000}
app.credit.one-minute-analysis-cost=${CREDIT_ANALYSIS_1M:120}
app.credit.one-minute-generation-cost=${CREDIT_GENERATION_1M:160}
app.credit.two-minute-analysis-cost=${CREDIT_ANALYSIS_2M:150}
app.credit.two-minute-generation-cost=${CREDIT_GENERATION_2M:180}
app.credit.three-minute-analysis-cost=${CREDIT_ANALYSIS_3M:200}
app.credit.three-minute-generation-cost=${CREDIT_GENERATION_3M:240}
app.credit.plan-name=${CREDIT_PLAN_NAME:MVP Beta}
app.credit.plan-total=${CREDIT_PLAN_TOTAL:10000}
```

Also ensure the application enables configuration properties via existing convention or add `@EnableConfigurationProperties(CreditProperties.class)` to the main app/config class.

- [ ] **Step 4: Extend `CreditResponse`**

Shape:

```json
{
  "balance": 10000,
  "planName": "MVP Beta",
  "planTotal": 10000,
  "tiers": [
    {
      "tier": "ONE_MINUTE",
      "maxDurationSec": 60,
      "analysisCost": 120,
      "generationCost": 160
    },
    {
      "tier": "TWO_MINUTE",
      "maxDurationSec": 120,
      "analysisCost": 150,
      "generationCost": 180
    },
    {
      "tier": "THREE_MINUTE",
      "maxDurationSec": 180,
      "analysisCost": 200,
      "generationCost": 240
    }
  ]
}
```

- [ ] **Step 5: Implement `CreditService.getSummary()`**

`getSummary(userId)` must:
- create/grant initial credits if no wallet exists,
- return current balance,
- include plan/cost metadata.

MVP note: if existing users have no wallet, first summary call grants `initialGrant` with `CreditType.EVENT`, description `MVP initial credit grant`, referenceId `null`.

- [ ] **Step 6: Update controller**

Keep existing endpoint:

```txt
GET /api/v1/user/credit/balance
```

but return enriched `CreditResponse`.

- [ ] **Step 7: Test**

Run:

```bash
./gradlew test --tests '*CreditServiceTest*'
```

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add api-server/src/main/java/com/java/bukae/user api-server/src/main/resources/application.properties api-server/src/test/java/com/java/bukae/user
git commit -m "[bukae-backend] feat: MVP 크레딧 요약 응답 추가"
```

### Task 2: Completed-only History API

**Files:**
- Create: `api-server/src/main/java/com/java/bukae/project/dto/response/ProjectHistoryItemResponse.java`
- Create: `api-server/src/main/java/com/java/bukae/project/service/ProjectHistoryService.java`
- Modify: `api-server/src/main/java/com/java/bukae/project/repository/ProjectRepository.java`
- Modify: `api-server/src/main/java/com/java/bukae/project/controller/ProjectController.java`
- Test: `api-server/src/test/java/com/java/bukae/project/service/ProjectHistoryServiceTest.java`
- Test: `api-server/src/test/java/com/java/bukae/project/controller/ProjectControllerTest.java`

**Interfaces:**
- Produces:
  - `GET /api/v1/projects/history`
  - list item fields: `projectId`, `title`, `benchmarkUrl`, `generationRequestId`, `generationStatus`, `createdAt`, `updatedAt`

- [ ] **Step 1: Add repository method**

```java
List<Project> findTop20ByUserIdAndStatusOrderByUpdatedAtDesc(UUID userId, ProjectStatus status);
```

- [ ] **Step 2: Add response DTO**

```java
public record ProjectHistoryItemResponse(
        UUID projectId,
        String title,
        String benchmarkUrl,
        UUID generationRequestId,
        String generationStatus,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {}
```

- [ ] **Step 3: Implement service**

Rules:
- fetch only `ProjectStatus.COMPLETED`,
- include only items with `GenerationView.generationRequestId != null`,
- do not include failed/cancelled/in-progress projects,
- do not create or mutate any project state.

- [ ] **Step 4: Add controller route**

```txt
GET /api/v1/projects/history
```

Use authenticated principal user id.

- [ ] **Step 5: Test**

Assert:
- completed project appears,
- failed/cancelled/generation-in-progress projects do not appear,
- project owned by another user does not appear,
- item includes `generationRequestId`.

Run:

```bash
./gradlew test --tests '*ProjectHistoryServiceTest*' --tests '*ProjectControllerTest*'
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add api-server/src/main/java/com/java/bukae/project api-server/src/test/java/com/java/bukae/project
git commit -m "[bukae-backend] feat: 완료 프로젝트 히스토리 API 추가"
```

### Task 3: Credit Deduction + Refund Hooks

**Files:**
- Modify: `api-server/src/main/java/com/java/bukae/project/service/ProjectBenchmarkService.java`
- Modify: `api-server/src/main/java/com/java/bukae/project/service/ProjectGenerationService.java`
- Modify: `api-server/src/main/java/com/java/bukae/project/runtime/ProjectRuntimeInternalService.java`
- Test: `api-server/src/test/java/com/java/bukae/project/service/ProjectGenerationServiceTest.java`
- Test: `api-server/src/test/java/com/java/bukae/project/runtime/ProjectRuntimeInternalServiceTest.java`

**Interfaces:**
- Consumes:
  - `CreditService.deductCredit(userId, amount, description, referenceId)`
  - `CreditService.refundCredit(referenceId)`
  - `CreditService.refundCreditAmount(userId, amount, description, referenceId)` or equivalent idempotent partial refund helper
  - `CreditCostPolicy.maxAnalysisCost()`
  - `CreditCostPolicy.tierForDurationSec(durationSec)`
  - `CreditCostPolicy.analysisCost(tier)`
  - `CreditCostPolicy.generationCost(tier)`

- [ ] **Step 1: Deduct max analysis credits at benchmark submit**

Use `benchmarkSubmissionId` as `referenceId`.

Description:

```txt
벤치마크 분석 시작 (3분 이하 선차감)
```

If credit is insufficient, do not enqueue workflow signal.

- [ ] **Step 2: Settle analysis tier after benchmark success**

After benchmark analysis is persisted and `totalDurationSec()` can resolve the source duration:

1. compute actual tier using `CreditCostPolicy.tierForDurationSec(totalDurationSec)`,
2. compute `delta = maxAnalysisCost - analysisCost(actualTier)`,
3. if `delta > 0`, refund only the delta with an idempotent settlement reference id,
4. persist the resolved duration/tier in a place generation can read.

Do not use `CreditService.refundCredit(benchmarkSubmissionId)` for this tier delta. That helper refunds the full original `USE` amount and would conflict with failure refunds. Add a separate idempotent partial refund helper that checks `existsByReferenceIdAndType(settlementReferenceId, CreditType.REFUND)` before calling `addCredit()`.

Settlement reference id:

```java
UUID settlementReferenceId = UUID.nameUUIDFromBytes(
        ("analysis-tier-settlement:" + benchmarkSubmissionId).getBytes(StandardCharsets.UTF_8)
);
```

Preferred persistence:
- add nullable fields to `BenchmarkSubmission` or `BenchmarkAnalysisView`:
  - `sourceDurationSec`
  - `creditTier`
  - `analysisCreditCost`

If schema migration is intentionally avoided for MVP, derive tier from the latest benchmark analysis raw payload at generation time, but add tests proving the derivation is stable.

- [ ] **Step 3: Deduct generation credits at generation create**

Use `generationRequestId` as `referenceId`.

Important order:
1. validate project is not `COMPLETED`,
2. create `GenerationRequest`,
3. resolve stored benchmark duration tier,
4. deduct `CreditCostPolicy.generationCost(tier)` using generated `generationRequestId`,
5. enqueue workflow signal.

Description:

```txt
촬영가이드 생성 시작 ({tier})
```

- [ ] **Step 4: Block completed project mutation**

In `ProjectGenerationService.createGeneration()`, if project status is `COMPLETED`, throw `BusinessException(ErrorCode.INVALID_INPUT_VALUE, "완료된 프로젝트는 다시 생성할 수 없습니다.")`.

This is the MVP read-only enforcement point. AI workflow policy can still allow `RESULT`, but Backend must not send that signal.

- [ ] **Step 5: Refund on failure persistence**

In `ProjectRuntimeInternalService.recordProjectFailure()`:
- if `failureSource == "benchmark"` and `failureBenchmarkSubmission != null`, call `creditService.refundCredit(failureBenchmarkSubmission.getBenchmarkSubmissionId())`.
- if `failureSource == "generation"` and `generationRequestId != null`, call `creditService.refundCredit(generationRequestId)`.
- Keep refund idempotent via existing `CreditService.refundCredit()`.
- Benchmark failure can only happen before successful tier settlement. If a duplicate/late failure arrives after a successful benchmark persistence, stale/duplicate failure guards should ignore it before refund.

- [ ] **Step 6: Test**

Assert:
- benchmark submit charges 3분 analysis tier before signal enqueue,
- insufficient credit prevents signal enqueue,
- 1분/2분 benchmark success refunds analysis tier delta once,
- tier delta refund uses a separate deterministic settlement reference id and does not block full failure refund idempotency,
- 3분 benchmark success does not refund tier delta,
- generation create charges generation tier from persisted benchmark duration tier,
- generation create on completed project fails and does not deduct,
- generation failure calls refund with `generationRequestId`,
- benchmark failure calls refund with `benchmarkSubmissionId`,
- duplicate failure does not double refund because `refundCredit()` is idempotent.

Run:

```bash
./gradlew test --tests '*ProjectBenchmarkServiceTest*' --tests '*ProjectGenerationServiceTest*' --tests '*ProjectRuntimeInternalServiceTest*'
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add api-server/src/main/java/com/java/bukae/project api-server/src/test/java/com/java/bukae/project
git commit -m "[bukae-backend] feat: 분석 생성 크레딧 차감과 실패 환불 적용"
```

---

## Frontend Tasks

### Task 4: Frontend API Contracts

**Files:**
- Modify: `apps/bukae_analyze/lib/services/endpoints.ts`
- Modify: `apps/bukae_analyze/lib/types/api/project.ts`
- Create: `apps/bukae_analyze/lib/types/api/credit.ts`
- Create: `apps/bukae_analyze/lib/services/credits.ts`
- Create: `apps/bukae_analyze/lib/services/projectHistory.ts`
- Create: `apps/bukae_analyze/lib/services/mappers/projectHistoryMapper.ts`
- Test: `apps/bukae_analyze/lib/services/mappers/projectHistoryMapper.test.ts`

**Interfaces:**
- Consumes:
  - `GET /api/v1/user/credit/balance`
  - `GET /api/v1/projects/history`
- Produces:
  - `CreditSummary`
  - `CompletedProjectHistoryItem`

- [ ] **Step 1: Add endpoints**

```ts
credits: {
  summary: `${BASE}/user/credit/balance`,
},
projects: {
  history: `${BASE}/projects/history`,
}
```

- [ ] **Step 2: Add schemas**

Credit summary:

```ts
export const CreditSummarySchema = z.object({
  balance: z.number(),
  planName: z.string(),
  planTotal: z.number(),
  tiers: z.array(z.object({
    tier: z.enum(['ONE_MINUTE', 'TWO_MINUTE', 'THREE_MINUTE']),
    maxDurationSec: z.number(),
    analysisCost: z.number(),
    generationCost: z.number(),
  })),
})
```

History item:

```ts
export const ProjectHistoryItemSchema = z.object({
  projectId: z.string().uuid(),
  title: z.string().nullable().optional(),
  benchmarkUrl: z.string().nullable().optional(),
  generationRequestId: z.string().uuid(),
  generationStatus: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
```

- [ ] **Step 3: Map route target**

Mapper output:

```ts
{
  projectId,
  title: title || '제목 없는 프로젝트',
  href: `/shooting-guide?projectId=${projectId}&generationRequestId=${generationRequestId}`,
  readOnly: true
}
```

- [ ] **Step 4: Test**

Run:

```bash
pnpm test lib/services/mappers/projectHistoryMapper.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/bukae_analyze/lib
git commit -m "[bukae_analyze] feat: 히스토리 크레딧 API 계약 추가"
```

### Task 5: Header Profile Credit Menu + My Page

**Files:**
- Modify: `apps/bukae_analyze/app/(shell)/_components/Header.tsx`
- Modify: `apps/bukae_analyze/features/auth/hooks/state/useHeaderProfile.ts`
- Create: `apps/bukae_analyze/app/(shell)/my-page/page.tsx`
- Create: `apps/bukae_analyze/features/projectHistory/ui/ProjectHistoryList.tsx`
- Test: add focused component/mapper tests following existing app conventions.

**Interfaces:**
- Consumes:
  - `getCreditSummary()`
  - `getProjectHistory()`

- [ ] **Step 1: Extend profile state**

Expose:

```ts
creditSummary: CreditSummary | null
isCreditLoading: boolean
```

Load lazily on mounted authenticated header.

- [ ] **Step 2: Update dropdown**

Dropdown should show:
- plan name,
- `잔여크레딧 / 총크레딧`,
- My Page link,
- logout button.

Keep existing hover/focus pattern.

- [ ] **Step 3: Create My Page**

Route:

```txt
/my-page
```

Content:
- title: `마이페이지`
- section: `완료된 프로젝트`
- empty state: `완료된 프로젝트가 아직 없어요.`
- list completed projects only.

- [ ] **Step 4: Ensure completed project opens read-only view**

History item links to:

```txt
/shooting-guide?projectId={projectId}&generationRequestId={generationRequestId}
```

This route must not include `briefVersionId`, because `briefVersionId` without active generation id can start a new generation.

- [ ] **Step 5: Test**

Run:

```bash
pnpm lint
pnpm test
pnpm typecheck
pnpm exec next build --webpack
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/bukae_analyze/app apps/bukae_analyze/features apps/bukae_analyze/lib
git commit -m "[bukae_analyze] feat: 마이페이지와 크레딧 프로필 메뉴 추가"
```

---

## AI Worker Tasks

### Task 6: Read-only Completion Contract Documentation/Test

**Files:**
- Modify or add: `tests/test_project_workflow_policies.py`
- Optional docs note in repo-local docs if available.

**Interfaces:**
- Consumes backend contract: completed project mutation is blocked before `requestGeneration` signal is sent.

- [ ] **Step 1: Add a policy documentation test or comment**

Document current fact:

```python
def test_request_generation_result_policy_is_backend_guarded_for_mvp(self):
    self.assertTrue(is_signal_allowed("RESULT", SIGNAL_REQUEST_GENERATION))
```

The test name should make clear this is not the read-only enforcement point.

- [ ] **Step 2: Run focused tests**

```bash
venv/bin/python -m pytest tests/test_project_workflow_policies.py tests/test_project_workflow_steps.py -q
```

Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add tests/test_project_workflow_policies.py
git commit -m "[bukae-ai] feat: 완료 프로젝트 읽기 전용 책임 경계 명시"
```

---

## Cross-Repo Verification

- [ ] Backend:

```bash
cd /Users/phw/bukae-backend
./gradlew test --tests '*CreditServiceTest*' --tests '*ProjectHistoryServiceTest*' --tests '*ProjectBenchmarkServiceTest*' --tests '*ProjectGenerationServiceTest*' --tests '*ProjectRuntimeInternalServiceTest*'
```

- [ ] AI:

```bash
cd /Users/phw/bukae-ai
venv/bin/python -m pytest tests/test_project_workflow_policies.py tests/test_project_workflow_steps.py -q
```

- [ ] Frontend:

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm lint
pnpm test
pnpm typecheck
pnpm exec next build --webpack
```

- [ ] Manual smoke:
  - Login user sees plan/credit in profile hover.
  - My Page shows only completed projects.
  - Completed project opens shooting guide.
  - PDF download opens print window.
  - Completed project cannot start new generation.
  - Insufficient credit blocks new analysis/generation.
  - Simulated generation failure refunds once.

---

## Risks / Decisions

- Existing backend credit model is not true reserve/confirm/release. MVP uses immediate `USE` ledger + idempotent `REFUND`.
- Analysis tier is unknown at submit time. MVP uses conservative 3분 analysis precharge and refunds the tier delta after benchmark success. This avoids adding a backend media duration probe before MVP.
- If worker dies before failure persistence, refund will not happen automatically. This is acceptable for MVP only if ops can manually refund via `CreditService.addCredit()`/admin tooling later; stronger reserve state should be a follow-up.
- Backend must block completed project mutation because AI workflow currently allows `requestGeneration` in `RESULT`.
- Frontend history links must include `generationRequestId`; otherwise shooting guide bootstrap may not load completed artifacts.
- Completed project read-only is not a frontend-only rule. Backend must reject mutation APIs for completed projects.

---

## Self-Review

- Spec coverage:
  - Completed-only history: Task 2, Task 5.
  - Read-only completed project: Task 3, Task 5.
  - PDF still allowed: Task 5 uses existing PDF export path and no credit hooks.
  - Credit costs 10,000 and 1분/2분/3분 tier: Task 1, Task 3.
  - Failure refund: Task 3.
  - Cross-repo boundary: Task 6 and Cross-Repo Verification.
- Placeholder scan:
  - No TBD/TODO placeholders remain.
- Type consistency:
  - `generationRequestId` is used consistently for frontend route and backend history DTO.
  - `referenceId` for credit deduction/refund is `benchmarkSubmissionId` for analysis and `generationRequestId` for generation.
