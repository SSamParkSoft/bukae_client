import { expect, test, type Page } from '@playwright/test'

type CreditScenario = 'beta' | 'active' | 'cancel-scheduled' | 'no-current' | 'restricted' | 'error' | 'delayed'

async function routeCreditScenario(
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

async function openCreditSettings(page: Page) {
  await page.goto('/projects')
  await expect(page.getByRole('heading', { name: '내 프로젝트' })).toBeVisible()
  await page.getByRole('button', { name: /E2E Tester/ }).hover()
  await page.getByRole('button', { name: '설정' }).click()
  const dialog = page.getByRole('dialog', { name: '설정' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('tab', { name: '구독 및 크레딧' }).click()
  return dialog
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
  if (!betaBox || !proBox) throw new Error('가격 카드의 bounding box를 확인할 수 없습니다.')

  const overlaps = betaBox.x < proBox.x + proBox.width
    && proBox.x < betaBox.x + betaBox.width
    && betaBox.y < proBox.y + proBox.height
    && proBox.y < betaBox.y + betaBox.height
  expect(overlaps).toBe(false)
}

test('beta account keeps history on projects and shows read-only credit settings', async ({ page }) => {
  await routeCreditScenario(page, 'beta')
  const dialog = await openCreditSettings(page)

  await expect(page.getByText('완료 E2E 프로젝트')).toBeVisible()
  await expect(page.getByText('크레딧과 구독')).toHaveCount(0)
  await expect(dialog.getByText('무료 플랜')).toBeVisible()
  await expect(dialog.getByText('사용 가능한 크레딧', { exact: true })).toBeVisible()
  await expect(dialog.locator('p').filter({ hasText: '3,000' }).first()).toBeVisible()
  await expect(dialog.getByRole('button', { name: '크레딧 충전' })).toHaveCount(0)

  await expect(dialog.getByRole('link', { name: 'Pro 구독하기' })).toHaveCount(0)
})

test('active Pro shows its current period and service end in settings', async ({ page }) => {
  await routeCreditScenario(page, 'active')
  const dialog = await openCreditSettings(page)

  await expect(dialog.getByText('이용 중')).toBeVisible()
  await expect(dialog.getByText('1회차 · 2026.07.14 ~ 2026.08.14')).toBeVisible()
  await expect(dialog.getByText('2026.08.14까지 Pro를 이용할 수 있어요.')).toBeVisible()
})

test('cancel-scheduled Pro keeps the read-only entitlement text', async ({ page }) => {
  await routeCreditScenario(page, 'cancel-scheduled')
  const dialog = await openCreditSettings(page)

  await expect(dialog.getByText('해지 예약')).toBeVisible()
  await expect(dialog.getByText(/2027\.01\.14까지 Pro 이용과 크레딧 충전 자격이 유지돼요/)).toBeVisible()
  await expect(dialog.getByRole('button', { name: '크레딧 충전' })).toHaveCount(0)
})

test('no-current and restricted contracts use safe generic states', async ({ page }) => {
  await routeCreditScenario(page, 'no-current')
  let dialog = await openCreditSettings(page)
  await expect(dialog.getByRole('link', { name: 'Pro 구독하기' })).toHaveCount(0)
  await expect(dialog.getByText('1,000', { exact: true })).toHaveCount(2)

  await page.getByRole('button', { name: '설정 닫기' }).click()
  await page.unrouteAll({ behavior: 'wait' })
  await routeCreditScenario(page, 'restricted')
  await page.reload()
  await page.getByRole('button', { name: /E2E Tester/ }).hover()
  await page.getByRole('button', { name: '설정' }).click()
  dialog = page.getByRole('dialog', { name: '설정' })
  await dialog.getByRole('tab', { name: '구독 및 크레딧' }).click()
  await expect(dialog.getByText('확인 중')).toBeVisible()
  await expect(dialog.getByText('구독 상태를 확인하고 있어요.')).toBeVisible()
})

test('account retry recovers without blocking project history', async ({ page }) => {
  let accountAttempts = 0
  await routeCreditScenario(page, (url) => {
    if (!url.includes('/credit/account')) return 'beta'
    accountAttempts += 1
    return accountAttempts === 1 ? 'error' : 'beta'
  })
  const dialog = await openCreditSettings(page)

  await expect(page.getByText('완료 E2E 프로젝트')).toBeVisible()
  await expect(dialog.getByText('구독 및 크레딧 정보를 불러오지 못했습니다.')).toBeVisible()
  await dialog.getByRole('button', { name: '다시 시도' }).click()
  await expect(dialog.getByText('무료 플랜')).toBeVisible()
  await expect(page.getByText('완료 E2E 프로젝트')).toBeVisible()
})

test('projects and settings stay within a 1024px desktop viewport', async ({ page }) => {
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
  await routeCreditScenario(page, 'beta')
  await openCreditSettings(page)

  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false)
  expect(runtimeErrors).toEqual([])
})

test('projects footer stays below the viewport while history is loading and appears after main scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 })
  await page.route('**/api/v1/projects/history**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    await route.continue()
  })

  await page.goto('/projects')
  await expect(page.getByText('완료된 프로젝트를 불러오는 중입니다')).toBeVisible()

  const footer = page.locator('footer')
  const footerBox = await footer.boundingBox()
  if (!footerBox) throw new Error('프로젝트 푸터의 bounding box를 확인할 수 없습니다.')

  expect(footerBox.y).toBeGreaterThanOrEqual(900)
  expect(await footer.evaluate((element) => getComputedStyle(element).position)).toBe('relative')

  await page.locator('main').evaluate((element) => element.scrollTo(0, element.scrollHeight))
  await expect(footer).toBeInViewport()
})

