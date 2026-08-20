# 레퍼런스 분석 시작 응답 entitlement Zod 수정 Implementation Plan

> **For agentic workers:** Use the `superpowers:writing-plans` format. This is a plan only; execute product changes only after separate execute approval.

## Goal and frozen boundary

Fix the POST `/api/v1/reference-analyses` runtime parse failure caused by required top-level `promptUnlocked` and `reportUnlocked` booleans, while preserving the GET polling schema and UI.

Execution base and branch:

- Base: `5c251c4c1623464c206d2c6ff98040a902f549cc`
- Branch: `codex/reference-entitlement-zod-fix-20260821`
- Design: `/Users/phw/bukae_client/apps/bukae_analyze/docs/superpowers/specs/2026-08-21-reference-entitlement-zod-design.md`

Future product diff is limited to exactly:

- `lib/types/api/referenceIntelligence.ts`
- `lib/services/referenceIntelligence.ts`
- `lib/services/referenceIntelligence.test.ts`

Do not change UI, hooks, mappers, endpoints, request body, unlock schema, Backend/AI, DB, environment, dependencies, deployment, push, or traffic. Do not remove `.strict()` or add `passthrough()`.

## One TDD task — separate POST parsing from GET polling

### RED — add the real POST shape regression first

In `lib/services/referenceIntelligence.test.ts`, add a sanitized inline response based on the existing `statusResponse` with:

```ts
promptUnlocked: false,
reportUnlocked: false,
```

Mock a successful `202` POST response and assert `createReferenceAnalysis(request, idempotencyKey)` resolves to the complete response. Keep assertions for the unchanged endpoint, flat request body, JSON header, and idempotency key.

Run:

```sh
pnpm exec vitest run lib/services/referenceIntelligence.test.ts
```

Expected RED before implementation: the current `ReferenceAnalysisStatusResponseSchema` rejects both fields as unrecognized keys because it is the strict 14-field schema.

### GREEN — add the POST-only strict schema and use it only for create

In `lib/types/api/referenceIntelligence.ts`:

1. Preserve `ReferenceAnalysisResponseSchema` and `ReferenceAnalysisStatusResponseSchema` as the existing strict GET/status contract without entitlement fields.
2. Add `ReferenceAnalysisCreateResponseSchema` containing the same V2 envelope, lifecycle/duration/result/failure refinements, and required non-null `z.boolean()` fields `promptUnlocked` and `reportUnlocked`.
3. Keep unknown-key rejection and export `ReferenceAnalysisCreateResponseDto`.
4. Keep `ReferenceArtifactUnlockResponseSchema` unchanged.

If shared validation is factored, use a private raw shape/refinement helper so status rules are not duplicated or weakened.

In `lib/services/referenceIntelligence.ts`:

1. Change `createReferenceAnalysis` to return `ReferenceAnalysisCreateResponseDto` and parse with `ReferenceAnalysisCreateResponseSchema`.
2. Leave `getReferenceAnalysis` on `ReferenceAnalysisStatusResponseSchema`.
3. Leave endpoint, request, headers, error handling, and unlock adapter unchanged.

### GREEN — preserve GET and close the create contract

In the same test file, assert:

- an existing QUEUED/COMPLETED `statusResponse` without entitlement fields still parses through `getReferenceAnalysis`/`ReferenceAnalysisStatusResponseSchema`;
- `ReferenceAnalysisCreateResponseSchema.parse(createResponse)` succeeds;
- POST `promptUnlocked: null`, `reportUnlocked: 'true'`, and an unknown top-level key fail;
- existing unlock response tests remain independent and green.

No UI test is needed because `ReferenceSubmissionForm`, `ReferenceSubmissionModal`, the submit hook, polling, and redirect behavior are unchanged.

## Final verification and commit boundary

After execute approval and implementation:

```sh
pnpm exec vitest run lib/services/referenceIntelligence.test.ts
pnpm typecheck
pnpm lint
pnpm exec next build --webpack
git diff --check
```

Expected: focused POST/GET/strict tests pass; typecheck, lint, Webpack, and diff-check pass. Review `git diff --name-only` and require exactly the three product files above. Do not run push, deploy, SQL, merge, or traffic enablement.

This planning task commits only these two documents:

```sh
git add docs/superpowers/specs/2026-08-21-reference-entitlement-zod-design.md docs/superpowers/plans/2026-08-21-reference-entitlement-zod.md
git commit -m '[analyze] docs: 레퍼런스 시작 응답 Zod 수정 계획'
```

## Self-review

- Task count: PASS — one RED → GREEN → final-gates task only.
- Contract: PASS — POST requires both booleans; GET remains the old strict shape; unlock remains independent.
- Scope: PASS — future implementation is three files; current commit is two docs only.
- Safety: PASS — no optional fields, passthrough, UI change, API request change, or deployment action.
- Verification: PASS — exact focused Vitest, typecheck, lint, Webpack, and diff-check commands are present.
