# 마이페이지 정리 및 Pro 가격 페이지 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 마이페이지에는 보유 크레딧·현재 플랜·프로젝트 히스토리만 남기고, Beta와 Pro의 기간별 가격을 보여주는 `/pricing` 페이지와 구독 진입 동선을 구현한다.

**Architecture:** 기존 `useCreditAccount`와 `createCreditAccountViewModel`을 가격 원천으로 재사용한다. 마이페이지의 계정 섹션은 기존 카드 두 개만 조합하고, 가격 페이지는 별도 route-level 밝은 레이아웃에서 Beta 카드와 Pro 기간 토글 카드를 렌더링한다. 결제 API는 호출하지 않고 현재 `purchaseEnabled=false` 상태에서는 CTA를 disabled로 유지한다.

**Tech Stack:** Next.js App Router, React, TypeScript, Tailwind utility classes, TanStack Query, Vitest/Testing Library, 저장소 Webpack production build.

## Global Constraints

- 프론트 작업 범위는 `/Users/phw/bukae_client/apps/bukae_analyze`로 제한한다.
- 가격 표시 기준은 반년 기본 `6,900원 / 월`, `6개월 41,400원`; 월간 `13,800원 / 월`이다.
- 가격은 새 상수를 만들지 않고 `CreditAccountViewModel.products`의 catalog 데이터를 사용한다.
- 결제 기능이 비활성화된 동안 결제 mutation/API를 호출하지 않고 CTA를 disabled로 표시한다.
- `/my-page`에는 ProductCards와 TopUpCard를 렌더링하지 않는다.
- `/pricing`은 AppShell workflow 사이드바 없이 밝은 독립 route로 표시한다.
- 기존 프로젝트 히스토리 API·페이지네이션·view-model 매핑은 변경하지 않는다.
- 모든 안정 로직은 테스트를 먼저 추가하고, 사용자 화면은 테스트 후 인증 브라우저 smoke와 Webpack build로 검증한다.

---

## 파일 구조 및 책임

- Modify: `apps/bukae_analyze/features/creditAccount/ui/CreditAccountSection.tsx` — 마이페이지 계정 카드 구성만 유지.
- Modify: `apps/bukae_analyze/features/creditAccount/ui/SubscriptionCard.tsx` — Beta CTA를 `/pricing` 링크로 연결.
- Create: `apps/bukae_analyze/features/pricing/ui/PricingPage.tsx` — `useCreditAccount` 조회와 가격 페이지 상태·카드·기간 토글 조합.
- Create: `apps/bukae_analyze/features/pricing/ui/PricingPlanCard.tsx` — Beta/Pro 카드 공통 시각 구조와 CTA.
- Create: `apps/bukae_analyze/features/pricing/ui/ProBillingToggle.tsx` — 반년/월간 접근 가능한 토글.
- Create: `apps/bukae_analyze/app/pricing/page.tsx` — 인증/metadata와 독립 route wrapper.
- Modify: `apps/bukae_analyze/features/creditAccount/ui/CreditAccountSection.test.ts` — 마이페이지에서 상품/충전 카드가 제거된 계약 검증.
- Modify: `apps/bukae_analyze/features/creditAccount/ui/SubscriptionCard.test.tsx` — Beta CTA 링크와 비Beta disabled 상태 검증.
- Create: `apps/bukae_analyze/features/pricing/ui/PricingPage.test.tsx` — 토글/가격/disabled CTA 검증.
- Create: `apps/bukae_analyze/features/pricing/ui/ProBillingToggle.test.tsx` — 기본값과 키보드 선택 검증.
- Create: `apps/bukae_analyze/app/pricing/page.test.ts` — route metadata/구성 smoke 계약.

---

### Task 1: 마이페이지 계정 섹션을 크레딧·플랜만 남기도록 정리

**Files:**
- Modify: `apps/bukae_analyze/features/creditAccount/ui/CreditAccountSection.tsx`
- Modify: `apps/bukae_analyze/features/creditAccount/ui/CreditAccountSection.test.ts`

**Interfaces:**
- Consumes: `useCreditAccount(): { isPending, isError, refetch, viewModel }`.
- Produces: 기존 `CreditBalanceCard`와 `SubscriptionCard`만 렌더링하며 `viewModel.products`와 `viewModel.topUp`는 사용하지 않는다.

