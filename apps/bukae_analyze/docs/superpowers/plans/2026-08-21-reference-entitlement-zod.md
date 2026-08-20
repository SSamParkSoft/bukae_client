# 레퍼런스 분석 공통 응답 entitlement Zod 수정 Implementation Plan

> **For agentic workers:** Use the `superpowers:writing-plans` format. This plan is implementation guidance only.

## Goal and frozen boundary

Fix POST와 GET `/api/v1/reference-analyses` 응답의 top-level `promptUnlocked`와 `reportUnlocked` parse failure를 공통 strict schema에서 해결한다.

- POST와 GET은 동일한 V2 response schema를 사용한다.
- 두 필드는 required non-null boolean이다.
- 기존 service adapter parse, request, endpoint, headers, hook, mapper, UI는 유지한다.

Implementation diff는 정확히 다음 2개 파일이다.

- `lib/types/api/referenceIntelligence.ts`
- `lib/services/referenceIntelligence.test.ts`

`lib/services/referenceIntelligence.ts`는 diff가 없어야 한다. UI, Backend/AI, DB, 환경, dependency, push, deploy, merge, traffic 변경은 금지한다.

Base: `5c251c4c1623464c206d2c6ff98040a902f549cc`
Branch: `codex/reference-entitlement-zod-fix-20260821`
Design: `docs/superpowers/specs/2026-08-21-reference-entitlement-zod-design.md`

## One TDD task — align the common POST/GET contract

### RED

`lib/services/referenceIntelligence.test.ts`의 sanitized inline `statusResponse` fixture에 다음 두 필드를 추가하고, 같은 fixture를 POST와 GET adapter 테스트에서 사용한다.

```ts
promptUnlocked: false,
reportUnlocked: false,
```

POST는 성공 `202` response로 `createReferenceAnalysis`가 complete response를 반환하는지, GET은 동일 shape로 `getReferenceAnalysis`가 반환하는지 검증한다. 기존 endpoint, flat request body, JSON header, idempotency key assertion은 유지한다.

실행:

```sh
pnpm exec vitest run lib/services/referenceIntelligence.test.ts
```

기대 RED: 현재 공통 `ReferenceAnalysisStatusResponseSchema`의 14-field strict object가 두 필드를 `unrecognized_keys`로 거부한다.

### GREEN

`lib/types/api/referenceIntelligence.ts`에서만 schema를 수정한다.

1. 공통 `ReferenceAnalysisResponseSchema`에 `promptUnlocked: z.boolean()`과 `reportUnlocked: z.boolean()`을 required field로 추가한다.
2. 기존 `.strict()`와 lifecycle/duration/result/failure refinement를 유지한다.
3. `ReferenceAnalysisStatusResponseSchema = ReferenceAnalysisResponseSchema` alias와 inferred status type을 유지한다.
4. 별도 `ReferenceAnalysisCreateResponseSchema/type`을 만들지 않는다.
5. `ReferenceArtifactUnlockResponseSchema`는 변경하지 않는다.

`lib/services/referenceIntelligence.ts`는 원래의 공통 `ReferenceAnalysisStatusResponseSchema.parse()` 경로를 그대로 유지한다.

### GREEN contract regressions

같은 test file에서 공통 schema에 대해 다음을 검증한다.

- POST와 GET response에 두 필드가 있으면 parse 성공
- `status: 'METADATA_PENDING'`와 `durationSec: null`은 성공
- `promptUnlocked` 누락은 실패
- `promptUnlocked: null`은 실패
- `reportUnlocked: 'true'`는 실패
- unknown top-level key는 실패
- 기존 unlock response test는 독립적으로 통과

별도 fixture JSON·UI test·service source 변경은 필요 없다. production payload는 복사하지 않고 sanitized inline object만 사용한다.

## Final verification and commit boundary

```sh
pnpm exec vitest run lib/services/referenceIntelligence.test.ts
pnpm typecheck
pnpm lint
pnpm exec next build --webpack
git diff --check
```

기대 결과: focused test, typecheck, lint, Webpack, diff-check 모두 성공한다. 최종 `git diff --name-only`는 정확히 두 product files만 포함하고, `lib/services/referenceIntelligence.ts`는 변경되지 않아야 한다.

제품 commit:

```sh
git add lib/types/api/referenceIntelligence.ts lib/services/referenceIntelligence.test.ts
git commit -m '[analyze] fix: 레퍼런스 분석 응답 entitlement 필드 파싱'
```

## Self-review

- Task count: PASS — one RED → GREEN → final-gates task.
- Contract: PASS — POST·GET 공통 16-field strict schema; unlock 9-field schema independent.
- Scope: PASS — product 변경 2개 파일; service/UI/fixture JSON 외 파일 불변.
- Strictness: PASS — optional, nullable, passthrough, unknown-key 허용 없음.
- Verification: PASS — focused Vitest, typecheck, lint, Webpack, diff-check exact commands present.
