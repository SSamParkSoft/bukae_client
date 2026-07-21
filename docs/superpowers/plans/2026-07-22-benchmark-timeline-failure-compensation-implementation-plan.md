# Benchmark Timeline and Failure Compensation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finalize every benchmark scene into one continuous source-length timeline and guarantee that an exact terminal benchmark failure releases its reserved credit once.

**Architecture:** The AI worker keeps the existing OCR/narration extraction and scene-shaped API, but adds a deterministic timeline finalizer before fatal validation. Backend accepts the exact benchmark submission ID and commits failure projection, credit release, and idempotency receipt in one transaction; AI validates the committed acknowledgement. Frontend invalidates both credit caches once when polling first observes the committed terminal failure.

**Tech Stack:** Python 3.12, Temporal Python SDK, Gemini structured JSON, Java 21, Spring Boot, JPA/PostgreSQL, Next.js 16, React 19, TanStack Query, Vitest.

## Global Constraints

- Preserve the existing scene-based Frontend and Backend response contract.
- Preserve the existing OCR and narration extraction pipeline.
- Target scene duration is 10 seconds; 7 to 13 seconds is recommended and never a fatal limit.
- Scene meaning remains LLM-owned; Python only finalizes numeric time boundaries and validates structure.
- The existing scene-script resolver continues to assign every required primary transcript unit exactly once after finalization.
- Benchmark failure callbacks carry the exact `benchmarkSubmissionId`.
- Failure projection, credit release, refund history, bucket/wallet updates, and receipt commit atomically.
- No database migration.
- Do not recover the already stranded 400-credit incident reservation.
- Do not use port 3002.
- Do not deploy or push as part of this plan.
- Frontend production verification uses the Webpack build path.

---

### Task 1: Add the AI scene timeline finalizer

**Files:**
- Create: `/Users/phw/bukae-ai/src/platform/benchmark/scene_timeline_builder.py`
- Create: `/Users/phw/bukae-ai/tests/test_scene_timeline_builder.py`
- Modify: `/Users/phw/bukae-ai/src/platform/benchmark/engines/gemini_direct_engine.py`
- Modify: `/Users/phw/bukae-ai/src/platform/benchmark/normalizers/gemini_frontend_analysis.py`
- Modify: `/Users/phw/bukae-ai/tests/test_gemini_direct_engine_repair_loop.py`
- Modify: `/Users/phw/bukae-ai/tests/test_gemini_frontend_analysis_normalizer.py`
- Modify: `/Users/phw/bukae-ai/docs/architecture/benchmark-analysis-runtime.md`

**Interfaces:**
- Consumes: Gemini `normalized_analysis_tabs.structure.scenes` and source duration.
- Produces: `finalize_benchmark_scene_timeline(payload, source_duration_sec) -> dict[str, Any]` with continuous scene times and unchanged public schema.

- [ ] **Step 1: Write failing timeline-finalizer tests**

Add tests that reproduce the production gaps and enforce structural ownership:

```python
from itertools import pairwise


def analysis_payload_with_scenes(*ranges: tuple[float, float]) -> dict[str, object]:
    return {
        "normalized_analysis_tabs": {
            "structure": {
                "scenes": [
                    {
                        "scene_number": index,
                        "start_time_sec": start,
                        "end_time_sec": end,
                        "duration_sec": round(end - start, 3),
                        "time_range": f"{start:.3f}-{end:.3f}",
                    }
                    for index, (start, end) in enumerate(ranges, 1)
                ]
            }
        }
    }


def test_finalizer_closes_production_timeline_gaps() -> None:
    payload = analysis_payload_with_scenes(
        (0.0, 5.2),
        (5.2, 19.15),
        (19.15, 23.5),
        (36.0, 42.5),
        (42.5, 56.0),
        (56.0, 70.5),
        (83.0, 95.621),
    )

    finalized = finalize_benchmark_scene_timeline(
        payload=payload,
        source_duration_sec=95.621,
    )
    scenes = finalized["normalized_analysis_tabs"]["structure"]["scenes"]

    assert scenes[0]["start_time_sec"] == 0.0
    assert scenes[-1]["end_time_sec"] == 95.621
    assert all(left["end_time_sec"] == right["start_time_sec"] for left, right in pairwise(scenes))


def test_finalizer_keeps_long_scene_as_quality_only() -> None:
    finalized = finalize_benchmark_scene_timeline(
        payload=analysis_payload_with_scenes((0.0, 5.0), (36.0, 95.621)),
        source_duration_sec=95.621,
    )
    validation = validate_gemini_frontend_analysis_scene_contract(
        finalized,
        source_url="https://example.test/video",
        source_duration_sec=95.621,
        transcript_payload=None,
    )

    assert validation.passed is True
    assert any(issue.kind == "scene_duration" for issue in validation.quality_issues)
```

