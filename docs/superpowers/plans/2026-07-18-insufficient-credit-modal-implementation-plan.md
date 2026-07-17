# 공용 크레딧 부족 오류 처리 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** AI 분석과 촬영가이드에서 발생한 `insufficient_credit` 오류를 한 공용 게이트에서 판별하고 동일한 구매 안내 모달로 표시한다.

**Architecture:** `components/errors/InsufficientCreditErrorGate.tsx`가 오류 종류 판별, 모달 UI, 문구, `/pricing` CTA, 홈 닫기 정책을 모두 소유한다. 분석과 촬영가이드 화면은 정규화된 `ResolvedAppError`와 기존 오류 화면을 `children`으로 전달할 뿐 `insufficient_credit` 조건을 직접 가지지 않는다.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS, Vitest, Testing Library, Playwright

## Global Constraints

- 대상 저장소는 `/Users/phw/bukae_client`, 앱 범위는 `apps/bukae_analyze`다.
- `402`, `U003`, `INSUFFICIENT_CREDIT` → `ResolvedAppError.kind === 'insufficient_credit'` 정규화는 기존 `lib/errors/appError.ts`를 그대로 사용한다.
- 공용 게이트 이름은 `InsufficientCreditErrorGate`, 인터페이스는 `{ error: ResolvedAppError; children: ReactNode }`로 고정한다.
- 크레딧 부족 판별, 문구, 디자인, 이동 정책은 `components/errors/InsufficientCreditErrorGate.tsx` 한 파일에서만 정의한다.
- 문구는 `크레딧이 부족해요`, `작업을 계속하려면 크레딧이 필요합니다. 크레딧을 구매한 뒤 다시 시작해 주세요.`, `크레딧 구매하기`, `처음으로`를 사용한다.
- `크레딧 구매하기`는 `/pricing`, `처음으로`와 닫기 버튼, backdrop, `Escape`는 홈 `/`로 이동한다.
- 크레딧 부족 모달에는 `다시 시도`를 표시하지 않는다.
- 분석과 촬영가이드의 일반 오류 UI와 action은 변경하지 않는다.
- Backend API, 크레딧 계산, 결제 로직, `PageErrorState`, `appError.ts`는 변경하지 않는다.
- 범용 오류 레지스트리, 새 Dialog 프레임워크, 새 의존성을 만들지 않는다.
- mock E2E는 Analyze `3302`, mock API `4410`만 사용하고 `3002`를 bind, reuse, kill하지 않는다.
- 프로덕션 빌드는 `pnpm --filter bukae_analyze exec next build --webpack`으로 검증한다.
- 기존 사용자 변경 `.gitignore`, `docs/superpowers/plans/2026-07-15-billing-subscription-lifecycle-plan.md`를 수정하거나 커밋하지 않는다.

---

## 파일 구조

- Create: `apps/bukae_analyze/components/errors/InsufficientCreditErrorGate.tsx`
  - 오류 판별, 모달, CTA, 닫기·포커스 정책의 단일 정본이다.
- Create: `apps/bukae_analyze/components/errors/InsufficientCreditErrorGate.test.ts`
  - 크레딧 오류 변환과 일반 오류 fallback을 검증한다.
- Modify: `apps/bukae_analyze/features/analysisPage/ui/AnalysisHandoffStart.tsx`
  - 기존 오류 화면을 공용 게이트로 감싼다.
- Create: `apps/bukae_analyze/features/analysisPage/ui/AnalysisHandoffStart.test.ts`
  - 분석 사전 확인의 크레딧 부족·일반 오류 회귀를 검증한다.
- Modify: `apps/bukae_analyze/features/shootingGuide/ui/ShootingGuidePageClient.tsx`
  - 생성 시작·조회 오류의 기존 화면을 같은 공용 게이트로 감싼다.
- Modify: `apps/bukae_analyze/e2e/specs/input.spec.ts`
  - AI 분석 부족 흐름을 검증한다.
- Modify: `apps/bukae_analyze/e2e/specs/shooting-guide.spec.ts`
  - 촬영가이드 생성 부족 흐름을 검증한다.

### Task 1: 공용 크레딧 부족 오류 게이트

**Files:**
- Create: `apps/bukae_analyze/components/errors/InsufficientCreditErrorGate.tsx`
- Create: `apps/bukae_analyze/components/errors/InsufficientCreditErrorGate.test.ts`

**Interfaces:**
- Consumes: `ResolvedAppError`, `ReactNode`, `useDialogFocus`, Next.js `useRouter`와 `Link`
- Produces: `InsufficientCreditErrorGate({ error, children }: InsufficientCreditErrorGateProps)`

