# Pricing, Settings, and E2E Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `/pricing` discoverable from the profile menu, restore the non-actionable top-up card, stabilize settings loading layout, and isolate mocked E2E from development port `3002`.

**Architecture:** Keep pricing state derived from the existing credit account view model. The profile menu is the sole settings-adjacent pricing CTA. Pricing renders current-plan and top-up availability as read-only state while purchasing remains feature-flagged. Playwright owns isolated `3302`/`4410` child servers and refuses `3002`.

**Tech Stack:** Next.js 16, React 19, React Query, TypeScript, Vitest, Testing Library, Playwright, NestJS mock API.

## Global Constraints

- Do not enable real subscription or top-up purchasing.
- Do not add a duplicate `/pricing` CTA inside `구독 및 크레딧`.
- Show `업그레이드` to Beta and Pro users.
- `/pricing` back link targets `/`.
- Beta and active/cancel-scheduled Pro current cards show `이용 중`. `PRO_RESTRICTED` keeps Pro `확인 중` and must not mark Beta as current.
- Top-up card is informational only: Beta `Pro 전용`, Pro `충전 준비 중`, no button/link.
- Mock E2E must not bind, reuse, kill, or otherwise touch port `3002`.
- Desktop only. Do not add mobile-specific work.
- Use Webpack for production build verification.

---

## Task 1: Isolate Playwright servers from port 3002

**Files:**

- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/playwright.config.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/package.json`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/mock-api/src/main.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/specs/settings-billing.spec.ts`
- Test: `/Users/phw/bukae_client/apps/bukae_analyze/playwright.config.test.ts`

- [ ] Write a config test that imports the config with default env and expects Analyze `3302`, mock API `4410`, and `reuseExistingServer: false` for both servers. Reload it with `3333`/`4444` and assert `baseURL`, web-server URLs, and child `E2E_ANALYZE_ORIGIN` all use the custom values.

- [ ] Add strict port parsing and the explicit refusal before `defineConfig`:

```ts
const analyzePort = Number(process.env.E2E_ANALYZE_PORT ?? 3302)
const mockApiPort = Number(process.env.MOCK_API_PORT ?? 4410)

if (!Number.isInteger(analyzePort) || analyzePort <= 0 || analyzePort > 65535) {
  throw new Error('E2E_ANALYZE_PORT must be a valid TCP port')
}
if (analyzePort === 3002 || mockApiPort === 3002) {
  throw new Error('port 3002 is reserved for the developer server')
}
if (analyzePort === mockApiPort) {
  throw new Error('Analyze and mock API E2E ports must differ')
}
```

Validate the mock port with the same numeric bounds.

- [ ] Set:

```ts
const analyzeOrigin = `http://localhost:${analyzePort}`
const mockApiOrigin = `http://127.0.0.1:${mockApiPort}`
```

Both `webServer` entries use `reuseExistingServer: false`. Keep `baseURL: analyzeOrigin`. Pass the derived origins into each child process through the web-server `env` field:

```ts
env: {
  E2E_ANALYZE_PORT: String(analyzePort),
  E2E_ANALYZE_ORIGIN: analyzeOrigin,
  MOCK_API_PORT: String(mockApiPort),
}
```

- [ ] Change package script defaults only for E2E:

```json
"dev:e2e": "NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:${MOCK_API_PORT:-4410} next dev --webpack -p ${E2E_ANALYZE_PORT:-3302}",
"mock-api:e2e": "MOCK_API_PORT=${MOCK_API_PORT:-4410} tsx --tsconfig e2e/mock-api/tsconfig.json e2e/mock-api/src/main.ts"
```

Keep normal `dev` and `start` on `3002`.

- [ ] Change mock API default allowed origin to `http://localhost:3302` and replace `cors: true` with a CORS allowlist containing only `ANALYZE_ORIGIN`. Playwright overrides this value through the derived child `env`, so custom E2E ports work. Replace the clipboard permission hardcode with the Playwright `baseURL` fixture; no literal `3002` remains in E2E specs or mock API.

- [ ] Prove the refusal and type safety.

```bash
cd /Users/phw/bukae_client
E2E_ANALYZE_PORT=3002 pnpm --filter bukae_analyze exec playwright test --list
MOCK_API_PORT=3002 pnpm --filter bukae_analyze exec playwright test --list
E2E_ANALYZE_PORT=3302 MOCK_API_PORT=3302 pnpm --filter bukae_analyze exec playwright test --list
pnpm --filter bukae_analyze typecheck:mock-api
```

First two commands must fail with the reserved-port message and the third with the equal-port message before starting a server.

- [ ] Record the existing port owner, run isolated smoke, then compare PID output byte-for-byte.