Also cover non-finite values, non-increasing starts, starts outside the source duration, final source coverage, and stable scene numbering.

- [ ] **Step 2: Run the new tests and confirm the missing module failure**

Run:

```bash
cd /Users/phw/bukae-ai
./venv/bin/python -m unittest -q tests.test_scene_timeline_builder
```

Expected: `ModuleNotFoundError` for `scene_timeline_builder`.

- [ ] **Step 3: Implement the deterministic finalizer**

Create the public entry point and keep mutation isolated through a deep copy:

```python
from __future__ import annotations

import math
from copy import deepcopy
from typing import Any


class BenchmarkSceneTimelineError(ValueError):
    pass


def finalize_benchmark_scene_timeline(
    *,
    payload: dict[str, Any],
    source_duration_sec: float,
) -> dict[str, Any]:
    result = deepcopy(payload)
    scenes = _structure_scenes(result)
    duration = _finite_positive(source_duration_sec, "source_duration_sec")
    if len(scenes) < 2:
        raise BenchmarkSceneTimelineError("at least two scenes are required")

    starts = [0.0]
    for index, scene in enumerate(scenes[1:], 2):
        proposed = _finite_number(scene.get("start_time_sec"), f"scene {index} start")
        if proposed <= starts[-1] or proposed >= duration:
            raise BenchmarkSceneTimelineError(f"scene {index} start is not strictly ordered")
        starts.append(round(proposed, 3))
    boundaries = [*starts, round(duration, 3)]

    for index, scene in enumerate(scenes):
        start = boundaries[index]
        end = boundaries[index + 1]
        scene["scene_number"] = index + 1
        scene["start_time_sec"] = start
        scene["end_time_sec"] = end
        scene["duration_sec"] = round(end - start, 3)
        scene["time_range"] = _format_time_range(start, end)

    return result


def _structure_scenes(payload: dict[str, Any]) -> list[dict[str, Any]]:
    tabs = payload.get("normalized_analysis_tabs")
    structure = tabs.get("structure") if isinstance(tabs, dict) else None
    scenes = structure.get("scenes") if isinstance(structure, dict) else None
    if not isinstance(scenes, list) or not all(isinstance(scene, dict) for scene in scenes):
        raise BenchmarkSceneTimelineError("normalized scene list is required")
    return scenes


def _finite_number(value: Any, field: str) -> float:
    number = float(value)
    if not math.isfinite(number):
        raise BenchmarkSceneTimelineError(f"{field} must be finite")
    return number


def _finite_positive(value: Any, field: str) -> float:
    number = _finite_number(value, field)
    if number <= 0:
        raise BenchmarkSceneTimelineError(f"{field} must be positive")
    return number


def _format_time_range(start: float, end: float) -> str:
    return f"{start:.3f}-{end:.3f}"
```

Transcript ownership is intentionally not added here. After finalization, the existing `resolve_scene_display_scripts_from_transcript_evidence` and `validate_unit_coverage` path remains authoritative for missing, duplicate, unknown, or reverse-ordered transcript IDs. Persistent/global overlays remain excluded by that existing path.

- [ ] **Step 4: Integrate finalization before every fatal scene validation**

In `_repair_analysis_payload_if_needed`, finalize the initial payload and every repaired candidate before calling `validate_gemini_frontend_analysis_scene_contract`:

```python
repaired_payload = finalize_benchmark_scene_timeline(
    payload=parsed_payload,
    source_duration_sec=source_duration_sec,
)
validation = validate_gemini_frontend_analysis_scene_contract(
    repaired_payload,
    source_url=context.source_url,
    source_duration_sec=source_duration_sec,
    transcript_payload=transcript_payload,
)
```

