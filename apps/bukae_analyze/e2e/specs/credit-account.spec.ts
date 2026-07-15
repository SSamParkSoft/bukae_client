import { expect, test, type Page } from '@playwright/test'

type CreditScenario = 'beta' | 'active' | 'cancel-scheduled' | 'no-current' | 'restricted' | 'error'

async function useCreditScenario(
  page: Page,
  scenario: CreditScenario | ((url: string) => CreditScenario)
) {
  await page.route('**/api/v1/user/credit/**', async (route) => {
    const resolved = typeof scenario === 'function'
      ? scenario(route.request().url())
      : scenario
    await route.continue({
      headers: {
        ...route.request().headers(),
        'x-e2e-credit-scenario': resolved,
      },
    })
  })
}

async function expectPricingCardsDoNotOverlap(page: Page) {
  const betaCard = page.locator('article').filter({
    has: page.getByRole('heading', { name: 'Beta', exact: true }),
  })
  const proCard = page.locator('article').filter({
    has: page.getByRole('heading', { name: 'Pro', exact: true }),
  })

  await expect(betaCard).toBeVisible()
  await expect(proCard).toBeVisible()

  const betaBox = await betaCard.boundingBox()
  const proBox = await proCard.boundingBox()
  if (!betaBox || !proBox) {
    throw new Error('가격 카드의 bounding box를 확인할 수 없습니다.')
  }

  const overlaps = betaBox.x < proBox.x + proBox.width
    && proBox.x < betaBox.x + betaBox.width
    && betaBox.y < proBox.y + proBox.height
    && proBox.y < betaBox.y + betaBox.height
  expect(overlaps).toBe(false)
}

