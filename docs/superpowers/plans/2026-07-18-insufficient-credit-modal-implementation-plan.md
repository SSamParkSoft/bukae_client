# 크레딧 부족 모달 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 분석 시작 전 크레딧이 부족하면 전체 화면 오류 대신 구매 안내 모달을 표시하고 `/pricing` 또는 홈 `/`으로 이동시킨다.

**Architecture:** 기존 `402`/`U003` 오류 정규화와 크레딧 사전 확인은 유지한다. `AnalysisHandoffStart`의 렌더링 단계에서 `insufficient_credit`만 작은 전용 dialog로 분기하며, 다른 오류는 기존 `PageErrorState`와 재시도 동작을 그대로 사용한다.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS, Vitest, Testing Library, Playwright

## Global Constraints

- 대상 저장소는 `/Users/phw/bukae_client`, 앱 범위는 `apps/bukae_analyze`다.
- 크레딧 부족 모달 문구는 `크레딧이 부족해요`, `크레딧 구매하기`, `처음으로`를 사용한다.
- `크레딧 구매하기`는 `/pricing`, `처음으로`와 닫기 동작은 실제 홈 라우트 `/`로 이동한다.
- 닫기 버튼, backdrop 클릭, `Escape`는 모두 홈 이동으로 처리한다.
- 크레딧 부족 상태에는 `다시 시도`를 표시하지 않는다.
- 다른 오류의 기존 에러 화면과 재시도 동작은 변경하지 않는다.
- Backend API, 크레딧 계산, 결제 로직, 공용 `PageErrorState`는 변경하지 않는다.
- 새 의존성을 추가하지 않는다.
- mock E2E는 Analyze `3302`, mock API `4410`만 사용하고 `3002`를 bind, reuse, kill하지 않는다.
- 프로덕션 빌드는 `pnpm --filter bukae_analyze exec next build --webpack`으로 검증한다.
- 기존 사용자 변경 `.gitignore`, `docs/superpowers/plans/2026-07-15-billing-subscription-lifecycle-plan.md`를 수정하거나 커밋하지 않는다.

---

## 파일 구조

- Create: `apps/bukae_analyze/features/analysisPage/ui/InsufficientCreditDialog.tsx`
  - 크레딧 부족 전용 dialog의 표시, 접근성, CTA, 닫기 입력을 담당한다.
- Create: `apps/bukae_analyze/features/analysisPage/ui/InsufficientCreditDialog.test.ts`
  - 문구, 링크, 재시도 부재, 닫기 입력을 검증한다.
- Modify: `apps/bukae_analyze/features/analysisPage/ui/AnalysisHandoffStart.tsx`
  - 정규화된 `insufficient_credit` 오류만 전용 dialog로 보낸다.
- Create: `apps/bukae_analyze/features/analysisPage/ui/AnalysisHandoffStart.test.ts`
  - 크레딧 부족 분기와 일반 오류 회귀를 검증한다.
- Modify: `apps/bukae_analyze/e2e/specs/input.spec.ts`
  - 실제 URL 제출 흐름에서 부족 모달과 `/pricing` CTA를 검증한다.

### Task 1: 크레딧 부족 전용 dialog

**Files:**
- Create: `apps/bukae_analyze/features/analysisPage/ui/InsufficientCreditDialog.tsx`
- Create: `apps/bukae_analyze/features/analysisPage/ui/InsufficientCreditDialog.test.ts`

**Interfaces:**
- Consumes: `useDialogFocus({ open, onClose, returnFocusRef })`, Next.js `Link`
- Produces: `InsufficientCreditDialog({ onClose }: { onClose: () => void })`

- [ ] **Step 1: dialog 계약 테스트를 먼저 작성한다**

```ts
// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InsufficientCreditDialog } from './InsufficientCreditDialog'

afterEach(cleanup)

describe('InsufficientCreditDialog', () => {
  it('offers credit purchase and home without retry', () => {
    render(createElement(InsufficientCreditDialog, { onClose: vi.fn() }))

    expect(screen.getByRole('dialog', { name: '크레딧이 부족해요' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '크레딧 구매하기' }).getAttribute('href')).toBe('/pricing')
    expect(screen.getByRole('button', { name: '처음으로' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull()
  })

  it('closes from home, close button, backdrop, and Escape', () => {
    const onClose = vi.fn()
    render(createElement(InsufficientCreditDialog, { onClose }))

    fireEvent.click(screen.getByRole('button', { name: '처음으로' }))
    fireEvent.click(screen.getByRole('button', { name: '크레딧 부족 안내 닫기' }))
    fireEvent.mouseDown(screen.getByTestId('insufficient-credit-backdrop'))
    fireEvent.keyDown(document, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(4)
  })
})
```