After `_merge_repaired_scenes`, run the same finalizer again. Do not let the repair response become authoritative for gaps or scene end times.

- [ ] **Step 5: Keep fatal and quality validation separated**

Update the tests to assert:

```python
self.assertTrue(validation.passed)
self.assertEqual(validation.issues, ())
self.assertEqual([issue.kind for issue in validation.quality_issues], ["scene_duration"])
```

Fatal scene validation remains limited to finite/order/range/coverage/gap/overlap. Transcript ownership remains fatal in the existing resolver coverage validator. `scene_count`, `scene_duration`, and `dense_scene` remain in `quality_issues`.

- [ ] **Step 6: Run focused AI tests**

Run:

```bash
cd /Users/phw/bukae-ai
./venv/bin/python -m unittest -q \
  tests.test_scene_timeline_builder \
  tests.test_gemini_direct_engine_repair_loop \
  tests.test_gemini_frontend_analysis_normalizer \
  tests.test_benchmark_transcript_extraction \
  tests.test_scene_script_resolution
```

Expected: all selected tests pass.

- [ ] **Step 7: Update runtime documentation and commit**

Document the authority order as:

```text
OCR/narration extraction -> Gemini scene semantics -> Python timeline finalization
-> fatal structural validation -> transcript resolution -> persistence
```

Run `./venv/bin/python scripts/check_agent_docs.py`, then commit:

```bash
git add src/platform/benchmark tests docs/architecture/benchmark-analysis-runtime.md
git commit -m "fix: 벤치마크 씬 타임라인을 연속 구간으로 확정한다"
```

---

### Task 2: Make Backend benchmark failure and credit release exact and atomic

**Files:**
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/dto/internal/request/ProjectFailureRecordRequest.java`
- Create: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/dto/internal/response/ProjectFailureRecordResponse.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/runtime/ProjectRuntimeInternalService.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/workflow/ProjectTemporalActivities.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project/workflow/ProjectTemporalActivitiesImpl.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/runtime/ProjectRuntimeInternalServiceTest.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/runtime/ProjectRuntimeFailurePostgresTest.java`
- Modify: `/Users/phw/bukae-backend/api-server/src/test/java/com/java/bukae/project/workflow/ProjectTemporalActivitiesImplTest.java`
- Modify: `/Users/phw/bukae-backend/docs/architecture/ai-backend-contracts.md`
- Modify: `/Users/phw/bukae-backend/docs/architecture/workflow-lifecycle.md`
- Modify: `/Users/phw/bukae-backend/docs/generated/workflow-signals.md`

**Interfaces:**
- Consumes: failure callback containing `projectId`, `source=benchmark`, and exact `benchmarkSubmissionId`.
- Produces: committed `ProjectFailureRecordResponse` with status, exact IDs, project/submission state, credit result, and released amount.

- [ ] **Step 1: Write failing request and transaction tests**

Add tests for the exact submission contract:

```java
private ProjectFailureRecordRequest benchmarkFailure(UUID submissionId) {
    return new ProjectFailureRecordRequest(
            "submitBenchmark",
            "handle_benchmark_submission",
            "BENCHMARK_ANALYSIS",
            "llm_structured_output_failed",
            "AI 응답 구조를 검증하지 못했습니다.",
            true,
            "다시 시도해 주세요.",
            "benchmark",
            "2026-07-22T03:57:22",
            "llm_structured_output_failed",
            "AI 응답 구조를 검증하지 못했습니다.",
            null,
            null,
            null,
            null,
            submissionId
    );
}


@Test
void benchmarkFailureReleasesExactReservationAndReturnsAppliedAck() {
    var result = service.recordProjectFailure(projectId, benchmarkFailure(submissionId));

    assertThat(result.status()).isEqualTo("APPLIED");
    assertThat(result.benchmarkSubmissionId()).isEqualTo(submissionId);
    assertThat(result.projectStatus()).isEqualTo("FAILED");
    assertThat(result.submissionStatus()).isEqualTo("FAILED");
    assertThat(result.creditStatus()).isEqualTo("RELEASED");
    assertThat(result.releasedAmount()).isEqualTo(400L);
}


@Test
void benchmarkFailureDoesNotSelectLatestDifferentSubmission() {
    assertThatThrownBy(() -> service.recordProjectFailure(
            projectId,
            benchmarkFailure(otherProjectSubmissionId)
    )).isInstanceOf(IllegalArgumentException.class);

    UUID eventId = creditEventRepository
            .findEventIdByReference(submissionId, CreditEventType.RESERVATION)
            .orElseThrow();
    assertThat(creditEventRepository.findById(eventId).orElseThrow().getReleasedAmount()).isZero();
}
```

