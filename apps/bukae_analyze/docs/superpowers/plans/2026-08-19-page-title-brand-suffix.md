# Page Title Brand Suffix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use the `superpowers:writing-plans` format. Execute this plan only after a separate execute approval. Steps are test-first and preserve the file boundary below.

## Goal

Apply the approved page-title contract through existing Next.js root metadata inheritance:

- root/default title is exactly `Bukae(부캐)`;
- every normal Next.js route title is its existing page name followed by exactly ` | Bukae(부캐)`;
- `/reference` changes its raw page name from `레퍼런스 인텔리전스` to `레퍼런스 분석`, producing `레퍼런스 분석 | Bukae(부캐)`;
- `/shooting-guide` and `/shooting-guide/document` are normal route consumers of the central template;
- generated standalone print/PDF HTML direct `<title>촬영가이드 & 스크립트</title>` remains unchanged.

## Approved source and baseline

- Approved design: `/Users/phw/bukae_client/apps/bukae_analyze/docs/superpowers/specs/2026-08-19-page-title-brand-suffix-design.md`
- Approved design commit: `dbcf3211`
- Root metadata: `/Users/phw/bukae_client/apps/bukae_analyze/app/layout.tsx`
- Shared SEO constants: `/Users/phw/bukae_client/apps/bukae_analyze/lib/seo.ts`
- Reference route metadata: `/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/reference/page.tsx`
- Print HTML title: `/Users/phw/bukae_client/apps/bukae_analyze/features/shootingGuide/lib/shootingGuidePrintDocument.ts`

The current root layout has `title.default = DEFAULT_TITLE` and `title.template = '%s | Bukae'`. The current `DEFAULT_TITLE` is not the approved exact root title, and the reference route still exposes `레퍼런스 인텔리전스`.

## Architecture and invariants

Use one central suffix constant and keep `SITE_NAME = 'Bukae'` unchanged. `SITE_NAME` also feeds applicationName, Open Graph siteName, and structured data; changing it would expand the branding surface beyond this task.

The implementation must use this shape:

```ts
export const SITE_NAME = 'Bukae'
export const PAGE_TITLE_SUFFIX = 'Bukae(부캐)'
export const DEFAULT_TITLE = 'Bukae(부캐)'
```

`app/layout.tsx` must use `title.default = DEFAULT_TITLE` and `title.template = '%s | ${PAGE_TITLE_SUFFIX}'`. Root Open Graph/Twitter title must resolve to `Bukae(부캐)` through `DEFAULT_TITLE`.

Normal route modules keep raw titles and do not receive repeated suffix literals. Next.js parent metadata inheritance supplies final browser titles for `/login`, `/pricing`, `/mobile-preview`, `/oauth/*`, `/reference`, `/projects`, `/analysis`, `/ai-planning`, `/planning-setup`, `/shooting-guide`, and `/shooting-guide/document`.

Do not add `generateMetadata`, client-side `document.title`, a route-by-route title helper, or a second metadata template.

## Global constraints

- This document is a plan only; do not execute product changes until a new execute approval is received.
- Do not change API, domain types, UI copy outside the `/reference` metadata title, routing, SEO structured-data names, or generated print/PDF HTML.
- Do not change `SITE_NAME`.
- Do not change the direct print title in `features/shootingGuide/lib/shootingGuidePrintDocument.ts`.
- Do not add per-route suffix hardcoding or client title synchronization.
- Do not add dependencies, push, deploy, or enable traffic.

## Exact file boundary

### Create

- `app/layout.metadata.test.ts` — focused metadata contract test for root metadata and the reference route metadata.

### Modify

- `lib/seo.ts` — add `PAGE_TITLE_SUFFIX` and set `DEFAULT_TITLE` to exactly `Bukae(부캐)`.
- `app/layout.tsx` — import `PAGE_TITLE_SUFFIX` and use it only in central `title.template`; preserve existing metadata fields and `SITE_NAME` usage.
- `app/(shell)/reference/page.tsx` — change only raw `metadata.title` to `레퍼런스 분석`.
- `features/shootingGuide/lib/shootingGuidePrintDocument.test.ts` — add or retain a regression assertion for the unchanged standalone title.

