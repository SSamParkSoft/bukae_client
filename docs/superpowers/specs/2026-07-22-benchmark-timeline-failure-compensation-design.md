# Benchmark Timeline and Failure Compensation Design

## Goal

Prevent benchmark analysis from failing because Gemini leaves timeline gaps, while guaranteeing that every terminal benchmark failure records the exact failed submission and releases its reserved credit.

## Scope

- Preserve the existing scene-based Frontend and Backend response contract.
- Preserve the existing OCR and narration extraction pipeline.
- Keep scene duration near 10 seconds without enforcing a hard maximum.
- Add exact failure correlation and durable credit compensation across AI and Backend.
- Refresh Frontend credit caches after a terminal analysis failure.
- Do not recover the already stranded 400-credit reservation from the 2026-07-22 incident.
- Do not add a database migration.
- Do not add legacy scene-contract compatibility.

## Problem 1: Unstable Scene Timeline

The AI worker already extracts OCR and narration before the main benchmark analysis. The extracted transcript contains ordered units with timestamps and stable IDs. However, the main Gemini response is still treated as authoritative for scene start and end times.

Gemini can therefore return semantically usable scenes with uncovered intervals such as `23.5 -> 36.0` or `70.5 -> 83.0`. The fatal timeline validator rejects those gaps, one repair request repeats the defect, and analysis fails at 92 percent.

The missing boundary is not another extraction stage. It is an authoritative timeline-finalization stage between Gemini scene composition and fatal validation.

## Timeline Authority

### Responsibilities

- Gemini owns scene meaning, ordering, role, title, explanation, and approximate scene starts.
- The AI worker owns final numeric scene boundaries and structural integrity.
- The existing scene-script resolver owns transcript-unit assignment and exact-once coverage validation after boundaries are finalized.
- Spring Backend and Frontend continue consuming the existing scene response shape.

### Authoritative inputs

The timeline finalizer consumes:

- original source duration;
- Gemini scene proposals and their proposed start times.

Normalized OCR and narration remain Gemini context and are assigned to finalized scenes by the existing resolver. Persistent titles, brands, and other global overlays remain available to every relevant scene but do not control exact-once primary transcript coverage.

### Boundary algorithm

1. Reject non-finite source duration or transcript-unit times.
2. Validate that Gemini's proposed scene starts are finite, inside the source duration, and strictly increasing.
3. Preserve Gemini's scene order.
4. Set the first scene start to `0`.
5. For each adjacent scene pair, use the next scene's proposed start as their one shared boundary.
6. Set `current.end_time_sec` and `next.start_time_sec` to that same boundary.
7. Set the final scene end to the exact source duration.
8. Recompute `duration_sec`, `time_range`, and sequential scene numbers.

Silent or purely visual spans are valid. They are absorbed into an adjacent scene by the shared boundary and do not create fabricated transcript text.

For the observed failure, `scene 3 end=23.5` and `scene 4 start=36.0` become one shared `36.0` boundary. Scene 3 covers the silent or visual span, while scene 4 keeps its Gemini-proposed start.

### Scene duration policy

- Target: 10 seconds.
- Recommended range: 7 to 13 seconds.
- Scene count, short scenes, long scenes, and dense scenes are quality signals only.
- Semantic and transcript boundaries take priority over the target duration.
- Duration alone never fails the analysis.

### Validation order

Validation runs after timeline finalization.

Fatal conditions:

- non-finite source or scene times;
- scene order cannot be established;
- a scene has an invalid or empty time range;
- the finalized timeline does not start at zero or end at source duration;
- finalized scenes contain a gap or overlap;
- a proposed scene start is outside the source duration or not strictly increasing.

After structural validation, the existing scene-script resolver assigns normalized OCR/narration IDs to finalized scenes. Its existing coverage validator treats a required primary unit that is missing, duplicated, unknown, or out of order as a resolver failure.

Quality-only conditions:

- scene duration outside 7 to 13 seconds;
- scene count differs from the duration-based recommendation;
- one scene contains unusually dense transcript evidence.

Gemini may receive one repair request for invalid semantic fields or unusable proposed starts. Every repaired response is finalized again before structural validation. If fatal timeline, resolver ownership, or schema errors remain, the analysis fails explicitly rather than returning a fabricated result.

## Problem 2: Failed Analysis Leaves Reserved Credit

The production incident proves that the AI activity failed while:

- the project remained `BENCHMARK_ANALYZING`;
- the benchmark submission remained `ANALYZING` at 92 percent;
- the credit event remained `RESERVED` for 400 credits;
- no `REFUND` history was created.

