# 사업자 정보 푸터 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 기존 `HomeFooter`를 Bukae dark glass 카드로 확장하고, 홈·로그인·내 프로젝트의 본문을 최소 한 viewport 높이로 유지해 푸터가 정상 document flow에서 스크롤 뒤에 보이도록 한다.

**Architecture:** 사업자 정보와 기존 법적 링크는 공용 `HomeFooter()` 내부에서만 조합한다. 홈·로그인·내 프로젝트는 Footer 앞의 본문 wrapper에 `min-h-dvh`와 기존 `flex-1`을 최소 추가하고, 모바일 미리보기는 기존 긴 흐름과 Footer 소비를 그대로 유지한다. route, data-fetch, API, AppShell, root layout은 변경하지 않는다.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS v4 utility classes, existing `backdrop-glass-soft` token, Vitest 4, Testing Library, ESLint 9, Webpack production build.

## Global Constraints

- Scope is limited to `apps/bukae_analyze` production/test files; this plan file is the only repository documentation change.
- Public business information is exactly: `주식회사 콘텐트럭`, `박종인`, `614-87-03791`, `경기도 안산시 상록구 한양대학로 55, 제5공학관 지하1층 소프트웨어창업실 2호(사동)`.
- Do not display a representative phone number; do not add a substitute value such as “전화번호 미제공”.
- Preserve the existing copyright string, terms URL/text, privacy URL/text, `target="_blank"`, and `rel="noopener noreferrer"`.
- `HomeFooter` and its card remain in normal document flow. Do not use `position: fixed`, `position: sticky`, or `position: absolute` for the footer/card.
- Home, login, and projects content regions must each occupy at least one viewport before their footer; the footer must require scrolling when content is otherwise short. Long project lists place the footer after the list.
- `mobile-preview` already has a long flow; keep its page and layout unchanged and retain the existing Footer at the end.
- Do not modify `app/layout.tsx`; preserve the user-owned React Grab change and never stage or revert it.
- Do not change routes, server data fetching, API contracts, authentication, AppShell, Header, overlays, or backend code.
- Do not add dependencies or create a second business-information/footer abstraction.
- Mock E2E, if later requested, may use only Analyze `3302` and mock API `4410`; never bind, reuse, or kill `3002`.
- Production verification uses `pnpm --filter bukae_analyze exec next build --webpack`; no deploy or push is part of implementation.
- Stable behavior is TDD: write the failing focused test, run the expected failure, implement the smallest change, then run the focused pass before each commit.

## Existing File Map and Contracts

- `apps/bukae_analyze/app/_components/HomeFooter.tsx:1-33` currently exports `HomeFooter(): JSX.Element`, owns the two external legal URL constants, copyright, and links.
- `apps/bukae_analyze/app/(shell)/page.tsx:8-22` renders an outer `flex flex-1 flex-col`, a flexible content child, then `HomeFooter`.
- `apps/bukae_analyze/app/login/page.tsx:22-61` renders `LoginPageTransition`, a `flex flex-1` content child, then `HomeFooter`; `LoginPageTransition` already supplies `min-h-dvh` (`app/login/LoginPageTransition.tsx:23-36`).
- `apps/bukae_analyze/app/(shell)/projects/page.tsx:14-36` renders an outer `flex min-h-full flex-col`, a `flex-1` content child, then `HomeFooter`.
- `apps/bukae_analyze/app/(shell)/projects/page.test.ts:1-37` is the existing jsdom page-contract test and uses `createElement`, not JSX syntax.
- `apps/bukae_analyze/vitest.config.ts:5-8` includes `**/*.test.ts`; new tests must therefore use `.test.ts` even when rendering React elements.
- `apps/bukae_analyze/app/globals.css:297-305` provides `backdrop-glass-soft`; existing `font-14-rg`, `font-14-md`, opacity text colors, and border utilities are the style vocabulary to reuse.

---

### Task 1: Build the business-information HomeFooter contract

**Files:**
- Modify: `apps/bukae_analyze/app/_components/HomeFooter.tsx:1-33`
- Create: `apps/bukae_analyze/app/_components/HomeFooter.test.ts`

**Interfaces:**
- Consumes: existing `HomeFooter(): JSX.Element` call sites; existing legal URL constants and copy.
- Produces: unchanged public export `HomeFooter(): JSX.Element`; local readonly `BUSINESS_INFO` data with exact label/value pairs.

- [ ] **Step 1: Write the failing component contract test**

Create the jsdom test with the repository’s `createElement` style:

