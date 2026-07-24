# Projects Sticky Footer Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the `/projects` footer at the bottom when content is short while leaving it after the content in normal scroll flow when content is long.

**Architecture:** Make only the `/projects` page root a full-height column flex container. Let the content section consume remaining height and keep `HomeFooter` as the final normal-flow flex item; do not change `AppShell`, `HomeFooter`, or use fixed/sticky positioning.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 4, Vitest, Testing Library, Playwright

## Global Constraints

- Modify only `/Users/phw/bukae_client/apps/bukae_analyze` code and tests.
- Do not change `HomeFooter`, `AppShell`, `/home`, login, or mobile preview.
- Do not add dependencies, shared abstractions, viewport JavaScript, `position: fixed`, or `position: sticky`.
- Cover loading, short-content, and overflow behavior through the same `/projects` layout.
- Mock E2E must use Analyze `3302` and mock API `4410`; never bind, reuse, or kill port `3002`.
- Preserve the user's unrelated `.gitignore` and billing-plan changes.

---

### Task 1: Give `/projects` a normal-flow sticky-footer layout

**Files:**
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/projects/page.tsx:13-37`
- Test: `/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/projects/page.test.ts:1-28`
- Test: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/specs/credit-account.spec.ts:121-139`

**Interfaces:**
- Consumes: `AppShell`'s scrollable full-height `<main>` and existing `HomeFooter`.
- Produces: a `/projects` root with `flex min-h-full flex-col`, a `flex-1` content region, and an unchanged normal-flow footer.

- [ ] **Step 1: Add a failing component layout contract test**

Extend `page.test.ts` with an assertion that finds the semantic footer and checks its page container and preceding content region:

```tsx
it('keeps the footer after a flexible full-height content region', () => {
  render(createElement(ProjectsPage))

  const footer = screen.getByRole('contentinfo')
  const page = footer.parentElement
  const content = page?.firstElementChild

  expect(page?.className).toContain('flex')
  expect(page?.className).toContain('min-h-full')
  expect(page?.className).toContain('flex-col')
  expect(page?.className).not.toContain('fixed')
  expect(page?.className).not.toContain('sticky')
  expect(content?.className).toContain('flex-1')
})
```

- [ ] **Step 2: Run the component test and confirm failure**

Run:

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm test -- 'app/(shell)/projects/page.test.ts'
```

Expected: the new test fails because the page root still uses `space-y-4` and the content region lacks `flex-1`.

- [ ] **Step 3: Apply the minimum page-only layout change**

Change only the two `/projects` wrapper class strings:

```tsx
export default function ProjectsPage() {
  return (
    <div className="flex min-h-full flex-col">
      <div className="mx-auto w-full max-w-[1296px] flex-1 space-y-8 px-8 pb-8 pt-10">
        <PageTitle
          title="내 프로젝트"
          description="완료된 프로젝트 결과를 다시 확인하세요."
        />
        <Suspense fallback={(
          <div className="relative min-h-[440px]">
            <AnalysisLoadingOverlay
              visible
              contentClassName="translate-y-[6vh]"
              label="완료된 프로젝트를 불러오는 중입니다"
              stageLabel="잠시만 기다려 주세요."
            />
          </div>
        )}>
          <ProjectHistoryList />
        </Suspense>
      </div>
      <HomeFooter />
    </div>
  )
}
```

The content region grows on short states. Its intrinsic content height still expands the page on long states, so the existing scrollable `<main>` owns scrolling and the footer never follows the viewport.

- [ ] **Step 4: Run the component test and confirm pass**

Run:

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm test -- 'app/(shell)/projects/page.test.ts'
```

Expected: all `ProjectsPage` tests pass.

- [ ] **Step 5: Add focused browser regression coverage**

Add two Playwright tests to `credit-account.spec.ts`.

First, delay project history long enough to observe the loading layout and assert the footer is at the viewport bottom without fixed/sticky positioning:

```ts
test('projects footer stays at the viewport bottom while history is loading without becoming fixed', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 })
  await page.route('**/api/v1/projects/history**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    await route.continue()
  })

  await page.goto('/projects')
  await expect(page.getByText('완료된 프로젝트를 불러오는 중입니다')).toBeVisible()

  const footer = page.getByRole('contentinfo')
  const footerBox = await footer.boundingBox()
  if (!footerBox) throw new Error('프로젝트 푸터의 bounding box를 확인할 수 없습니다.')

  expect(Math.abs(footerBox.y + footerBox.height - 900)).toBeLessThanOrEqual(2)
  expect(await footer.evaluate((element) => getComputedStyle(element).position)).toBe('relative')
})
```

Second, use a short desktop viewport to force overflow. Assert the scroll container is taller than its visible height, the footer begins below the viewport, and it appears only after scrolling the existing `<main>`:

```ts
test('projects footer follows long content instead of following the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 360 })
  await page.goto('/projects')
  await expect(page.getByText('완료 E2E 프로젝트')).toBeVisible()

  const main = page.locator('main')
  const footer = page.getByRole('contentinfo')
  expect(await main.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)

  const before = await footer.boundingBox()
  if (!before) throw new Error('스크롤 전 프로젝트 푸터 위치를 확인할 수 없습니다.')
  expect(before.y).toBeGreaterThanOrEqual(360)

  await main.evaluate((element) => element.scrollTo(0, element.scrollHeight))
  await expect(footer).toBeInViewport()

  const after = await footer.boundingBox()
  if (!after) throw new Error('스크롤 후 프로젝트 푸터 위치를 확인할 수 없습니다.')
  expect(after.y).toBeLessThan(before.y)
  expect(await footer.evaluate((element) => getComputedStyle(element).position)).toBe('relative')
})
```

- [ ] **Step 6: Run focused mock E2E on isolated ports**

Run:

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
E2E_ANALYZE_PORT=3302 MOCK_API_PORT=4410 pnpm exec playwright test \
  e2e/specs/credit-account.spec.ts \
  --project=chromium \
  --workers=1 \
  --grep='projects footer'
```

Expected: both footer tests pass. Confirm no process was bound to or terminated on port `3002`.

- [ ] **Step 7: Run frontend quality gates**

Run:

```bash
cd /Users/phw/bukae_client/apps/bukae_analyze
pnpm exec eslint \
  'app/(shell)/projects/page.tsx' \
  'app/(shell)/projects/page.test.ts' \
  'e2e/specs/credit-account.spec.ts'
pnpm typecheck
pnpm exec next build --webpack
git -C /Users/phw/bukae_client diff --check
```

Expected: ESLint, TypeScript, Webpack production build, and diff check pass.

- [ ] **Step 8: Review scope and commit**

Run:

```bash
git -C /Users/phw/bukae_client diff -- \
  'apps/bukae_analyze/app/(shell)/projects/page.tsx' \
  'apps/bukae_analyze/app/(shell)/projects/page.test.ts' \
  'apps/bukae_analyze/e2e/specs/credit-account.spec.ts'
git -C /Users/phw/bukae_client status --short --branch
```

Expected: only the planned page and tests changed; unrelated `.gitignore` and billing-plan edits remain untouched.

Commit only the planned files:

```bash
git -C /Users/phw/bukae_client add \
  'apps/bukae_analyze/app/(shell)/projects/page.tsx' \
  'apps/bukae_analyze/app/(shell)/projects/page.test.ts' \
  'apps/bukae_analyze/e2e/specs/credit-account.spec.ts'
git -C /Users/phw/bukae_client commit -m '[analyze] fix: 프로젝트 푸터를 일반 흐름 하단에 배치'
```