- [ ] **Step 1: 기존 계정 섹션 테스트에서 제거 대상 렌더 기대를 먼저 바꾼다.**

```tsx
it('보유 크레딧과 현재 플랜만 표시하고 상품/충전 카드는 표시하지 않는다', async () => {
  render(<CreditAccountSection />)

  expect(await screen.findByText('보유 크레딧')).toBeInTheDocument()
  expect(screen.getByText('현재 플랜')).toBeInTheDocument()
  expect(screen.queryByText('Pro 월간')).not.toBeInTheDocument()
  expect(screen.queryByText('크레딧 충전')).not.toBeInTheDocument()
})
```

- [ ] **Step 2: 해당 테스트를 실행해 현재 ProductCards/TopUpCard 렌더로 실패하는지 확인한다.**

Run: `npm run test -- features/creditAccount/ui/CreditAccountSection.test.ts`

Expected: 새 부정 기대가 현재 UI에서 실패한다.

- [ ] **Step 3: `CreditAccountSection.tsx`에서 ProductCards/TopUpCard import와 렌더를 제거하고 안내 문구를 계정 상태 중심으로 수정한다.**

```tsx
import { CreditBalanceCard } from './CreditBalanceCard'
import { SubscriptionCard } from './SubscriptionCard'
// ProductCards, TopUpCard import는 제거
```

`viewModel`이 존재하는 영역은 `CreditBalanceCard`와 `SubscriptionCard`를 포함한 기존 2열 grid만 남긴다.

- [ ] **Step 4: 관련 테스트를 다시 실행해 통과시킨다.**

Run: `npm run test -- features/creditAccount/ui/CreditAccountSection.test.ts`

Expected: PASS.

- [ ] **Step 5: 커밋한다.**

```bash
git add apps/bukae_analyze/features/creditAccount/ui/CreditAccountSection.tsx \
  apps/bukae_analyze/features/creditAccount/ui/CreditAccountSection.test.ts
git commit -m "[bukae_analyze] feat: 마이페이지 계정 카드 간소화"
```

### Task 2: 현재 플랜 Beta CTA를 가격 페이지로 연결

**Files:**
- Modify: `apps/bukae_analyze/features/creditAccount/ui/SubscriptionCard.tsx`
- Test: `apps/bukae_analyze/features/creditAccount/ui/SubscriptionCard.test.tsx`

**Interfaces:**
- Consumes: `SubscriptionCardProps.action`, `CreditAccountState`.
- Produces: `BETA_OR_NO_CURRENT`일 때 `/pricing` 링크; 그 외 상태는 disabled 버튼.

- [ ] **Step 1: Beta CTA 링크와 Pro 상태 disabled 계약 테스트를 추가한다.**

```tsx
it('Beta 상태에서 Pro 구독하기를 pricing으로 연결한다', () => {
  render(<SubscriptionCard {...betaProps} />)
  expect(screen.getByRole('link', { name: 'Pro 구독하기' })).toHaveAttribute('href', '/pricing')
})

it('Pro 상태에서는 구독 CTA를 disabled로 유지한다', () => {
  render(<SubscriptionCard {...activeProps} />)
  expect(screen.queryByRole('link', { name: 'Pro 구독하기' })).not.toBeInTheDocument()
  expect(screen.getByRole('button')).toBeDisabled()
})
```

- [ ] **Step 2: 테스트를 실행해 현재 button-only 구현의 실패를 확인한다.**

Run: `npm run test -- features/creditAccount/ui/SubscriptionCard.test.tsx`

Expected: Beta link 기대가 FAIL.

- [ ] **Step 3: `SubscriptionCard`에서 Beta 상태에만 `Link href="/pricing"`를 렌더링한다.**

```tsx
{state === 'BETA_OR_NO_CURRENT' ? (
  <Link href="/pricing" className="mt-5 inline-flex h-10 w-full ...">
    {action.label}
  </Link>
) : (
  <button type="button" disabled className="mt-5 inline-flex h-10 w-full ...">
    {action.label}
  </button>
)}
```

기존 class 규칙과 `action.description` 안내는 유지한다. `next/link`를 사용하고 imperative router 호출은 사용하지 않는다.

- [ ] **Step 4: 테스트를 통과시킨다.**

Run: `npm run test -- features/creditAccount/ui/SubscriptionCard.test.tsx`

Expected: PASS.