PostgreSQL coverage must assert one `REFUND` history, event settled with released 400, allocation released 400, bucket reserved reduced by 400, and wallet restored by 400.

- [ ] **Step 2: Run focused Backend tests and confirm failure**

Run:

```bash
cd /Users/phw/bukae-backend/api-server
./gradlew test \
  --tests 'com.java.bukae.project.runtime.ProjectRuntimeInternalServiceTest' \
  --tests 'com.java.bukae.project.runtime.ProjectRuntimeFailurePostgresTest' \
  --tests 'com.java.bukae.project.workflow.ProjectTemporalActivitiesImplTest'
```

Expected: compilation/test failure because `benchmarkSubmissionId` and the response do not exist.

- [ ] **Step 3: Extend the additive request and response contracts**

Append `UUID benchmarkSubmissionId` to `ProjectFailureRecordRequest`; update existing convenience constructors to pass `null`.

Create:

```java
public record ProjectFailureRecordResponse(
        String status,
        UUID projectId,
        UUID benchmarkSubmissionId,
        String projectStatus,
        String submissionStatus,
        String creditStatus,
        long releasedAmount
) {
}
```

Do not add a table or column.

- [ ] **Step 4: Replace latest-submission inference with exact locking**

For `source=benchmark`, require the supplied ID and call the existing repository method:

```java
BenchmarkSubmission submission = benchmarkSubmissionRepository
        .findForUpdateByBenchmarkSubmissionIdAndProjectId(
                requireBenchmarkSubmissionId(request),
                projectId
        )
        .orElseThrow(() -> new IllegalArgumentException(
                "benchmark submission does not belong to project"
        ));
```

The temporary old-payload path may call `findLatestByProjectIdForUpdate` only when exactly one analyzing submission exists. Zero or multiple candidates throw and perform no mutation.

- [ ] **Step 5: Include the exact submission in the idempotency receipt**

Build a v2 failure key and receipt metadata containing the exact submission ID:

```java
String key = callbackKey(
        "project_failure:v2",
        projectId,
        failureSource,
        request.benchmarkSubmissionId(),
        signalName,
        operationName,
        failureCategory,
        digest(errorMessage)
);
```

The receipt claim stays inside the existing `@Transactional` method. A later ledger or projection exception must roll it back.

- [ ] **Step 6: Return committed failure and credit results**

Capture the existing `refundCreditIfPresent` result rather than discarding it:

```java
Optional<CreditEvent> refunded = creditService.refundCreditIfPresent(submissionId);
String creditStatus = refunded
        .map(event -> event.getReleasedAmount() > 0 ? "RELEASED" : "ALREADY_SETTLED")
        .orElse("ABSENT");
long releasedAmount = refunded.map(CreditEvent::getReleasedAmount).orElse(0L);

return new ProjectFailureRecordResponse(
        "APPLIED",
        projectId,
        submissionId,
        project.getStatus().name(),
        submission.getStatus().name(),
        creditStatus,
        releasedAmount
);
```

Duplicate receipts return `NOOP_DUPLICATE`; already terminal project fences return `NOOP_TERMINAL`. Validation, ownership, repository, and ledger errors throw instead of returning success.

- [ ] **Step 7: Return the acknowledgement from the Temporal activity**

Change the interface and implementation from `void` to `Map<String, Object>`:

```java
@ActivityMethod(name = "recordProjectFailure")
Map<String, Object> recordProjectFailure(Map<String, Object> request);
```

Convert the response record with `objectMapper.convertValue(result, new TypeReference<>() {})` only after `recordProjectFailure` returns successfully.

- [ ] **Step 8: Run Backend focused tests and documentation checks**

Run:

```bash
cd /Users/phw/bukae-backend
python3 scripts/check_agent_docs.py
cd api-server
./gradlew test \
  --tests 'com.java.bukae.project.runtime.ProjectRuntimeInternalServiceTest' \
  --tests 'com.java.bukae.project.runtime.ProjectRuntimeFailurePostgresTest' \
  --tests 'com.java.bukae.project.workflow.ProjectTemporalActivitiesImplTest'
```