### Explicitly unchanged

- All other route page files, including `app/(shell)/shooting-guide/page.tsx` and `app/shooting-guide/document/page.tsx`.
- `features/shootingGuide/lib/shootingGuidePrintDocument.ts`.
- `app/mobile-preview/page.tsx` Open Graph/Twitter share-card copy.
- `app/error.tsx`, `app/(shell)/error.tsx`, and `app/global-error.tsx`.

## Bite-sized TDD execution sequence

### Task 1 — Freeze root, template, and reference metadata expectations

**Files:** Test `app/layout.metadata.test.ts`; source under test `app/layout.tsx`, `app/(shell)/reference/page.tsx`, `lib/seo.ts`.

#### Step 1: Write the failing test

Create a node-environment Vitest test that imports the exported metadata objects and shared constants. Mock only module side effects needed to import the root layout; do not render the application.

Assert the exact contract:

```ts
expect(DEFAULT_TITLE).toBe('Bukae(부캐)')
expect(PAGE_TITLE_SUFFIX).toBe('Bukae(부캐)')
expect(rootMetadata.title).toEqual({ default: 'Bukae(부캐)', template: '%s | Bukae(부캐)' })
expect(rootMetadata.openGraph?.title).toBe('Bukae(부캐)')
expect(rootMetadata.twitter?.title).toBe('Bukae(부캐)')
expect(referenceMetadata.title).toBe('레퍼런스 분석')
expect(SITE_NAME).toBe('Bukae')
```

The test must not assert route modules contain suffix literals; suffix ownership belongs to the root template.

#### Step 2: Run the focused test and verify failure

```sh
pnpm vitest run app/layout.metadata.test.ts
```

Expected before implementation: FAIL because the default is the old long title, the template ends in `| Bukae`, and the reference raw title is `레퍼런스 인텔리전스`.

#### Step 3: Apply the minimum implementation

1. Add `PAGE_TITLE_SUFFIX = 'Bukae(부캐)'` and set `DEFAULT_TITLE = 'Bukae(부캐)'` in `lib/seo.ts`.
2. Import `PAGE_TITLE_SUFFIX` in `app/layout.tsx` and replace only the root `title.template` expression.
3. Change only `metadata.title` in `app/(shell)/reference/page.tsx` to `레퍼런스 분석`.

Do not alter page-level metadata in other route files. Root Open Graph/Twitter title updates through `DEFAULT_TITLE`; `SITE_NAME` remains unchanged.

#### Step 4: Run the focused test and verify success

```sh
pnpm vitest run app/layout.metadata.test.ts
```

Expected: all exact root/default/template/reference assertions pass.

### Task 2 — Verify all normal route inheritance without route hardcodes

**Files:** `app/layout.metadata.test.ts` and browser smoke coverage; no additional production route files.

#### Step 1: Record the effective route-title matrix

The browser must produce these exact values through the one root template:

```text
로그인 | Bukae(부캐)
요금제 | Bukae(부캐)
Bukae(부캐) - AI 숏폼 영상 기획 서비스 | Bukae(부캐)
인증 처리 | Bukae(부캐)
인증 완료 | Bukae(부캐)
레퍼런스 분석 | Bukae(부캐)
내 프로젝트 | Bukae(부캐)
AI 분석 | Bukae(부캐)
AI 기획 | Bukae(부캐)
기획 프리세팅 | Bukae(부캐)
촬영가이드 | Bukae(부캐)
촬영가이드 문서 | Bukae(부캐)
```

For route modules that are difficult to import in a pure unit test, verify final `document.title` in the browser smoke step rather than adding production indirection.

#### Step 2: Run focused metadata tests

```sh
pnpm vitest run app/layout.metadata.test.ts
```

Expected: the root template remains the sole suffix mechanism. Confirm `/home` still redirects to `/`, and no `document.title` or `generateMetadata` implementation was introduced.

### Task 3 — Preserve generated standalone print/PDF title