- [ ] **Step 1: 판별·fallback·모달 계약 테스트를 먼저 작성한다**

```ts
// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAppError } from '@/lib/errors/appError'
import { InsufficientCreditErrorGate } from './InsufficientCreditErrorGate'

const router = vi.hoisted(() => ({ replace: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => router,
}))

afterEach(() => {
  cleanup()
  router.replace.mockReset()
})

describe('InsufficientCreditErrorGate', () => {
  it('renders children unchanged for non-credit errors', () => {
    render(createElement(
      InsufficientCreditErrorGate,
      { error: createAppError('network_error') },
      createElement('p', null, '기존 네트워크 오류 화면')
    ))

    expect(screen.getByText('기존 네트워크 오류 화면')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('owns the shared purchase presentation for insufficient credit', () => {
    render(createElement(
      InsufficientCreditErrorGate,
      { error: createAppError('insufficient_credit') },
      createElement('button', null, '다시 시도')
    ))

    expect(screen.getByRole('dialog', { name: '크레딧이 부족해요' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '크레딧 구매하기' }).getAttribute('href')).toBe('/pricing')
    expect(screen.getByRole('button', { name: '처음으로' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull()
  })

  it('routes every close input to home', () => {
    render(createElement(
      InsufficientCreditErrorGate,
      { error: createAppError('insufficient_credit') },
      createElement('p', null, 'fallback')
    ))

    fireEvent.click(screen.getByRole('button', { name: '처음으로' }))
    fireEvent.click(screen.getByRole('button', { name: '크레딧 부족 안내 닫기' }))
    fireEvent.mouseDown(screen.getByTestId('insufficient-credit-backdrop'))
    fireEvent.keyDown(document, { key: 'Escape' })

    expect(router.replace).toHaveBeenCalledTimes(4)
    expect(router.replace).toHaveBeenNthCalledWith(1, '/')
    expect(router.replace).toHaveBeenNthCalledWith(2, '/')
    expect(router.replace).toHaveBeenNthCalledWith(3, '/')
    expect(router.replace).toHaveBeenNthCalledWith(4, '/')
  })
})
```

- [ ] **Step 2: 테스트가 구현 부재로 실패하는지 확인한다**

Run:

```bash
pnpm --filter bukae_analyze exec vitest run components/errors/InsufficientCreditErrorGate.test.ts
```

Expected: FAIL with module resolution error for `./InsufficientCreditErrorGate`.

- [ ] **Step 3: 판별과 UI를 함께 소유하는 공용 게이트를 구현한다**

```tsx
'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useRef, type ReactNode } from 'react'
import { Coins, X } from 'lucide-react'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import type { ResolvedAppError } from '@/lib/errors/appError'

interface InsufficientCreditErrorGateProps {
  error: ResolvedAppError
  children: ReactNode
}

export function InsufficientCreditErrorGate({
  error,
  children,
}: InsufficientCreditErrorGateProps) {
  const router = useRouter()
  const open = error.kind === 'insufficient_credit'
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const closeToHome = useCallback(() => {
    router.replace('/')
  }, [router])
  const dialogRef = useDialogFocus({
    open,
    onClose: closeToHome,
    returnFocusRef,
  })

  if (!open) return children

  return (
    <div
      data-testid="insufficient-credit-backdrop"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 px-6 py-6 backdrop-blur-[4px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeToHome()
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="insufficient-credit-dialog-title"
        className="relative w-full max-w-[480px] rounded-2xl border border-white/10 bg-brand p-6 text-white shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
      >
        <button
          type="button"
          aria-label="크레딧 부족 안내 닫기"
          onClick={closeToHome}
          className="absolute right-5 top-5 rounded-full p-1.5 text-white/55 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
        >
          <X className="size-5" aria-hidden />
        </button>

        <div className="flex size-12 items-center justify-center rounded-full border border-highlight/25 bg-highlight/10 text-highlight">
          <Coins className="size-6" aria-hidden />
        </div>
        <h2 id="insufficient-credit-dialog-title" className="mt-5 font-24-md text-white">
          크레딧이 부족해요
        </h2>
        <p className="mt-3 font-14-rg leading-6 text-white/60">
          작업을 계속하려면 크레딧이 필요합니다. 크레딧을 구매한 뒤 다시 시작해 주세요.
        </p>

        <div className="mt-7 flex justify-end gap-3">
          <button
            type="button"
            onClick={closeToHome}
            className="inline-flex h-11 items-center justify-center rounded-[8px] border border-white/15 bg-white/5 px-5 font-14-md text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
          >
            처음으로
          </button>
          <Link
            href="/pricing"
            className="inline-flex h-11 items-center justify-center rounded-[8px] bg-highlight px-5 font-14-md text-brand hover:bg-highlight/85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
          >
            크레딧 구매하기
          </Link>
        </div>
      </section>
    </div>
  )
}
```