Expected: all selected tests pass.

- [ ] **Step 9: Document and commit the Backend contract**

Document the exact ID, transaction order, acknowledgement statuses, and legacy fail-closed rule. Commit:

```bash
git add api-server/src/main api-server/src/test docs/architecture docs/generated/workflow-signals.md
git commit -m "fix: 벤치마크 실패와 크레딧 반환을 원자적으로 처리한다"
```

---

### Task 3: Make AI failure persistence verify the Backend acknowledgement

**Files:**
- Modify: `/Users/phw/bukae-ai/src/platform/workflows/persistence_payloads.py`
- Modify: `/Users/phw/bukae-ai/src/platform/workflows/project_workflow.py`
- Create: `/Users/phw/bukae-ai/src/platform/workflows/failure_persistence_ack.py`
- Modify: `/Users/phw/bukae-ai/tests/test_project_persistence_payloads.py`
- Modify: `/Users/phw/bukae-ai/tests/test_project_workflow_runtime.py`
- Modify: `/Users/phw/bukae-ai/tests/test_project_workflow_steps.py`
- Modify: `/Users/phw/bukae-ai/docs/architecture/ai-backend-contracts.md`
- Modify: `/Users/phw/bukae-ai/docs/architecture/workflow-lifecycle.md`
- Modify: `/Users/phw/bukae-ai/docs/generated/workflow-signals.md`
- Modify: `/Users/phw/bukae-ai/docs/product/failure-surfaces.md`

**Interfaces:**
- Consumes: queued benchmark signal ID and Backend `recordProjectFailure` acknowledgement.
- Produces: exact root/nested failure payload and `validate_failure_persistence_ack(...)` that rejects false success.

- [ ] **Step 1: Write failing payload and acknowledgement tests**

Add exact assertions:

```python
failure = {
    "failureCategory": "llm_structured_output_failed",
    "summary": "AI 응답 구조를 검증하지 못했습니다.",
    "retryable": True,
    "occurredAt": "2026-07-22T03:57:22+09:00",
}
payload = build_project_failure_persistence_payload(
    project_id="project-1",
    benchmark_submission_id="submission-1",
    signal_name="submitBenchmark",
    operation_name="handle_benchmark_submission",
    failure=failure,
    current_step="BENCHMARK_ANALYSIS",
)
self.assertEqual(payload["benchmarkSubmissionId"], "submission-1")
self.assertEqual(payload["payload"]["benchmarkSubmissionId"], "submission-1")

ack = validate_failure_persistence_ack(
    response={
        "status": "APPLIED",
        "projectId": "project-1",
        "benchmarkSubmissionId": "submission-1",
        "projectStatus": "FAILED",
        "submissionStatus": "FAILED",
        "creditStatus": "RELEASED",
        "releasedAmount": 400,
    },
    project_id="project-1",
    benchmark_submission_id="submission-1",
)
self.assertEqual(ack["status"], "APPLIED")
```

Also assert that missing IDs, mismatched IDs, malformed response, analyzing state, and unknown credit status raise `FailurePersistenceAckError`.

- [ ] **Step 2: Run focused tests and confirm failure**

Run:

```bash
cd /Users/phw/bukae-ai
./venv/bin/python -m unittest -q \
  tests.test_project_persistence_payloads \
  tests.test_project_workflow_steps \
  tests.test_project_workflow_runtime
```

Expected: tests fail because the failure payload and acknowledgement validator are absent.

- [ ] **Step 3: Add the exact failure ID to root and nested payloads**

Extend the builder signature and payload:

```python
def build_project_failure_persistence_payload(
    *,
    project_id: str,
    signal_name: str,
    operation_name: str,
    failure: dict[str, Any],
    current_step: str,
    benchmark_submission_id: str | None = None,
    **references: Any,
) -> dict[str, Any]:
    ...
    if benchmark_submission_id:
        payload["benchmarkSubmissionId"] = benchmark_submission_id
        payload["payload"]["benchmarkSubmissionId"] = benchmark_submission_id
```

For benchmark source, absence of the ID raises before dispatch.