```bash
lsof -nP -iTCP:3002 -sTCP:LISTEN > /tmp/bukae-port-3002-before.txt || true
E2E_ANALYZE_PORT=3302 \
MOCK_API_PORT=4410 \
E2E_ANALYZE_ORIGIN=http://localhost:3302 \
pnpm --filter bukae_analyze exec playwright test \
  e2e/specs/credit-account.spec.ts \
  e2e/specs/settings-billing.spec.ts
lsof -nP -iTCP:3002 -sTCP:LISTEN > /tmp/bukae-port-3002-after.txt || true
diff -u /tmp/bukae-port-3002-before.txt /tmp/bukae-port-3002-after.txt
```

- [ ] Commit.

```bash
git add apps/bukae_analyze/playwright.config.ts \
  apps/bukae_analyze/playwright.config.test.ts \
  apps/bukae_analyze/package.json \
  apps/bukae_analyze/e2e
git commit -m "[analyze] test: E2E 포트 격리"
```

---

## Task 2: Add profile-menu pricing entry and fix the back route

**Files:**

- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/_components/Header.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/app/(shell)/_components/Header.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/pricing/ui/PricingPage.tsx`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/pricing/ui/PricingPage.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/specs/credit-account.spec.ts`

- [ ] Write failing tests for this exact profile menu order:

```text
내 프로젝트 -> 업그레이드 -> 설정 -> 로그아웃
```

`업그레이드` is a normal `Link` to `/pricing` regardless of `planLabel`.

- [ ] Add the link between `내 프로젝트` and `설정`. Do not rename it for Pro users.

- [ ] Change only the Pricing back target:

```tsx
<Link href="/">...</Link>
```

- [ ] Update Pricing unit test expectation from `/projects` to `/`.

- [ ] Add Playwright coverage: hover profile -> click `업그레이드` -> `/pricing`; click `돌아가기` -> `/`.

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze exec vitest run \
  'app/(shell)/_components/Header.test.ts' \
  features/pricing/ui/PricingPage.test.ts
```

- [ ] Commit.

```bash
git add 'apps/bukae_analyze/app/(shell)/_components/Header.tsx' \
  'apps/bukae_analyze/app/(shell)/_components/Header.test.ts' \
  apps/bukae_analyze/features/pricing \
  apps/bukae_analyze/e2e/specs/credit-account.spec.ts
git commit -m "[analyze] feat: 프로필 업그레이드 진입 추가"
```

---

## Task 3: Restore the read-only top-up card

**Files:**

- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/creditAccount/lib/createCreditAccountViewModel.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/creditAccount/lib/createCreditAccountViewModel.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/creditAccount/ui/TopUpCard.tsx`
- Create: `/Users/phw/bukae_client/apps/bukae_analyze/features/creditAccount/ui/TopUpCard.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/creditAccount/ui/CreditAccountSection.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/pricing/ui/PricingPage.tsx`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/pricing/ui/PricingPage.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/specs/credit-account.spec.ts`

- [ ] Add one read-only field to `CreditAccountViewModel`:

```ts
topUpAvailabilityLabel: 'Pro 전용' | '충전 준비 중'
```

Derive it only from the normalized plan:

```ts
topUpAvailabilityLabel: account.planName === 'pro' ? '충전 준비 중' : 'Pro 전용'
```

Do not synthesize eligibility from prices, bucket balances, or subscription dates.

- [ ] In `PricingPage`, derive Beta-current independently from Pro entitlement:

```ts
const isCurrentBeta = account?.planLabel === 'beta'
const isCurrentPro = account?.accountState === 'PRO_ACTIVE'
  || account?.accountState === 'PRO_CANCEL_SCHEDULED'
```

Beta action is `이용 중` only when `isCurrentBeta`; otherwise `Beta 플랜`. Keep restricted Pro action `확인 중`.

- [ ] Refactor `TopUpCard` props to:

```ts
interface TopUpCardProps {
  priceLabel: string
  creditLabel: string
  availabilityLabel: 'Pro 전용' | '충전 준비 중'
}
```

Always render the card. Replace the anchor with a non-interactive status badge. No button, `href`, or click handler.

- [ ] Render `TopUpCard` unconditionally when the account exists. Preserve current subscription purchase feature-flag behavior.

- [ ] Test Beta and Pro labels, visible price/credit amount, and absence of links/buttons.

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze exec vitest run \
  features/creditAccount/lib/createCreditAccountViewModel.test.ts \
  features/creditAccount/ui/TopUpCard.test.ts \
  features/creditAccount/ui/CreditAccountSection.test.ts \
  features/pricing/ui/PricingPage.test.ts
```

- [ ] Add E2E assertions:

  - Beta: current Beta card `이용 중`, top-up card `Pro 전용`;
  - active Pro: Pro card `이용 중`, top-up card `충전 준비 중`;
  - neither top-up card has an action control.

- [ ] Add a restricted-Pro fixture: Beta button reads `Beta 플랜`, Pro button reads `확인 중`, and neither card falsely reads `이용 중`.