test('projects footer follows long content instead of following the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 360 })
  await page.goto('/projects')
  await expect(page.getByText('완료 E2E 프로젝트')).toBeVisible()

  const main = page.locator('main')
  const footer = page.locator('footer')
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

test('pricing cards do not overlap on desktop viewport', async ({ page }) => {
  await routeCreditScenario(page, 'beta')
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('/pricing')
  await expect(page.getByRole('heading', { name: 'Beta' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Pro' })).toBeVisible()
  await expectPricingCardsDoNotOverlap(page)
})

test('profile menu exposes upgrade and pricing returns home', async ({ page }) => {
  await routeCreditScenario(page, 'beta')
  await page.goto('/projects')
  await page.getByRole('button', { name: /E2E Tester/ }).hover()
  await expect(page.getByRole('link', { name: '업그레이드' })).toHaveAttribute('href', '/pricing')
  await page.getByRole('link', { name: '업그레이드' }).click()
  await expect(page).toHaveURL(/\/pricing$/)
  await page.getByRole('link', { name: '돌아가기' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('Pro pricing fixtures keep labels and top-up read-only across lifecycle states', async ({ page }) => {
  await routeCreditScenario(page, 'active')
  await page.goto('/projects')
  await page.getByRole('button', { name: /E2E Tester/ }).hover()
  await page.getByRole('link', { name: '업그레이드' }).click()
  await expect(page).toHaveURL(/\/pricing$/)

  const topUpCard = () => page.locator('article').filter({ hasText: '추가 크레딧' }).last()
  const expectReadOnlyTopUp = async () => {
    await expect(topUpCard()).toContainText('충전 준비 중')
    await expect(topUpCard().getByRole('link')).toHaveCount(0)
    await expect(topUpCard().getByRole('button')).toHaveCount(0)
  }

  await expect(page.getByRole('button', { name: '이용 중' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Beta 플랜' })).toBeDisabled()
  await expectReadOnlyTopUp()
  await page.getByRole('link', { name: '돌아가기' }).click()
  await expect(page).toHaveURL(/\/$/)

  for (const scenario of ['cancel-scheduled', 'restricted'] as const) {
    await page.unrouteAll({ behavior: 'wait' })
    await routeCreditScenario(page, scenario)
    await page.goto('/pricing')
    await expect(page.getByRole('heading', { name: 'Beta' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Beta 플랜' })).toBeDisabled()
    if (scenario === 'restricted') {
      await expect(page.getByRole('button', { name: '확인 중' })).toBeDisabled()
    } else {
      await expect(page.getByRole('button', { name: '이용 중' })).toBeDisabled()
    }
    await expectReadOnlyTopUp()
  }
})

test('settings keeps its title stable while credit cards load', async ({ page }) => {
  await routeCreditScenario(page, 'delayed')
  const dialog = await openCreditSettings(page)

  await expect(dialog.getByRole('heading', { name: '구독 및 크레딧' })).toBeVisible()
  const loadingBody = dialog.locator('[aria-label="구독 및 크레딧을 불러오는 중"]')
  await expect(loadingBody).toHaveAttribute('aria-busy', 'true')
  await expect(loadingBody.locator(':scope > div')).toHaveCount(2)
  await expect(dialog.getByText('무료 플랜')).toBeVisible()
})