- [ ] **Step 4: Validate committed acknowledgement semantics**

Create:

```python
class FailurePersistenceAckError(RuntimeError):
    pass


def validate_failure_persistence_ack(
    *,
    response: Any,
    project_id: str,
    benchmark_submission_id: str | None,
) -> dict[str, Any]:
    ack = dict(response or {}) if isinstance(response, dict) else {}
    if ack.get("projectId") != project_id:
        raise FailurePersistenceAckError("project failure ack projectId mismatch")
    if benchmark_submission_id and ack.get("benchmarkSubmissionId") != benchmark_submission_id:
        raise FailurePersistenceAckError("project failure ack benchmarkSubmissionId mismatch")
    if ack.get("status") == "APPLIED":
        if ack.get("projectStatus") != "FAILED" or ack.get("submissionStatus") != "FAILED":
            raise FailurePersistenceAckError("project failure ack is not terminal")
        if ack.get("creditStatus") not in {"RELEASED", "ABSENT", "ALREADY_SETTLED"}:
            raise FailurePersistenceAckError("project failure ack credit status is invalid")
        return ack
    if ack.get("status") in {"NOOP_DUPLICATE", "NOOP_TERMINAL", "APPLIED_PREPARATION"}:
        return ack
    raise FailurePersistenceAckError("project failure ack status is invalid")
```

- [ ] **Step 5: Wire queued benchmark ID and acknowledgement verification**

In the workflow exception path:

```python
benchmark_submission_id = queued_event.payload.get("benchmarkSubmissionId")
response = await self._execute_persistence_activity(
    ACTIVITY_RECORD_PROJECT_FAILURE,
    build_project_failure_persistence_payload(
        project_id=self._state.project_id,
        benchmark_submission_id=benchmark_submission_id,
        signal_name=queued_event.signal_name,
        operation_name=failed_operation_name,
        failure=failure,
        current_step=self._state.current_step,
    ),
)
validate_failure_persistence_ack(
    response=response,
    project_id=self._state.project_id,
    benchmark_submission_id=benchmark_submission_id,
)
failure_persisted = True
```

Only set `failure_persisted` after validation. A bad acknowledgement must raise through the persistence activity path so the existing Temporal retry policy applies.

- [ ] **Step 6: Run focused AI workflow tests and documentation checks**

Run:

```bash
cd /Users/phw/bukae-ai
./venv/bin/python scripts/check_agent_docs.py
./venv/bin/python -m unittest -q \
  tests.test_project_persistence_payloads \
  tests.test_project_workflow_steps \
  tests.test_project_workflow_runtime \
  tests.test_failure_classification
```

Expected: all selected tests pass.

- [ ] **Step 7: Commit the AI failure contract**

```bash
git add src/platform/workflows tests docs/architecture docs/generated/workflow-signals.md docs/product/failure-surfaces.md
git commit -m "fix: 실패 제출과 크레딧 보상 응답을 검증한다"
```

---

### Task 4: Reconcile Frontend credit caches once after terminal failure

**Files:**
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/creditQuery.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/analysisPage/hooks/state/useAnalysisResource.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/lib/services/creditQuery.test.ts`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/analysisPage/hooks/state/useAnalysisResource.test.ts`

**Interfaces:**
- Consumes: first polling snapshot satisfying `isAnalysisTerminalFailure`.
- Produces: one invalidation of both `credit-summary` and `credit-account` query families per project.

- [ ] **Step 1: Write failing cache tests**

Add the service assertion:

```typescript
it('invalidates both credit query families', async () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

  await invalidateCreditCaches(queryClient)

  expect(invalidate).toHaveBeenNthCalledWith(1, { queryKey: CREDIT_SUMMARY_QUERY_KEY })
  expect(invalidate).toHaveBeenNthCalledWith(2, { queryKey: CREDIT_ACCOUNT_QUERY_KEY })
})
```

The hook test must emit repeated identical terminal snapshots and assert the helper is called once for the project.

- [ ] **Step 2: Run focused Vitest and confirm failure**

Run:

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm exec vitest run \
  lib/services/creditQuery.test.ts \
  features/analysisPage/hooks/state/useAnalysisResource.test.ts