- [ ] **Step 2: 테스트가 구현 부재로 실패하는지 확인한다**

Run:

```bash
pnpm --filter bukae_analyze exec vitest run features/analysisPage/ui/InsufficientCreditDialog.test.ts
```

Expected: FAIL with module resolution error for `./InsufficientCreditDialog`.

- [ ] **Step 3: 최소 dialog 컴포넌트를 구현한다**

```tsx
'use client'

import Link from 'next/link'
import { useRef } from 'react'
import { Coins, X } from 'lucide-react'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'

interface InsufficientCreditDialogProps {
  onClose: () => void
}

export function InsufficientCreditDialog({ onClose }: InsufficientCreditDialogProps) {
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const dialogRef = useDialogFocus({
    open: true,
    onClose,
    returnFocusRef,
  })

  return (
    <div
      data-testid="insufficient-credit-backdrop"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 px-6 py-6 backdrop-blur-[4px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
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
          onClick={onClose}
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
          분석을 계속하려면 크레딧이 필요합니다. 크레딧을 구매한 뒤 다시 시작해 주세요.
        </p>

        <div className="mt-7 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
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

- [ ] **Step 4: dialog 테스트와 lint를 통과시킨다**

Run:

```bash
pnpm --filter bukae_analyze exec vitest run features/analysisPage/ui/InsufficientCreditDialog.test.ts
pnpm --filter bukae_analyze exec eslint features/analysisPage/ui/InsufficientCreditDialog.tsx features/analysisPage/ui/InsufficientCreditDialog.test.ts
```

Expected: dialog tests PASS, ESLint exits `0`.

- [ ] **Step 5: Task 1 파일만 커밋한다**

```bash
git add apps/bukae_analyze/features/analysisPage/ui/InsufficientCreditDialog.tsx apps/bukae_analyze/features/analysisPage/ui/InsufficientCreditDialog.test.ts
git commit -m "[analyze] feat: 크레딧 부족 모달 추가"
```

### Task 2: 분석 시작 분기 연결과 회귀 검증

**Files:**
- Modify: `apps/bukae_analyze/features/analysisPage/ui/AnalysisHandoffStart.tsx`
- Create: `apps/bukae_analyze/features/analysisPage/ui/AnalysisHandoffStart.test.ts`
- Modify: `apps/bukae_analyze/e2e/specs/input.spec.ts`

**Interfaces:**
- Consumes: `ResolvedAppError.kind`, `InsufficientCreditDialog({ onClose })`, `router.replace(path)`
- Produces: `insufficient_credit` 전용 dialog 분기; 다른 오류의 기존 `PageErrorState` 분기 유지

- [ ] **Step 1: 분석 시작 분기 테스트를 먼저 작성한다**

```ts
// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
  it('shows the purchase dialog without creating a project when credit is insufficient', async () => {
    mocks.preflight.mockResolvedValue({ canStart: false })

    render(createElement(AnalysisHandoffStart, { handoffId: 'insufficient-credit' }))

    expect(await screen.findByRole('dialog', { name: '크레딧이 부족해요' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull()
    expect(mocks.createProject).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: '처음으로' }))
    expect(mocks.replace).toHaveBeenCalledWith('/')
  })

  it('keeps retry for non-credit failures', async () => {
    mocks.preflight.mockRejectedValue(new TypeError('Failed to fetch'))

    render(createElement(AnalysisHandoffStart, { handoffId: 'network-error' }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '다시 시도' })).toBeTruthy()
    })
    expect(screen.queryByRole('dialog', { name: '크레딧이 부족해요' })).toBeNull()
  })
})
```

- [ ] **Step 2: 분기 테스트가 기존 전체 화면 오류 때문에 실패하는지 확인한다**

Run:

```bash
pnpm --filter bukae_analyze exec vitest run features/analysisPage/ui/AnalysisHandoffStart.test.ts
```

Expected: insufficient-credit case FAIL because dialog and `처음으로` close behavior do not exist; non-credit retry case PASS.

- [ ] **Step 3: `insufficient_credit` 렌더링만 전용 dialog로 연결한다**

Add import:

```tsx
import { InsufficientCreditDialog } from './InsufficientCreditDialog'
```

Insert before the existing generic `if (error)` block:

```tsx
  if (error?.kind === 'insufficient_credit') {
    return (
      <InsufficientCreditDialog
        onClose={() => router.replace('/')}
      />
    )
  }