- [ ] **Step 5: 커밋한다.**

```bash
git add apps/bukae_analyze/features/creditAccount/ui/SubscriptionCard.tsx \
  apps/bukae_analyze/features/creditAccount/ui/SubscriptionCard.test.tsx
git commit -m "[bukae_analyze] feat: Beta 구독 진입 링크 연결"
```

### Task 3: Pro 기간 토글과 가격 카드의 순수 UI 구현

**Files:**
- Create: `apps/bukae_analyze/features/pricing/ui/ProBillingToggle.tsx`
- Create: `apps/bukae_analyze/features/pricing/ui/ProBillingToggle.test.tsx`
- Create: `apps/bukae_analyze/features/pricing/ui/PricingPlanCard.tsx`
- Create: `apps/bukae_analyze/features/pricing/ui/PricingPage.tsx`
- Create: `apps/bukae_analyze/features/pricing/ui/PricingPage.test.tsx`

**Interfaces:**
- `ProBillingToggle({ value, onChange })` consumes `value: 'sixMonth' | 'monthly'` and `onChange(nextValue)`; produces keyboard-accessible period selection.
- `PricingPage()` consumes `useCreditAccount` and its `CreditAccountViewModel`; produces Beta/Pro cards and no payment mutation.
- `PricingPlanCard({ plan, price, features, action })` consumes display data and renders the shared card frame.

- [ ] **Step 1: 토글 테스트를 먼저 작성한다.**

```tsx
it('반년 구독을 기본 선택하고 월간 선택으로 변경할 수 있다', async () => {
  const user = userEvent.setup()
  render(<Harness />)

  expect(screen.getByRole('radio', { name: /반년 구독/ })).toBeChecked()
  await user.click(screen.getByRole('radio', { name: /매월/ }))
  expect(screen.getByRole('radio', { name: /매월/ })).toBeChecked()
})
```

- [ ] **Step 2: `ProBillingToggle`를 `role="radiogroup"` + `role="radio"` semantics로 구현한다.**

기본값은 부모 `useState<'sixMonth' | 'monthly'>('sixMonth')`에서 제공하고, 토글은 로컬 상태만 변경한다.

- [ ] **Step 3: 토글 테스트를 통과시킨다.**

Run: `npm run test -- features/pricing/ui/ProBillingToggle.test.tsx`

Expected: PASS.

- [ ] **Step 4: 가격 페이지 테스트에 Beta/Pro 카드, 기본 반년 가격, 월간 전환, disabled CTA를 작성한다.**

```tsx
expect(screen.getByText('Beta')).toBeInTheDocument()
expect(screen.getByText('Pro')).toBeInTheDocument()
expect(screen.getByText('6,900원 / 월')).toBeInTheDocument()
expect(screen.getByText('6개월 41,400원')).toBeInTheDocument()
await user.click(screen.getByRole('radio', { name: /매월/ }))
expect(screen.getByText('13,800원 / 월')).toBeInTheDocument()
expect(screen.getByRole('button', { name: '결제 준비 중' })).toBeDisabled()
```

- [ ] **Step 5: `PricingPlanCard`와 `PricingPage`를 구현한다.**

`products.sixMonth.monthlyEquivalentLabel`이 있으면 `월 환산 6,900원` 대신 사용자 요구 copy인 `6,900원 / 월`을 강조 가격으로 표시하고 `products.sixMonth.priceLabel`에서 일시 결제 금액을 `6개월 41,400원` 형태로 렌더링한다. 월간 선택은 `products.monthly`의 13,800원 값을 사용한다. Beta 카드는 `account.planLabel`, `account.balanceLabel`과 기존 Beta 안내를 표시한다.

결제 버튼은 `account`의 purchase state가 disabled이면 `결제 준비 중` disabled로 렌더링하고, 결제 API를 호출하지 않는다.

- [ ] **Step 6: pricing UI 테스트를 실행한다.**

Run: `npm run test -- features/pricing/ui/ProBillingToggle.test.tsx features/pricing/ui/PricingPage.test.tsx`

Expected: PASS.

- [ ] **Step 7: 커밋한다.**

```bash
git add apps/bukae_analyze/features/pricing
git commit -m "[bukae_analyze] feat: Beta Pro 가격 카드와 기간 토글 추가"
```

### Task 4: `/pricing` 독립 route와 메타데이터 연결