```

Expected: failure because `invalidateCreditCaches` and terminal reconciliation are absent.

- [ ] **Step 3: Add the shared invalidation helper**

```typescript
export async function invalidateCreditCaches(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    invalidateCreditSummary(queryClient),
    invalidateCreditAccount(queryClient),
  ])
}
```

- [ ] **Step 4: Reconcile exactly once in the polling hook**

Add `useQueryClient`, a project-keyed ref, and this branch immediately after `nextSnapshot` is built:

```typescript
const queryClient = useQueryClient()
const reconciledTerminalCreditRef = useRef<Set<string>>(new Set())

if (
  isAnalysisTerminalFailure(nextSnapshot) &&
  !reconciledTerminalCreditRef.current.has(projectId)
) {
  reconciledTerminalCreditRef.current.add(projectId)
  await invalidateCreditCaches(queryClient)
}
```

Backend's contract guarantees that terminal `FAILED` is visible only after refund commit, so no retry timer or UI change is added.

- [ ] **Step 5: Run focused Frontend verification**

Run:

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm exec vitest run \
  lib/services/creditQuery.test.ts \
  features/analysisPage/hooks/state/useAnalysisResource.test.ts
pnpm typecheck
pnpm exec eslint \
  lib/services/creditQuery.ts \
  lib/services/creditQuery.test.ts \
  features/analysisPage/hooks/state/useAnalysisResource.ts \
  features/analysisPage/hooks/state/useAnalysisResource.test.ts
pnpm exec next build --webpack
```

Expected: tests, typecheck, lint, and Webpack build pass. Do not start an E2E or development server.

- [ ] **Step 6: Commit the Frontend reconciliation**

```bash
git add apps/bukae_analyze/lib/services/creditQuery.ts \
  apps/bukae_analyze/lib/services/creditQuery.test.ts \
  apps/bukae_analyze/features/analysisPage/hooks/state/useAnalysisResource.ts \
  apps/bukae_analyze/features/analysisPage/hooks/state/useAnalysisResource.test.ts
git commit -m "[analyze] fix: 분석 실패 후 크레딧 잔액을 갱신한다"
```

---

### Task 5: Run one cross-repository final gate

**Files:**
- Verify only; no new production files.

**Interfaces:**
- Consumes: completed Tasks 1-4.
- Produces: contract-aligned commits with explicit passed and blocked evidence.

- [ ] **Step 1: Verify the cross-repository contract strings**

Run:

```bash
rg -n "benchmarkSubmissionId|creditStatus|releasedAmount|APPLIED|NOOP_DUPLICATE" \
  /Users/phw/bukae-ai/src/platform/workflows \
  /Users/phw/bukae-backend/api-server/src/main/java/com/java/bukae/project
```

Expected: matching camelCase field names and acknowledgement values in both repositories.

- [ ] **Step 2: Run the AI final gate once**

```bash
cd /Users/phw/bukae-ai
./venv/bin/python scripts/check_agent_docs.py
./venv/bin/python -m unittest -q \
  tests.test_benchmark_transcript_extraction \
  tests.test_scene_timeline_builder \
  tests.test_gemini_direct_engine_repair_loop \
  tests.test_gemini_frontend_analysis_normalizer \
  tests.test_scene_script_resolution \
  tests.test_benchmark_runtime \
  tests.test_project_persistence_payloads \
  tests.test_project_workflow_steps \
  tests.test_project_workflow_runtime \
  tests.test_failure_classification
```

- [ ] **Step 3: Run the Backend final gate once**

```bash
cd /Users/phw/bukae-backend
python3 scripts/check_agent_docs.py
cd api-server
./gradlew test
```

- [ ] **Step 4: Run the Frontend final gate once**

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm exec vitest run \
  lib/services/creditQuery.test.ts \
  features/analysisPage/hooks/state/useAnalysisResource.test.ts
pnpm typecheck
pnpm exec next build --webpack
```

- [ ] **Step 5: Inspect final Git state and stop**

Run:

```bash
git -C /Users/phw/bukae-ai status --short --branch
git -C /Users/phw/bukae-backend status --short --branch
git -C /Users/phw/bukae_client status --short --branch
```

Stop when the requested code is committed, the gates above pass, no unrelated changes were included, and no deployment or push occurred. Report each commit, changed files, passed commands, attempted-but-blocked checks, and remaining production-canary risk.