```ts
// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { HomeFooter } from './HomeFooter'

afterEach(() => cleanup())

describe('HomeFooter', () => {
  it('renders the exact business identity and keeps legal links', () => {
    render(createElement(HomeFooter))

    expect(screen.getByText('주식회사 콘텐트럭')).toBeTruthy()
    expect(screen.getByText('박종인')).toBeTruthy()
    expect(screen.getByText('614-87-03791')).toBeTruthy()
    expect(screen.getByText('경기도 안산시 상록구 한양대학로 55, 제5공학관 지하1층 소프트웨어창업실 2호(사동)')).toBeTruthy()
    expect(screen.getByText('© 2026 contentruck(콘텐트럭). All rights reserved.')).toBeTruthy()

    const terms = screen.getByRole('link', { name: '이용약관' })
    const privacy = screen.getByRole('link', { name: '개인정보처리방침' })
    expect(terms.getAttribute('href')).toBe('https://jasper-chiller-0f4.notion.site/contentruck-368e1d5d75678028bd59fb0f236574a1?source=copy_link')
    expect(privacy.getAttribute('href')).toBe('https://jasper-chiller-0f4.notion.site/contentruck-368e1d5d7567805ca152d081a9561699?source=copy_link')
    expect(terms.getAttribute('target')).toBe('_blank')
    expect(terms.getAttribute('rel')).toBe('noopener noreferrer')
    expect(privacy.getAttribute('target')).toBe('_blank')
    expect(privacy.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('does not expose a phone, PG CTA, or positioned footer contract', () => {
    render(createElement(HomeFooter))

    expect(screen.queryByText(/대표전화|전화번호/)).toBeNull()
    expect(screen.queryByRole('link', { name: /결제|PG/ })).toBeNull()
    const footer = screen.getByRole('contentinfo')
    const card = footer.firstElementChild as HTMLElement
    expect(footer.className).not.toMatch(/fixed|sticky|absolute/)
    expect(card.className).not.toMatch(/fixed|sticky|absolute/)
  })
})
```

- [ ] **Step 2: Run the focused test to verify the new contract fails**

Run from `/Users/phw/bukae_client`:

```bash
pnpm --filter bukae_analyze exec vitest run app/_components/HomeFooter.test.ts
```

Expected: FAIL because the current Footer has no business identity fields and no card child.

- [ ] **Step 3: Implement the smallest HomeFooter change**

Keep both current legal URL constants unchanged and add a local readonly data list. The component shape should be equivalent to:

```tsx
const BUSINESS_INFO = [
  { label: '상호', value: '주식회사 콘텐트럭' },
  { label: '대표자', value: '박종인' },
  { label: '사업자등록번호', value: '614-87-03791' },
  { label: '주소', value: '경기도 안산시 상록구 한양대학로 55, 제5공학관 지하1층 소프트웨어창업실 2호(사동)' },
] as const

export function HomeFooter() {
  return (
    <footer className="relative z-10 w-full shrink-0 px-5 pb-8 pt-6 sm:px-8">
      <div className="mx-auto w-full max-w-[1296px] rounded-2xl border border-white/10 bg-white/5 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.24)] backdrop-glass-soft sm:p-8">
        <div className="flex flex-col gap-6">
          <div>
            <p className="font-14-md text-white/80">© 2026 contentruck(콘텐트럭). All rights reserved.</p>
            <p className="mt-2 font-12-rg text-white/45">사업자 정보</p>
          </div>
          <dl className="grid gap-x-8 gap-y-3 text-left sm:grid-cols-2">
            {BUSINESS_INFO.map(({ label, value }) => (
              <div key={label} className={label === '주소' ? 'sm:col-span-2' : undefined}>
                <dt className="font-12-md text-white/45">{label}</dt>
                <dd className="mt-1 break-keep font-14-rg text-white/75">{value}</dd>
              </div>
            ))}
          </dl>
          <nav aria-label="법적 문서" className="flex flex-wrap gap-x-5 gap-y-2">
            <a
              href="https://jasper-chiller-0f4.notion.site/contentruck-368e1d5d75678028bd59fb0f236574a1?source=copy_link"
              target="_blank"
              rel="noopener noreferrer"
              className="font-14-rg text-white/70 transition-colors hover:text-white"
            >
              이용약관
            </a>
            <a
              href="https://jasper-chiller-0f4.notion.site/contentruck-368e1d5d7567805ca152d081a9561699?source=copy_link"
              target="_blank"
              rel="noopener noreferrer"
              className="font-14-rg text-white/70 transition-colors hover:text-white"
            >
              개인정보처리방침
            </a>
          </nav>
        </div>
      </div>
    </footer>
  )
}
```