**Files:**
- Create: `apps/bukae_analyze/app/pricing/page.tsx`
- Create: `apps/bukae_analyze/app/pricing/page.test.ts`
- Modify: `apps/bukae_analyze/app/globals.css` only if route-level font/background utility cannot cover the page.

**Interfaces:**
- Route consumes the authenticated account query through `PricingPage` and existing `useCreditAccount`.
- Route produces `/pricing` navigation target from `SubscriptionCard`.

- [ ] **Step 1: route metadata/structure 테스트를 작성한다.**

```tsx
it('pricing route metadata title is 요금제', async () => {
  const route = await import('./page')
  expect(route.metadata?.title).toBe('요금제')
})
```

- [ ] **Step 2: `app/pricing/page.tsx`를 생성한다.**

페이지는 `getServerCurrentUser`와 기존 인증 가드 규칙을 재사용하고, `noIndexMetadata` 기반으로 `title: '요금제'`를 제공한다. 본문 wrapper는 `min-h-screen bg-[#f5f8fc] text-slate-900` 계열의 불투명 스타일을 사용해 root CinematicBackground를 가린다. client 상태는 `PricingPage` 내부에 둔다.

- [ ] **Step 3: route 테스트를 통과시킨다.**

Run: `npm run test -- app/pricing/page.test.ts`

Expected: PASS.

- [ ] **Step 4: 커밋한다.**

```bash
git add apps/bukae_analyze/app/pricing
git commit -m "[bukae_analyze] feat: 요금제 독립 라우트 추가"
```

### Task 5: 통합 검증 및 사용자 화면 smoke

**Files:**
- Modify: `apps/bukae_analyze/e2e/specs/credit-account.spec.ts` — `/my-page` 계정 영역과 `/pricing` 진입 시나리오.
- Modify: `apps/bukae_analyze/app/(shell)/my-page/page.test.ts` if route-level assertions need updating.

- [ ] **Step 1: 관련 단위/컴포넌트 테스트를 한 번에 실행한다.**

Run: `npm run test -- features/creditAccount/ui/CreditAccountSection.test.ts features/creditAccount/ui/SubscriptionCard.test.tsx features/pricing/ui/ProBillingToggle.test.tsx features/pricing/ui/PricingPage.test.tsx app/pricing/page.test.ts`

Expected: PASS.

- [ ] **Step 2: 타입 검사를 실행한다.**

Run: `npm run typecheck`

Expected: PASS with no TypeScript errors.

- [ ] **Step 3: Webpack production build를 실행한다.**

Run: `npm run build`

Expected: PASS using the repository's configured Webpack build path.

- [ ] **Step 4: 인증 브라우저 smoke를 실행한다.**

Run: `npm run dev` and verify:

1. `/my-page`에 보유 크레딧, 현재 플랜, 히스토리만 보인다.
2. Beta 상태에서 `Pro 구독하기` 클릭 시 `/pricing`으로 이동한다.
3. `/pricing`에 Beta/Pro 카드가 보인다.
4. 기본값은 반년이고 `6,900원 / 월`, `6개월 41,400원`이 보인다.
5. 매월 선택 시 `13,800원 / 월`이 보인다.
6. 결제 준비 중 버튼이 disabled다.
7. 모바일/데스크톱에서 카드가 겹치지 않는다.

- [ ] **Step 5: 통합 변경을 커밋한다.**

```bash
git add apps/bukae_analyze/e2e/specs/credit-account.spec.ts \
  apps/bukae_analyze/app/'(shell)'/my-page/page.test.ts
git commit -m "[bukae_analyze] feat: 마이페이지 가격 페이지 통합 검증 보강"
```

## Self-review checklist

- [x] Beta와 Pro 두 카드가 가격 페이지에 포함된다.
- [x] 반년 토글이 기본 선택이고 6,900원/월·41,400원 총액이 표시된다.
- [x] 월간 토글은 13,800원/월을 표시한다.
- [x] 마이페이지에서 상품/충전 카드를 제거하고 히스토리 흐름은 유지한다.
- [x] 결제 API 연동은 범위에서 제외하고 disabled 상태를 명시한다.
- [x] 기존 catalog/view-model을 가격 원천으로 재사용한다.
- [x] 모든 코드 변경 task에 테스트와 실행 명령이 있다.
- [x] 미완성 placeholder나 모호한 구현 단계가 없다.
