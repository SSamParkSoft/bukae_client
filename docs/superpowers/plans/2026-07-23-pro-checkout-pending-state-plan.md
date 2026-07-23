# Pro 결제 연동 대기 상태 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 결제 구매가 비활성화된 동안 Pro CTA를 비활성 상태로 유지하고 버튼 아래에 `결제 기능 연동 중`을 표시한다.

**Architecture:** 기존 `CreditAccountViewModel.purchaseEnabled`를 유일한 상태 정본으로 유지한다. 공용 `PricingPlanCard` 액션에 선택적 보조 문구를 추가하고 `PricingPage`가 구매 비활성 상태에서만 해당 문구를 전달한다.

**Tech Stack:** Next.js 16, React, TypeScript, Tailwind CSS, Vitest, Testing Library

## Global Constraints

- 버튼 라벨은 `Pro 구독하기`로 유지한다.
- `purchaseEnabled=false`일 때만 버튼을 비활성화하고 `결제 기능 연동 중`을 표시한다.
- `purchaseEnabled=true`가 되면 안내 문구 없이 기존 구매 흐름을 유지한다.
- 기존 Pro 이용자, 제한 상태, 결제 처리 중 상태는 변경하지 않는다.

---

### Task 1: Pro 결제 연동 대기 CTA

**Files:**
- Modify: `apps/bukae_analyze/features/pricing/ui/PricingPlanCard.tsx`
- Modify: `apps/bukae_analyze/features/pricing/ui/PricingPage.tsx`
- Test: `apps/bukae_analyze/features/pricing/ui/PricingPage.test.ts`

**Interfaces:**
- Consumes: `CreditAccountViewModel.purchaseEnabled: boolean`
- Produces: `PricingPlanAction.helperText?: string`

- [ ] **Step 1: 구매 비활성 상태 회귀 테스트 수정**

```ts
it('결제 연동 중 CTA는 Pro 구독하기 라벨을 유지하고 안내를 표시한다', () => {
  useCreditAccount.mockReturnValue(queryState(viewModel({ purchaseEnabled: false })))
  useTossCheckout.mockReturnValue(purchaseMutation())
  render(createElement(PricingPage))

  const purchaseButton = screen.getByRole('button', { name: 'Pro 구독하기' }) as HTMLButtonElement
  expect(purchaseButton.disabled).toBe(true)
  expect(screen.getByText('결제 기능 연동 중')).toBeTruthy()
})
```

- [ ] **Step 2: 테스트가 기존 라벨 때문에 실패하는지 확인**

Run:

```bash
pnpm vitest run features/pricing/ui/PricingPage.test.ts
```

Expected: `결제 연동 중 CTA` 테스트가 `Pro 구독하기` 버튼 또는 안내 문구를 찾지 못해 실패한다.

- [ ] **Step 3: 카드 액션 보조 문구와 상태 매핑 구현**

`PricingPlanCard.tsx`의 액션 타입에 보조 문구를 추가한다.

```ts
interface PricingPlanAction {
  label: string
  disabled?: boolean
  onClick?: () => void
  helperText?: string
}
```

버튼 바로 아래에 조건부 문구를 렌더링한다.

```tsx
{actionViewModel.helperText ? (
  <p className="mt-2 text-center font-12-md text-white/55">
    {actionViewModel.helperText}
  </p>
) : null}
```

`PricingPage.tsx`에서 구매 비활성 상태의 버튼 라벨과 보조 문구를 매핑한다.

```ts
const proActionLabel = isCurrentPro
  ? '이용 중'
  : account?.accountState === 'PRO_RESTRICTED'
    ? '확인 중'
    : checkoutMutation.isPending
      ? '결제 처리 중'
      : 'Pro 구독하기'
```

```tsx
helperText: !account.purchaseEnabled
  && !isCurrentPro
  && account.accountState !== 'PRO_RESTRICTED'
    ? '결제 기능 연동 중'
    : undefined,
```

- [ ] **Step 4: 집중 테스트와 정적 검증**

Run:

```bash
pnpm vitest run features/pricing/ui/PricingPage.test.ts
pnpm typecheck --filter bukae_analyze
pnpm lint --filter bukae_analyze
```

Expected: 모든 명령이 exit code `0`으로 통과한다.

- [ ] **Step 5: 구현 커밋**

```bash
git add \
  apps/bukae_analyze/features/pricing/ui/PricingPlanCard.tsx \
  apps/bukae_analyze/features/pricing/ui/PricingPage.tsx \
  apps/bukae_analyze/features/pricing/ui/PricingPage.test.ts
git commit -m "[analyze] fix: Pro 결제 연동 대기 상태를 표시한다"
```