test('beta account shows only credit/plan/history and links Pro CTA to pricing', async ({ page }) => {
  await useCreditScenario(page, 'beta')
  await page.goto('/my-page')

  const accountTitle = page.getByRole('heading', { name: '마이페이지' })
  await expect(accountTitle).toBeVisible()
  await expect(page.getByText('완료 E2E 프로젝트')).toBeVisible()
  await expect(page.getByRole('heading', { name: '크레딧과 구독' })).toHaveCount(0)
  await expect(page.getByText('© 2026 contentruck(콘텐트럭). All rights reserved.')).toBeVisible()
  await expect(page.getByTestId('main-bottom-fade')).toHaveCount(0)

  const accountBox = await accountTitle.boundingBox()
  const historyBox = await page.getByText('완료 E2E 프로젝트').boundingBox()
  expect(accountBox?.y).toBeLessThan(historyBox?.y ?? 0)

  await expect(page.getByText('무료 플랜')).toBeVisible()
  await expect(page.getByText('보유 크레딧', { exact: true })).toBeVisible()
  await expect(page.getByText('현재 플랜', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '크레딧 충전' })).toHaveCount(0)
  await expect(page.getByText('Pro 월간')).toHaveCount(0)

  const pricingLink = page.getByRole('link', { name: 'Pro 구독하기' })
  await expect(pricingLink).toHaveAttribute('href', '/pricing')
  await pricingLink.click()
  await expect(page).toHaveURL(/\/pricing$/)

  await expect(page.getByRole('heading', { name: 'Beta' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Pro' })).toBeVisible()
  const sixMonth = page.getByRole('radio', { name: /반년 구독/ })
  const monthly = page.getByRole('radio', { name: /매월/ })
  await expect(sixMonth).toBeChecked()
  await expect(monthly).not.toBeChecked()
  await expect(page.getByText('6,900원 / 월')).toBeVisible()
  await expect(page.getByText('6개월 41,400원')).toBeVisible()

  await monthly.check({ force: true })
  await expect(page.getByText('13,800원 / 월')).toBeVisible()
  const purchaseButton = page.getByRole('button', { name: '결제 준비 중' })
  await expect(purchaseButton).toBeDisabled()

  await page.goto('/my-page')
  await page.getByRole('button', { name: /E2E Tester/ }).hover()
  const header = page.locator('header')
  await expect(header.getByText('beta', { exact: true })).toBeVisible()
  await expect(header.getByText('3,000', { exact: true })).toBeVisible()
  await expect(header.getByText(/3,000\s*\/\s*3,000/)).toHaveCount(0)
})

test('active Pro shows its current period and service end', async ({ page }) => {
  await useCreditScenario(page, 'active')
  await page.goto('/my-page')

  await expect(page.getByText('이용 중')).toBeVisible()
  await expect(page.getByText('1회차 · 2026.07.14 ~ 2026.08.14')).toBeVisible()
  await expect(page.getByText('2026.08.14까지 Pro를 이용할 수 있어요.')).toBeVisible()
})

test('cancel-scheduled Pro keeps access and top-up entitlement until end', async ({ page }) => {
  await useCreditScenario(page, 'cancel-scheduled')
  await page.goto('/my-page')

  await expect(page.getByText('해지 예약')).toBeVisible()
  await expect(page.getByText(/2027\.01\.14까지 Pro 이용과 크레딧 충전 자격이 유지돼요/)).toBeVisible()
  await expect(page.getByRole('button', { name: '크레딧 충전' })).toHaveCount(0)
})

test('no-current and restricted contracts use safe generic states', async ({ page }) => {
  await useCreditScenario(page, 'no-current')
  await page.goto('/my-page')
  await expect(page.getByRole('link', { name: 'Pro 구독하기' })).toHaveAttribute('href', '/pricing')
  const noCurrentBalanceCard = page.getByText('보유 크레딧').locator('..')
  await expect(noCurrentBalanceCard.getByText('1,000', { exact: true })).toHaveCount(2)
  await expect(noCurrentBalanceCard.getByText('3,000', { exact: true })).toHaveCount(0)

  await page.unrouteAll({ behavior: 'wait' })
  await useCreditScenario(page, 'restricted')
  await page.reload()
  await expect(page.getByText('확인 중')).toBeVisible()
  await expect(page.getByText('구독 상태를 확인하고 있어요.')).toBeVisible()
})

test('account retry recovers without blocking project history', async ({ page }) => {
  let accountAttempts = 0
  await useCreditScenario(page, (url) => {
    if (!url.includes('/credit/account')) return 'beta'
    accountAttempts += 1
    return accountAttempts === 1 ? 'error' : 'beta'
  })
  await page.goto('/my-page')

  await expect(page.getByText('완료 E2E 프로젝트')).toBeVisible()
  await expect(page.getByText('크레딧 계정을 불러오지 못했습니다.')).toBeVisible()
  await page.getByRole('button', { name: '다시 시도' }).click()
  await expect(page.getByText('무료 플랜')).toBeVisible()
  await expect(page.getByText('완료 E2E 프로젝트')).toBeVisible()
})

test('my-page account hydrates without console errors or narrow desktop overflow', async ({ page }) => {
  const runtimeErrors: string[] = []
  page.on('pageerror', (error) => runtimeErrors.push(error.message))
  page.on('console', (message) => {
    const location = message.location().url
    const isExpectedLocalAnalytics404 = /\/_vercel\/(?:insights|speed-insights)\//.test(location)
    if (message.type() === 'error' && !isExpectedLocalAnalytics404) {
      runtimeErrors.push(`${message.text()} ${location}`.trim())
    }
  })
  await page.setViewportSize({ width: 1024, height: 768 })
  await useCreditScenario(page, 'beta')
  await page.goto('/my-page')

  await expect(page.getByRole('heading', { name: '마이페이지' })).toBeVisible()
  await expect(page.getByTestId('main-bottom-fade')).toHaveCount(0)
  await expect(page.getByText('완료 E2E 프로젝트')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false)
  expect(runtimeErrors).toEqual([])
})

test('pricing cards do not overlap on desktop viewport', async ({ page }) => {
  await useCreditScenario(page, 'beta')
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('/pricing')
  await expect(page.getByRole('heading', { name: 'Beta' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Pro' })).toBeVisible()
  await expectPricingCardsDoNotOverlap(page)
})