```

Do not modify the existing generic error actions:

```tsx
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
```

- [ ] **Step 4: 분기 단위 테스트를 통과시킨다**

Run:

```bash
pnpm --filter bukae_analyze exec vitest run features/analysisPage/ui/InsufficientCreditDialog.test.ts features/analysisPage/ui/AnalysisHandoffStart.test.ts
```

Expected: both files PASS; insufficient-credit case does not call `createProject`; non-credit case retains retry.

- [ ] **Step 5: 실제 URL 제출 E2E를 추가한다**

Append to `apps/bukae_analyze/e2e/specs/input.spec.ts`:

```ts
test('shows credit purchase dialog instead of retry when balance is insufficient', async ({ page }) => {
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

  await dialog.getByRole('link', { name: '크레딧 구매하기' }).click()
  await expect(page).toHaveURL(/\/pricing$/)
})
```

- [ ] **Step 6: focused E2E를 `3302`/`4410`에서 통과시키고 `3002`가 그대로인지 확인한다**

Run before and after E2E:

```bash
lsof -nP -iTCP:3002 -sTCP:LISTEN
```

Run E2E:

```bash
pnpm --filter bukae_analyze e2e:input
```

Expected: existing input test와 새 low-credit test PASS. E2E 로그는 Analyze `3302`, mock API `4410`을 사용한다. `3002` listener PID는 실행 전후 동일하다.

- [ ] **Step 7: 정적 검사와 Webpack 프로덕션 빌드를 통과시킨다**

Run:

```bash
pnpm --filter bukae_analyze exec eslint features/analysisPage/ui/InsufficientCreditDialog.tsx features/analysisPage/ui/InsufficientCreditDialog.test.ts features/analysisPage/ui/AnalysisHandoffStart.tsx features/analysisPage/ui/AnalysisHandoffStart.test.ts e2e/specs/input.spec.ts
pnpm --filter bukae_analyze typecheck
pnpm --filter bukae_analyze exec next build --webpack
git diff --check
```

Expected: every command exits `0`.

- [ ] **Step 8: E2E 생성물과 자동 설정 변경이 남지 않았는지 확인한다**

Run:

```bash
git status --short
git diff -- apps/bukae_analyze/tsconfig.json
test ! -e apps/bukae_analyze/.next-e2e
```

Expected: `.next-e2e`가 없고 `tsconfig.json`에 자동 생성 diff가 없다. 기존 사용자 변경 두 파일과 이번 작업 파일만 보인다.

- [ ] **Step 9: Task 2 파일만 커밋한다**

```bash
git add apps/bukae_analyze/features/analysisPage/ui/AnalysisHandoffStart.tsx apps/bukae_analyze/features/analysisPage/ui/AnalysisHandoffStart.test.ts apps/bukae_analyze/e2e/specs/input.spec.ts
git commit -m "[analyze] fix: 크레딧 부족 흐름을 구매 안내로 전환"
```

## 완료 조건

- 크레딧 부족은 전체 오류 화면이 아니라 접근 가능한 전용 dialog로 표시된다.
- `크레딧 구매하기`는 `/pricing`, `처음으로`와 모든 닫기 입력은 홈 `/`으로 이동한다.
- 크레딧 부족에는 재시도가 없고 일반 오류에는 기존 재시도가 남는다.
- 크레딧 부족 시 프로젝트 생성과 분석 제출이 실행되지 않는다.
- 단위 테스트, focused E2E, ESLint, typecheck, Webpack build, `git diff --check`가 통과한다.
- `3002`를 사용하거나 종료하지 않는다.