The current failure payload identifies the project and source but omits `benchmarkSubmissionId`. Backend therefore falls back to a latest-submission lookup, and the AI workflow treats any non-exception persistence response as success without checking whether the failure and credit settlement were actually applied.

## Exact Failure Contract

### AI request

Every benchmark failure callback includes `benchmarkSubmissionId` at both the root and nested payload levels. The ID comes from the queued benchmark signal and is not reconstructed from project state.

Required benchmark failure fields:

- `projectId`;
- `benchmarkSubmissionId`;
- `source=benchmark`;
- `failureCategory`;
- `failureSummary`;
- `retryable`;
- `occurredAt`;
- signal and operation names.

### Backend transaction

For a benchmark failure, Backend performs one transaction in this order:

1. lock the project;
2. lock the exact submission by `projectId + benchmarkSubmissionId`;
3. claim an idempotency receipt containing the submission ID;
4. mark the project failed;
5. mark the exact submission failed;
6. release the exact submission's reserved credit;
7. create the positive refund history and update wallet/bucket balances;
8. write project view/event projections;
9. commit the transaction.

Any persistence or ledger exception rolls back the project, submission, refund, and receipt together so Temporal can retry safely. The UI navigation action is never a refund trigger.

### Backend acknowledgement

The activity returns a structured acknowledgement only after commit:

- `APPLIED`: failure state committed;
- `NOOP_DUPLICATE`: the same committed callback was already applied;
- `NOOP_TERMINAL`: a conflicting terminal project state prevented mutation;
- `APPLIED_PREPARATION`: reference-template-only failure path.

The acknowledgement includes project ID, benchmark submission ID, project status, submission status, credit status, and released amount. Credit status distinguishes `RELEASED`, `ABSENT`, and `ALREADY_SETTLED`.

Unknown submission IDs, cross-project IDs, malformed acknowledgements, validation errors, and database errors raise the activity error instead of returning apparent success.

### AI acknowledgement handling

The AI workflow sets `failure_persisted=true` only after validating the acknowledgement:

- IDs must match the queued benchmark signal;
- `APPLIED` must report failed project/submission state;
- credit settlement must be a recognized terminal result;
- malformed, missing, or non-applied acknowledgements raise a retryable persistence failure.

This prevents a false-success response from leaving the workflow and database in an analyzing/reserved state.

## Frontend Reconciliation

Backend must expose terminal `FAILED` only after the failure/refund transaction commits. When polling first observes terminal analysis failure, Frontend invalidates both credit query families exactly once per project:

- `credit-summary`;
- `credit-account`.

This changes neither the error UI nor navigation. It only prevents the Header and Settings panel from retaining the pre-refund balance after navigation.

## Compatibility and Migration

- No database schema change is required.
- Backend may temporarily accept an old benchmark failure payload only when exactly one analyzing submission exists for the project. Zero or multiple candidates fail closed.
- New AI callbacks always send the exact submission ID.
- The existing scene API remains unchanged.
- Existing completed projects do not require conversion.

## Verification

### AI

- Reproduce the observed `23.5 -> 36.0` and `70.5 -> 83.0` gaps and verify continuous final scenes.
- Verify first start `0`, last end equals source duration, and every adjacent boundary is equal.
- Verify transcript units are neither missing nor duplicated.
- Verify global overlays do not control boundaries.
- Verify long scenes produce quality issues but succeed.
- Verify invalid ownership produces one repair and then explicit failure.
- Verify benchmark failure payload contains the submission ID and only a valid Backend acknowledgement counts as persisted.

### Backend

- With multiple submissions, fail and refund only the supplied submission ID.
- Reservation 400 becomes released 400 with one refund history entry and restored wallet/bucket balances.
- Duplicate callbacks do not create a second refund.
- A failure after receipt claim rolls back receipt, project, submission, and credit changes.
- Cross-project or unknown submission IDs perform no mutation and raise an activity error.

### Frontend

- Terminal failure invalidates both credit query families once.
- Repeated polling does not repeat invalidation.
- Navigating home cannot reuse the pre-refund credit cache.
- No E2E or development server uses port 3002.

## Deployment Order

1. Deploy Backend with additive request/acknowledgement support.
2. Deploy AI with the exact failure ID, acknowledgement validation, and timeline finalizer.
3. Deploy Frontend cache reconciliation.
4. Run a disposable failure canary and verify project, submission, event, allocation, bucket, history, and wallet rows.

Frontend deployment is not implied by implementation and requires separate user approval.

## Stop Condition

The work is complete when focused tests pass in all affected repositories, AI benchmark analysis no longer fails on repairable timeline gaps, an induced terminal benchmark failure atomically releases its reservation exactly once, and the existing scene-based UI/API contract remains unchanged.