**Files:** Test `features/shootingGuide/lib/shootingGuidePrintDocument.test.ts`; must not modify `features/shootingGuide/lib/shootingGuidePrintDocument.ts`.

#### Step 1: Add the regression assertion

In the existing `buildShootingGuidePrintHtml` test, assert:

```ts
expect(html).toContain('<title>촬영가이드 & 스크립트</title>')
expect(html).not.toContain('<title>촬영가이드 & 스크립트 | Bukae(부캐)</title>')
```

#### Step 2: Run the focused print test

```sh
pnpm vitest run features/shootingGuide/lib/shootingGuidePrintDocument.test.ts
```

Expected: existing print behavior and the unchanged direct title assertion pass. If it fails, stop; do not fix it by changing the standalone print title.

### Task 4 — Browser smoke and final verification

Start the Analyze app with its normal development command and inspect `document.title` after redirects settle for `/`, `/login`, `/mobile-preview`, `/reference`, `/projects`, `/analysis`, `/ai-planning`, `/planning-setup`, `/shooting-guide`, and `/shooting-guide/document`.

Expected: `/` is exactly `Bukae(부캐)`; every other normal route ends exactly once with ` | Bukae(부캐)`; `/reference` begins with `레퍼런스 분석`; both shooting-guide routes receive the suffix. Do not include generated standalone print/PDF HTML in this browser assertion.

Run the focused test set:

```sh
pnpm vitest run app/layout.metadata.test.ts features/shootingGuide/lib/shootingGuidePrintDocument.test.ts
```

Run final repository gates:

```sh
pnpm lint
pnpm typecheck
pnpm exec next build --webpack
git diff --check
```

Review and commit only the planned files:

```sh
git status --short
git diff --stat
git add lib/seo.ts app/layout.tsx 'app/(shell)/reference/page.tsx' app/layout.metadata.test.ts features/shootingGuide/lib/shootingGuidePrintDocument.test.ts
git commit -m '[analyze] feat: 페이지 title 브랜드 suffix 적용'
```

Do not push or deploy this commit.

## Acceptance criteria

- Root `metadata.title.default` and root Open Graph/Twitter title are exactly `Bukae(부캐)`.
- Root `metadata.title.template` is exactly `%s | Bukae(부캐)`.
- `/reference` raw title is exactly `레퍼런스 분석`, yielding `레퍼런스 분석 | Bukae(부캐)` in the browser.
- All normal Next.js routes, including `/shooting-guide` and `/shooting-guide/document`, receive the central suffix exactly once.
- No route-level suffix hardcoding, `generateMetadata`, or client `document.title` code exists.
- Generated standalone print/PDF direct title remains exactly `<title>촬영가이드 & 스크립트</title>`.
- `SITE_NAME` remains `Bukae`.
- Focused tests, lint, typecheck, Webpack build, and diff check pass.

## Risks and blockers

- Importing `app/layout.tsx` in Vitest may require minimal test-only mocks for Next/browser side-effect modules; do not weaken metadata assertions or add production indirection solely for the test.
- Next.js metadata inheritance must be checked in a browser because raw route metadata does not itself contain the final suffix.
- No product blocker is known. Implementation remains blocked until a separate execute approval is received.

## Self-review

- Spec coverage: PASS — root/default, exact template, `/reference`, every normal route including both shooting-guide routes, and standalone print/PDF title invariance are explicit.
- TDD coverage: PASS — metadata contract and print invariant are tested before implementation; focused and final commands are exact.
- Scope scan: PASS — only `lib/seo.ts`, `app/layout.tsx`, `/reference` metadata, one metadata test, and one print regression test may change.
- Contradiction scan: PASS — `SITE_NAME` stays `Bukae`; `Bukae(부캐)` is suffix/default only; generated print/PDF direct title is unchanged.
- Placeholder scan: PASS — no TODO, TBD, pseudo-code placeholder, or unresolved implementation branch remains.
- Command scan: PASS — focused Vitest, lint, typecheck, Webpack, diff check, browser smoke, and final commit commands are present.
- Approval gate: PASS — this file is a plan only; no product implementation, push, deploy, or traffic action is authorized by this document.
