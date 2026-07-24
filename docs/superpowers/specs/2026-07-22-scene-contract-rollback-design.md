# Scene Contract Rollback Design

## Goal

Return benchmark analysis, script display, planning, and filming-guide generation to the previous scene-based contract. Keep scene duration near 10 seconds without making duration alone a fatal validation rule.

## Product Decision

- Remove the role-based scene contract introduced on 2026-07-22.
- Remove independent narration/subtitle script-track UI and API consumption introduced with that contract.
- Remove reference-template scene split/merge and `sourceSceneIds` generation added for that contract.
- Restore the previous behavior where benchmark scenes are the shared unit for analysis display, script selection, planning, and filming-guide cards.
- Preserve unrelated fixes committed after the feature, including safe failure-message handling, credit behavior, modal layering, and existing layout work outside the reverted feature.

## Scene Duration Policy

- Target scene duration: approximately 10 seconds.
- Recommended range: 7 to 13 seconds.
- The Gemini prompt should prefer semantic, visual, transcript, and shot-change boundaries while staying near the target.
- A result outside the recommended range triggers exactly one LLM repair request that asks Gemini to move scenes toward the target without breaking semantic boundaries.
- Scene duration and scene count are quality signals, not fatal contract errors.
- If the repair still returns a short or long scene, accept it when the mandatory timeline contract passes.

## Mandatory Timeline Contract

Analysis succeeds only when scenes:

- are ordered by time;
- cover the source timeline from beginning to end within the existing small timing tolerance;
- contain no uncovered internal gaps;
- contain no overlapping duplicated time ranges;
- use finite, forward-moving start and end times.

Duration preference must never cause an otherwise complete analysis to fail.

## Cross-Repository Behavior

### AI

- Revert the 2026-07-22 role-scene, independent script-track, and reference split/merge feature merge.
- Restore the previous scene payload and reference-template flow.
- Apply only the new non-fatal 10-second target policy and its regression tests.

### Backend

- Remove the script-track response/projection contract added for the reverted feature.
- Preserve unrelated benchmark failure-projection idempotency and safe failure-summary fixes.
- Continue accepting the restored AI scene payload.

### Frontend

- Remove independent script-track tabs, DTOs, mappers, planning preview changes, mocks, and E2E coverage added for the reverted feature.
- Restore the previous scene-based analysis and script-selection flow.
- Preserve unrelated modal, settings, pricing, project, and error-surface work.
- Do not deploy the Frontend as part of this task.

## Verification

- AI: regression showing a scene longer than 13 seconds does not fail solely for duration; timeline gaps, overlaps, invalid order, and incomplete end coverage still fail; focused benchmark/reference tests and repository minimum checks pass.
- Backend: focused DTO/projection/workflow tests and full Gradle tests pass.
- Frontend: focused mapper/component/planning tests, lint, typecheck, and Webpack production build pass. Mock E2E, if needed, uses ports 3302 and 4410 only and never touches port 3002.
- Cross-repository: restored payload shape is accepted end to end without script-track fields or `sourceSceneIds`.

## Exclusions

- No DB or migration work.
- No production deployment.
- No new sentence-level or line-level script editor.
- No legacy compatibility layer for the reverted script-track contract.