- [ ] **Step 4: 공용 게이트 테스트와 lint를 통과시킨다**

Run:

```bash
pnpm --filter bukae_analyze exec vitest run components/errors/InsufficientCreditErrorGate.test.ts
pnpm --filter bukae_analyze exec eslint components/errors/InsufficientCreditErrorGate.tsx components/errors/InsufficientCreditErrorGate.test.ts
```

Expected: 3 tests PASS, ESLint exits `0`.

- [ ] **Step 5: Task 1 파일만 커밋한다**

```bash
git add apps/bukae_analyze/components/errors/InsufficientCreditErrorGate.tsx apps/bukae_analyze/components/errors/InsufficientCreditErrorGate.test.ts
git commit -m "[analyze] feat: 크레딧 부족 오류 처리를 공용화"
```

### Task 2: AI 분석 오류 경로 연결

**Files:**
- Modify: `apps/bukae_analyze/features/analysisPage/ui/AnalysisHandoffStart.tsx`
- Create: `apps/bukae_analyze/features/analysisPage/ui/AnalysisHandoffStart.test.ts`
- Modify: `apps/bukae_analyze/e2e/specs/input.spec.ts`

**Interfaces:**
- Consumes: `InsufficientCreditErrorGate({ error, children })`
- Produces: 분석 사전 확인 오류를 공용 게이트로 전달하며 일반 오류의 기존 action을 유지한다.

- [ ] **Step 1: 분석 부족·일반 오류 회귀 테스트를 먼저 작성한다**

```ts
// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AnalysisHandoffStart } from './AnalysisHandoffStart'

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  preflight: vi.fn(),
  createProject: vi.fn(),
  submitBenchmark: vi.fn(),
  invalidateCreditSummary: vi.fn(),
  getHandoff: vi.fn(),
  clearHandoff: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}))
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({}),
}))
vi.mock('@/lib/analytics/vercelEvents', () => ({ trackVercelEvent: vi.fn() }))
vi.mock('@/lib/monitoring/clientOperationalReporter', () => ({
  reportOperationalError: () => ({ userMessage: '요청을 처리하지 못했습니다.' }),
}))
vi.mock('@/lib/monitoring/operationalError', () => ({
  createOperationalTraceId: () => 'trace-test',
}))
vi.mock('@/lib/services/creditQuery', () => ({
  invalidateCreditSummary: mocks.invalidateCreditSummary,
}))
vi.mock('@/lib/services/projects', () => ({
  createProject: mocks.createProject,
  submitBenchmark: mocks.submitBenchmark,
}))
vi.mock('@/lib/storage/analysisHandoffStorage', () => ({
  getAnalysisHandoff: mocks.getHandoff,
  clearAnalysisHandoff: mocks.clearHandoff,
}))
vi.mock('../lib/getAnalysisCreditPreflight', () => ({
  getAnalysisCreditPreflight: mocks.preflight,
}))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getHandoff.mockReturnValue({
    sourceUrl: 'https://www.youtube.com/shorts/test',
    createdAt: 1,
  })
  mocks.invalidateCreditSummary.mockResolvedValue(undefined)
})

afterEach(cleanup)

describe('AnalysisHandoffStart', () => {
it('uses the shared credit error gate without creating a project', async () => {
  mocks.preflight.mockResolvedValue({ canStart: false })
  render(createElement(AnalysisHandoffStart, { handoffId: 'analysis-low-credit' }))

  expect(await screen.findByRole('dialog', { name: '크레딧이 부족해요' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull()
  expect(mocks.createProject).not.toHaveBeenCalled()
})

it('keeps the existing retry action for non-credit failures', async () => {
  mocks.preflight.mockRejectedValue(new TypeError('Failed to fetch'))
  render(createElement(AnalysisHandoffStart, { handoffId: 'analysis-network-error' }))

  expect(await screen.findByRole('button', { name: '다시 시도' })).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
})
})
```

- [ ] **Step 2: 분석 테스트가 기존 전체 오류 화면 때문에 실패하는지 확인한다**

Run:

```bash
pnpm --filter bukae_analyze exec vitest run features/analysisPage/ui/AnalysisHandoffStart.test.ts
```

Expected: low-credit case FAIL because no dialog exists; network retry case PASS.

- [ ] **Step 3: 기존 분석 오류 화면을 공용 게이트로 감싼다**

Add import:

```tsx
import { InsufficientCreditErrorGate } from '@/components/errors/InsufficientCreditErrorGate'
```

Replace only the existing `if (error)` return:

```tsx
  if (error) {
    return (
      <InsufficientCreditErrorGate error={error}>
        <div className="flex min-w-0 flex-1 flex-col pt-10 pb-32">
          <PageErrorState
            title={error.title}
            description={error.message}
            icon={AlertTriangle}
            actions={[
              {
                label: '다시 시도',
                onClick: () => {
                  setError(null)
                  setAttempt((value) => value + 1)
                },
              },
              { label: '처음으로', href: '/', variant: 'secondary' },
            ]}
          />
        </div>
      </InsufficientCreditErrorGate>
    )
  }
```

Do not add `error.kind === 'insufficient_credit'` to this file.

- [ ] **Step 4: 분석 단위 테스트를 통과시킨다**

Run:

```bash
pnpm --filter bukae_analyze exec vitest run components/errors/InsufficientCreditErrorGate.test.ts features/analysisPage/ui/AnalysisHandoffStart.test.ts
```

Expected: shared gate tests and both analysis cases PASS.

- [ ] **Step 5: 실제 AI 분석 부족 E2E를 추가한다**

Append to `apps/bukae_analyze/e2e/specs/input.spec.ts`:

```ts
test('shows the shared credit purchase dialog before analysis starts', async ({ page }) => {
  await page.route('**/api/v1/user/credit/balance', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ balance: 0, planName: 'Beta' }),
    })
  })

  await page.goto('/')
  await page.getByRole('button', { name: '확인했어요' }).click()
  await page.getByLabel('레퍼런스 숏폼 URL').fill('https://www.youtube.com/shorts/e2e-no-credit')
  await page.getByRole('button', { name: '분석 시작' }).click()

  const dialog = page.getByRole('dialog', { name: '크레딧이 부족해요' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: '다시 시도' })).toHaveCount(0)
  await expect(dialog.getByRole('link', { name: '크레딧 구매하기' })).toHaveAttribute('href', '/pricing')
})
```

- [ ] **Step 6: Task 2 파일만 커밋한다**

```bash
git add apps/bukae_analyze/features/analysisPage/ui/AnalysisHandoffStart.tsx apps/bukae_analyze/features/analysisPage/ui/AnalysisHandoffStart.test.ts apps/bukae_analyze/e2e/specs/input.spec.ts
git commit -m "[analyze] fix: 분석 크레딧 오류를 공용 게이트로 연결"
```

### Task 3: 촬영가이드 오류 경로 연결

**Files:**
- Modify: `apps/bukae_analyze/features/shootingGuide/ui/ShootingGuidePageClient.tsx`
- Modify: `apps/bukae_analyze/e2e/specs/shooting-guide.spec.ts`

**Interfaces:**
- Consumes: `InsufficientCreditErrorGate({ error, children })`, `ShootingGuidePageState.pageError`
- Produces: 촬영가이드 생성 시작·조회 오류를 동일한 공용 게이트로 전달한다.

- [ ] **Step 1: 촬영가이드 생성 부족 E2E를 먼저 작성한다**

Append to `apps/bukae_analyze/e2e/specs/shooting-guide.spec.ts`:

```ts
test('uses the shared credit purchase dialog when generation start lacks credit', async ({ page }) => {
  await page.route('**/api/v1/projects/*/generations', async (route) => {
    await route.fulfill({
      status: 402,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 'U003',
        message: '보유 크레딧이 부족합니다.',
      }),
    })
  })

  await page.goto('/shooting-guide?projectId=e2e-generation-low-credit&briefVersionId=e2e-brief-version-1')

  const dialog = page.getByRole('dialog', { name: '크레딧이 부족해요' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: '다시 시도' })).toHaveCount(0)
  await expect(dialog.getByRole('link', { name: '크레딧 구매하기' })).toHaveAttribute('href', '/pricing')

  await dialog.getByRole('button', { name: '처음으로' }).click()
  await expect(page).toHaveURL(/\/$/)
})
```

- [ ] **Step 2: E2E가 기존 촬영가이드 전체 오류 화면 때문에 실패하는지 확인한다**

Record port `3002` listener before the run:

```bash
lsof -nP -iTCP:3002 -sTCP:LISTEN
```

Run:

```bash
pnpm --filter bukae_analyze e2e:shooting-guide
```

Expected: existing shooting-guide cases PASS; new low-credit case FAIL because no dialog exists. E2E uses `3302`/`4410`; `3002` is untouched.

- [ ] **Step 3: 기존 촬영가이드 오류 화면을 같은 공용 게이트로 감싼다**