Preserve the two anchors shown in the snippet with their exact href, target, rel, labels, and existing visual classes; do not add phone, PG, purchase, or refund content. Keep the footer/card in normal flow and use `backdrop-glass-soft` instead of introducing CSS or a new dependency.

- [ ] **Step 4: Run the focused pass and touched lint**

```bash
pnpm --filter bukae_analyze exec vitest run app/_components/HomeFooter.test.ts
pnpm --filter bukae_analyze exec eslint app/_components/HomeFooter.tsx app/_components/HomeFooter.test.ts
```

Expected: the focused test passes and ESLint reports no errors.

- [ ] **Step 5: Commit the independently reviewable Footer slice**

```bash
git add apps/bukae_analyze/app/_components/HomeFooter.tsx apps/bukae_analyze/app/_components/HomeFooter.test.ts
git commit -m "[analyze] feat: 사업자 정보 푸터 카드를 추가한다"
```

The commit must not include `apps/bukae_analyze/app/layout.tsx`.

---

### Task 2: Keep the home content above the below-the-fold Footer

**Files:**
- Modify: `apps/bukae_analyze/app/(shell)/page.tsx:14-21`
- Create: `apps/bukae_analyze/app/(shell)/page.test.ts`

**Interfaces:**
- Consumes: unchanged `AnalyzeHomePage(): JSX.Element`, existing home child components, and `HomeFooter(): JSX.Element`.
- Produces: the same route and children with the inner content wrapper class containing `min-h-dvh flex-1`.

- [ ] **Step 1: Write the failing page-flow test**

Mock the four interactive/home-only children and structured data so the test observes only DOM order and classes:

```ts
// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/app/_components/AnalyzeHomeHeroCopy', () => ({ AnalyzeHomeHeroCopy: () => createElement('p', null, 'hero') }))
vi.mock('@/app/_components/AnalyzeHomeBenchmarkSubmission', () => ({ AnalyzeHomeBenchmarkSubmission: () => createElement('p', null, 'submission') }))
vi.mock('@/app/_components/AnalyzeHomeStorageReset', () => ({ AnalyzeHomeStorageReset: () => null }))
vi.mock('@/app/_components/AnalyzeHomeNoticePopup', () => ({ AnalyzeHomeNoticePopup: () => null }))
vi.mock('@/app/_components/SeoStructuredData', () => ({ SeoStructuredData: () => null }))

import AnalyzeHomePage from './page'

afterEach(() => cleanup())

it('keeps the home content region at least one viewport before the footer', () => {
  render(createElement(AnalyzeHomePage))

  const footer = screen.getByRole('contentinfo')
  const content = footer.previousElementSibling as HTMLElement
  expect(content.className).toContain('min-h-dvh')
  expect(content.className).toContain('flex-1')
  expect(content.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})
```

- [ ] **Step 2: Run the test and verify the expected failure**

```bash
pnpm --filter bukae_analyze exec vitest run 'app/(shell)/page.test.ts'
```

Expected: FAIL because the current inner home wrapper has `flex-1` but no `min-h-dvh`.

- [ ] **Step 3: Add only the content-region class**

Change the current inner wrapper at `app/(shell)/page.tsx:14-16` from:

```tsx
className="flex flex-1 flex-col items-center"
```

to:

```tsx
className="flex min-h-dvh flex-1 flex-col items-center"
```

Do not move `HomeFooter`, alter `AnalyzeHomePage` children, add route logic, or change inline spacing.

- [ ] **Step 4: Run focused test and lint**

```bash
pnpm --filter bukae_analyze exec vitest run 'app/(shell)/page.test.ts'
pnpm --filter bukae_analyze exec eslint 'app/(shell)/page.tsx' 'app/(shell)/page.test.ts'
```

Expected: PASS with no ESLint errors.

- [ ] **Step 5: Commit the home layout slice**

```bash
git add 'apps/bukae_analyze/app/(shell)/page.tsx' 'apps/bukae_analyze/app/(shell)/page.test.ts'
git commit -m "[analyze] fix: 홈 푸터 전 최소 높이를 보장한다"
```

---

### Task 3: Keep the login content above the below-the-fold Footer

**Files:**
- Modify: `apps/bukae_analyze/app/login/page.tsx:29-31`
- Create: `apps/bukae_analyze/app/login/page.test.ts`