- [ ] Commit.

```bash
git add apps/bukae_analyze/features/creditAccount \
  apps/bukae_analyze/features/pricing \
  apps/bukae_analyze/e2e/specs/credit-account.spec.ts
git commit -m "[analyze] feat: 크레딧 충전 안내 카드 복구"
```

---

## Task 4: Remove the duplicate Settings pricing CTA

**Files:**

- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SubscriptionCreditSettingsPanel.tsx`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SubscriptionCreditSettingsPanel.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/specs/credit-account.spec.ts`

- [ ] Replace the stale test that expects `Pro 구독하기` with a test proving no pricing link appears for Beta or Pro account data.

- [ ] Remove the `Link` import and `subscriptionAction` rendering block from `SubscriptionSettingsCard`. Do not remove purchase behavior from `/pricing`.

- [ ] Keep the underlying view-model field if other existing screens consume it. This task changes only Settings ownership of the CTA.

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze exec vitest run \
  features/settings/ui/SubscriptionCreditSettingsPanel.test.ts
```

- [ ] Commit.

```bash
git add apps/bukae_analyze/features/settings/ui/SubscriptionCreditSettingsPanel.tsx \
  apps/bukae_analyze/features/settings/ui/SubscriptionCreditSettingsPanel.test.ts \
  apps/bukae_analyze/e2e/specs/credit-account.spec.ts
git commit -m "[analyze] fix: 설정 요금제 CTA 중복 제거"
```

---

## Task 5: Keep the Settings heading stable while data loads or fails

**Files:**

- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SubscriptionCreditSettingsPanel.tsx`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/features/settings/ui/SubscriptionCreditSettingsPanel.test.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/mock-api/src/main.ts`
- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/e2e/specs/credit-account.spec.ts`

- [ ] Write pending and error tests first. Both must find the eyebrow `구독 및 크레딧` and heading `구독 및 크레딧` before inspecting body state.

- [ ] Refactor to one permanent shell:

```tsx
<section aria-labelledby="subscription-credit-settings-title">
  <div>
    <p>구독 및 크레딧</p>
    <h3 id="subscription-credit-settings-title">구독 및 크레딧</h3>
  </div>
  <div className="mt-5" aria-busy={accountQuery.isPending || undefined}>
    {body}
  </div>
</section>
```

Only `body` switches:

- pending: two card-shaped skeletons with `aria-label="구독 및 크레딧을 불러오는 중"`;
- success: subscription and credit cards;
- error: retry card in the same body slot.

- [ ] Match skeleton height, spacing, border, and radius to the two success cards. Do not hide the title during refetch.

- [ ] Add a delayed mock scenario and Playwright assertion: heading visible before response; exactly two skeleton cards; after response, heading position is unchanged and only body cards replace skeletons.

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze exec vitest run \
  features/settings/ui/SubscriptionCreditSettingsPanel.test.ts
```

- [ ] Commit.

```bash
git add apps/bukae_analyze/features/settings/ui/SubscriptionCreditSettingsPanel.tsx \
  apps/bukae_analyze/features/settings/ui/SubscriptionCreditSettingsPanel.test.ts \
  apps/bukae_analyze/e2e
git commit -m "[analyze] fix: 구독 설정 로딩 레이아웃 고정"
```

---

## Task 6: Final Frontend verification

**Files:**

- Modify: `/Users/phw/bukae_client/apps/bukae_analyze/app/pricing/page.test.ts`

- [ ] Update the route wrapper test so its mocked Pricing content matches the current component boundary. This affected `/pricing` test must pass.

- [ ] Run focused unit tests.

```bash
cd /Users/phw/bukae_client
pnpm --filter bukae_analyze exec vitest run \
  'app/(shell)/_components/Header.test.ts' \
  app/pricing/page.test.ts \
  features/pricing/ui/PricingPage.test.ts \
  features/creditAccount/lib/createCreditAccountViewModel.test.ts \
  features/creditAccount/ui/TopUpCard.test.ts \
  features/creditAccount/ui/CreditAccountSection.test.ts \
  features/settings/ui/SubscriptionCreditSettingsPanel.test.ts
```

- [ ] Run static and production checks.

```bash
pnpm --filter bukae_analyze typecheck
pnpm --filter bukae_analyze lint
pnpm --filter bukae_analyze exec next build --webpack
```

- [ ] Run isolated Playwright with the port-owner diff from Task 1. Pass conditions:

  - profile menu order correct;
  - upgrade link works for Beta and Pro fixtures;
  - Pricing back goes home;
  - current plan and top-up status correct;
  - Settings contains no pricing CTA;
  - heading remains while two skeletons load;
  - port `3002` PID/output is unchanged.

- [ ] Inspect `git status --short` and commit only task-owned files. Preserve pre-existing `.gitignore` and billing-plan edits.