Add import:

```tsx
import { InsufficientCreditErrorGate } from '@/components/errors/InsufficientCreditErrorGate'
```

Replace only the existing `if (pageError)` return:

```tsx
  if (pageError) {
    return (
      <InsufficientCreditErrorGate error={pageError}>
        <PageErrorState
          title={pageError.title}
          description={pageError.message}
          icon={FileWarning}
          className="min-h-[520px]"
          actions={getShootingGuideErrorActions(pageError, () => router.refresh())}
        />
      </InsufficientCreditErrorGate>
    )
  }
```

Do not add `pageError.kind === 'insufficient_credit'` to this file. Do not modify `getShootingGuideErrorActions`; its fallback is hidden only when the 공용 gate owns the credit error.

- [ ] **Step 4: 촬영가이드 E2E를 통과시키고 `3002` PID가 동일한지 확인한다**

Run:

```bash
pnpm --filter bukae_analyze e2e:shooting-guide
lsof -nP -iTCP:3002 -sTCP:LISTEN
```

Expected: existing and new shooting-guide cases PASS. `3002` listener PID matches Step 2의 실행 전 값.

- [ ] **Step 5: Task 3 파일만 커밋한다**

```bash
git add apps/bukae_analyze/features/shootingGuide/ui/ShootingGuidePageClient.tsx apps/bukae_analyze/e2e/specs/shooting-guide.spec.ts
git commit -m "[analyze] fix: 촬영가이드 크레딧 오류를 공용 게이트로 연결"
```

### Task 4: 통합 회귀 검증

**Files:**
- Verify only; production file changes are not expected.

**Interfaces:**
- Consumes: Tasks 1-3의 공용 게이트와 두 호출부
- Produces: PR 준비 가능한 검증 증거와 깨끗한 생성물 상태

- [ ] **Step 1: focused 단위 테스트를 실행한다**

```bash
pnpm --filter bukae_analyze exec vitest run components/errors/InsufficientCreditErrorGate.test.ts features/analysisPage/ui/AnalysisHandoffStart.test.ts lib/errors/appError.test.ts features/analysisPage/lib/getAnalysisCreditPreflight.test.ts
```

Expected: all focused tests PASS, including existing `402/U003 → insufficient_credit` normalization.

- [ ] **Step 2: AI 분석과 촬영가이드 E2E를 함께 실행한다**

```bash
lsof -nP -iTCP:3002 -sTCP:LISTEN
pnpm --filter bukae_analyze e2e:input
pnpm --filter bukae_analyze e2e:shooting-guide
lsof -nP -iTCP:3002 -sTCP:LISTEN
```

Expected: both suites PASS using `3302`/`4410`; `3002` listener PID remains unchanged.

- [ ] **Step 3: lint, typecheck, Webpack build를 실행한다**

```bash
pnpm --filter bukae_analyze exec eslint components/errors/InsufficientCreditErrorGate.tsx components/errors/InsufficientCreditErrorGate.test.ts features/analysisPage/ui/AnalysisHandoffStart.tsx features/analysisPage/ui/AnalysisHandoffStart.test.ts features/shootingGuide/ui/ShootingGuidePageClient.tsx e2e/specs/input.spec.ts e2e/specs/shooting-guide.spec.ts
pnpm --filter bukae_analyze typecheck
pnpm --filter bukae_analyze exec next build --webpack
git diff --check
```

Expected: every command exits `0`.

- [ ] **Step 4: E2E 생성물과 사용자 변경 보존을 확인한다**

```bash
git status --short
git diff -- apps/bukae_analyze/tsconfig.json
test ! -e apps/bukae_analyze/.next-e2e
```

Expected: `.next-e2e`가 없고 `tsconfig.json` 자동 변경이 없다. 기존 사용자 변경 두 파일은 그대로 남고 작업 커밋에 포함되지 않는다.

## 완료 조건

- `insufficient_credit` UI 표시 분기와 모달 정책이 `InsufficientCreditErrorGate.tsx` 한곳에만 존재한다.
- `AnalysisHandoffStart.tsx`와 `ShootingGuidePageClient.tsx`에는 크레딧 오류 종류 비교가 없다.
- AI 분석과 촬영가이드 생성 부족이 같은 문구, 디자인, CTA, 닫기 동작을 사용한다.
- 일반 오류의 기존 화면과 action이 유지된다.
- 분석 부족 시 프로젝트 생성과 분석 제출이 실행되지 않는다.
- focused tests, 두 E2E suite, ESLint, typecheck, Webpack build, `git diff --check`가 통과한다.
- `3002`를 사용하거나 종료하지 않는다.