**Interfaces:**
- Consumes: unchanged async `LoginPage(): Promise<JSX.Element>`, `LoginPageTransition`, OAuth login URL creation, and `HomeFooter()`.
- Produces: the same login route/auth redirect behavior with the content child class containing `min-h-dvh flex-1`.

- [ ] **Step 1: Write the failing login page-flow test**

Use jsdom and mock only server/navigation and visual child boundaries; do not call OAuth or alter auth behavior:

```ts
// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/server/authSession', () => ({ getServerCurrentUser: vi.fn().mockResolvedValue(null) }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('next/link', () => ({ default: ({ children, href }: { children: ReactNode; href: string }) => createElement('a', { href }, children) }))
vi.mock('next/image', () => ({ default: ({ alt }: { alt: string }) => createElement('img', { alt }) }))
vi.mock('./LoginPageTransition', () => ({ LoginPageTransition: ({ children }: { children: ReactNode }) => createElement('div', null, children) }))
vi.mock('./LoginWithGoogleButton', () => ({ LoginWithGoogleButton: () => createElement('button', { type: 'button' }, 'Google 로그인') }))

import LoginPage from './page'

afterEach(() => cleanup())

describe('LoginPage footer flow', () => {
  it('keeps login content at least one viewport before the footer', async () => {
    render(await LoginPage())

    const footer = screen.getByRole('contentinfo')
    const content = footer.previousElementSibling as HTMLElement
    expect(content.className).toContain('min-h-dvh')
    expect(content.className).toContain('flex-1')
    expect(content.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
```

- [ ] **Step 2: Run the test and verify the expected failure**

```bash
pnpm --filter bukae_analyze exec vitest run app/login/page.test.ts
```

Expected: FAIL because the login content child currently has only `flex flex-1 items-center justify-center`.

- [ ] **Step 3: Add only the login content-region class**

Change `app/login/page.tsx:31` to:

```tsx
<div className="flex min-h-dvh flex-1 items-center justify-center">
```

Keep `LoginPageTransition`’s existing `min-h-dvh`, server auth check, redirect, OAuth URL, and Footer order unchanged.

- [ ] **Step 4: Run focused test and lint**

```bash
pnpm --filter bukae_analyze exec vitest run app/login/page.test.ts
pnpm --filter bukae_analyze exec eslint app/login/page.tsx app/login/page.test.ts
```

Expected: PASS with no ESLint errors.

- [ ] **Step 5: Commit the login layout slice**

```bash
git add apps/bukae_analyze/app/login/page.tsx apps/bukae_analyze/app/login/page.test.ts
git commit -m "[analyze] fix: 로그인 푸터 전 최소 높이를 보장한다"
```

---

### Task 4: Keep the project list above the below-the-fold Footer

**Files:**
- Modify: `apps/bukae_analyze/app/(shell)/projects/page.tsx:17-35`
- Modify: `apps/bukae_analyze/app/(shell)/projects/page.test.ts:24-37`

**Interfaces:**
- Consumes: unchanged `ProjectsPage(): JSX.Element`, `ProjectHistoryList`, loading Suspense fallback, and `HomeFooter()`.
- Produces: the same completed-project route/data flow with the content wrapper class containing `min-h-dvh flex-1` and Footer after the list.

- [ ] **Step 1: Extend the existing failing page contract**

Keep the existing completed-project assertions and add the exact class assertion:

```ts
it('keeps the footer after a viewport-sized flexible content region', () => {
  render(createElement(ProjectsPage))

  const footer = screen.getByRole('contentinfo')
  const page = footer.parentElement
  const content = page?.firstElementChild as HTMLElement

  expect(page?.className).toContain('flex')
  expect(page?.className).toContain('min-h-full')
  expect(page?.className).toContain('flex-col')
  expect(content.className).toContain('min-h-dvh')
  expect(content.className).toContain('flex-1')
  expect(footer.previousElementSibling).toBe(content)
  expect(page?.className).not.toMatch(/fixed|sticky|absolute/)
})
```

- [ ] **Step 2: Run the focused test and verify the expected failure**

```bash
pnpm --filter bukae_analyze exec vitest run 'app/(shell)/projects/page.test.ts'
```

Expected: FAIL only on the new `min-h-dvh` content assertion before the page class change.

- [ ] **Step 3: Add only the projects content-region class**

Change `app/(shell)/projects/page.tsx:17` from:

```tsx
<div className="mx-auto w-full max-w-[1296px] flex-1 space-y-8 px-8 pb-8 pt-10">
```

to:

```tsx
<div className="mx-auto w-full max-w-[1296px] min-h-dvh flex-1 space-y-8 px-8 pb-8 pt-10">
```

Do not alter `ProjectHistoryList`, pagination, Suspense/loading, route metadata, or the Footer position.

- [ ] **Step 4: Run focused test and lint**

```bash
pnpm --filter bukae_analyze exec vitest run 'app/(shell)/projects/page.test.ts'
pnpm --filter bukae_analyze exec eslint 'app/(shell)/projects/page.tsx' 'app/(shell)/projects/page.test.ts'
```

Expected: PASS with no ESLint errors.

- [ ] **Step 5: Commit the project layout slice**

```bash
git add 'apps/bukae_analyze/app/(shell)/projects/page.tsx' 'apps/bukae_analyze/app/(shell)/projects/page.test.ts'
git commit -m "[analyze] fix: 프로젝트 푸터 전 최소 높이를 보장한다"
```

---

### Task 5: Run the integrated footer gate without changing mobile preview

**Files:**
- No production file additions beyond Tasks 1-4.
- Read-only verification target: `apps/bukae_analyze/app/mobile-preview/MobilePreviewLanding.tsx:817-818`.

**Interfaces:**
- Consumes: `HomeFooter(): JSX.Element` and the three page-level layout contracts from Tasks 2-4.
- Produces: no code; a verified implementation handoff with `mobile-preview` unchanged.

- [ ] **Step 1: Run all affected Vitest tests**

```bash
pnpm --filter bukae_analyze exec vitest run \
  app/_components/HomeFooter.test.ts \
  'app/(shell)/page.test.ts' \
  app/login/page.test.ts \
  'app/(shell)/projects/page.test.ts'
```

Expected: all affected Footer/content-flow tests pass.

- [ ] **Step 2: Run app typecheck and lint on every changed production/test file**

```bash
pnpm --filter bukae_analyze typecheck
pnpm --filter bukae_analyze exec eslint \
  app/_components/HomeFooter.tsx \
  app/_components/HomeFooter.test.ts \
  'app/(shell)/page.tsx' \
  'app/(shell)/page.test.ts' \
  app/login/page.tsx \
  app/login/page.test.ts \
  'app/(shell)/projects/page.tsx' \
  'app/(shell)/projects/page.test.ts'
```

Expected: typecheck and ESLint pass; no React/compiler warnings newly introduced by this plan.

- [ ] **Step 3: Verify no accidental route/layout/API changes**

```bash
git diff --check
git status --short
git diff --name-only HEAD~4..HEAD
```

Expected: the changed-file list contains only the planned Footer, three page wrappers, and their tests. `apps/bukae_analyze/app/layout.tsx` remains an unstaged user-owned change and is absent from the planned commits.

- [ ] **Step 4: Verify the production Webpack build**

```bash
pnpm --filter bukae_analyze exec next build --webpack
```

Expected: Next production build completes successfully using the Webpack path. Do not use Turbopack for this gate.

- [ ] **Step 5: Perform the manual flow check and finish**

Use an existing local app session without binding `3002` in this task if a server is already running. Check at desktop width that:

1. Home, login, and projects show their primary content first; the business card appears only after scrolling.
2. A long project list places the card after the final row and pagination.
3. Mobile preview keeps its existing long content and shows the card only at the end.
4. The card never covers or is covered by loading, settings, or navigation overlays while scrolling.
5. Legal links open the same existing URLs in a new tab; no phone or PG CTA appears.

No E2E server is required for this static flow. If a later browser smoke is authorized, use only Analyze `3302` and mock API `4410`, record owned PIDs, and leave `3002` untouched.

## Plan Self-review

- Spec coverage: exact business fields, phone exclusion, legal/copyright preservation, dark glass card, normal flow, three minimum-viewport consumers, long-project ordering, unchanged mobile preview, route/data/API non-goals, user dirty layout preservation, test/build gates, and port restrictions are each assigned to Tasks 1-5.
- Completeness scan: no unresolved markers, vague future work, or unnamed interfaces remain; every code step includes concrete paths, classes, snippets, commands, and expected results.
- Type consistency: `HomeFooter(): JSX.Element` and each page’s `(): JSX.Element`/`Promise<JSX.Element>` signatures remain unchanged; tests use `.test.ts` to match the current Vitest include pattern.
- Scope check: no task edits `app/layout.tsx`, `AppShell`, `HomeFooter` consumers outside the three layout-only pages, `mobile-preview`, route/data/API code, backend, or deployment configuration.
