import { expect, test, type Page, type Request } from '@playwright/test'

type WithdrawalScenario = 'allowed' | 'blocked' | 'stale'
type SettingsSubscriptionScenario = 'beta' | 'active-monthly' | 'monthly-eligible' | 'six-eligible' | 'six-ineligible' | 'ended' | 'active-gift' | 'cancelled-gift'

async function routeSettingsScenario(
  page: Page,
  subscriptionScenario: SettingsSubscriptionScenario,
  planScenario: string,
) {
  await page.route(url => url.pathname === '/api/v1/user/plan', async (route) => {
    const request = route.request()
    await route.continue({
      headers: {
        ...request.headers(),
        'x-e2e-plan-scenario': planScenario,
      },
    })
  })
  await page.route('**/api/v1/user/billing/subscription', async (route) => {
    const request = route.request()
    await route.continue({
      headers: {
        ...request.headers(),
        'x-e2e-subscription-scenario': subscriptionScenario,
      },
    })
  })
  await page.route('**/api/v1/user/billing/subscriptions/**', async (route) => {
    const request = route.request()
    await route.continue({
      headers: {
        ...request.headers(),
        'x-e2e-subscription-scenario': subscriptionScenario,
      },
    })
  })
  await page.route('**/api/v1/user/billing/payment-methods/**', async (route) => {
    const request = route.request()
    await route.continue({
      headers: {
        ...request.headers(),
        'x-e2e-subscription-scenario': subscriptionScenario,
      },
    })
  })
}

async function openSubscriptionSettings(page: Page) {
  await page.goto('/projects')
  const profile = page.getByRole('button', { name: /E2E Tester/ })
  await expect(profile).toBeVisible()
  await expect(page.getByText('분석 기록을 불러오지 못했습니다.')).toHaveCount(0)
  await profile.hover()
  await page.getByRole('button', { name: '설정' }).click()
  const dialog = page.getByRole('dialog', { name: '설정' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('tab', { name: '구독' }).click()
  return dialog
}

async function routeWithdrawalScenario(
  page: Page,
  token: string,
  scenario: WithdrawalScenario | ((request: Request) => WithdrawalScenario),
) {
  await page.route('**/api/v1/users/me**', async (route) => {
    const request = route.request()
    const resolved = typeof scenario === 'function' ? scenario(request) : scenario
    await route.continue({
      headers: {
        ...request.headers(),
        'x-e2e-withdrawal-scenario': resolved,
        'x-e2e-withdrawal-token': token,
      },
    })
  })
}

async function openWithdrawalDialog(page: Page) {
  await page.goto('/projects')
  const profile = page.getByRole('button', { name: /E2E Tester/ })
  await expect(profile).toBeVisible()
  await expect(page.getByText('분석 기록을 불러오지 못했습니다.')).toHaveCount(0)
  await profile.hover()
  await page.getByRole('button', { name: '설정' }).click()
  const settings = page.getByRole('dialog', { name: '설정' })
  await expect(settings).toBeVisible()
  await settings.getByRole('button', { name: '회원탈퇴' }).click()
  const withdrawal = page.getByRole('dialog', { name: '회원탈퇴' })
  await expect(withdrawal).toBeVisible()
  return withdrawal
}

test('desktop settings exposes account, plan, and billing read-only flows', async ({ page, baseURL }) => {
  if (!baseURL) throw new Error('Playwright baseURL is required for clipboard permissions')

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
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: baseURL,
  })
  await page.goto('/projects')
  const profile = page.getByRole('button', { name: /E2E Tester/ })
  await expect(profile).toBeVisible()
  await expect(page.getByText('분석 기록을 불러오지 못했습니다.')).toHaveCount(0)

  await profile.hover()
  await page.getByRole('button', { name: '설정' }).click()
  const dialog = page.getByRole('dialog', { name: '설정' })
  await expect(dialog).toBeVisible()
  const dialogBox = await dialog.boundingBox()
  expect(Math.round(dialogBox?.width ?? 0)).toBe(720)
  expect(Math.round(dialogBox?.height ?? 0)).toBe(600)
  const sidebarBox = await dialog.locator('aside').boundingBox()
  expect(Math.round(sidebarBox?.width ?? 0)).toBe(180)
  // MCP is a build-time optional tab; its own spec covers that feature.
  await expect(dialog.getByRole('tab', { name: '계정', exact: true })).toBeVisible()
  await expect(dialog.getByRole('tab', { name: '구독', exact: true })).toBeVisible()
  await expect(dialog.getByRole('tab', { name: '결제 및 청구', exact: true })).toBeVisible()
  await expect(dialog.getByText('Google 계정으로 로그인됨')).toBeVisible()

  await dialog.getByRole('tab', { name: '결제 및 청구' }).click()
  const transactionRows = dialog.locator('button[aria-label*="원"]')
  await expect(transactionRows.first()).toHaveAttribute('aria-label', /Pro 6개월.*41,400원.*결제 완료/)
  const manualRow = dialog.getByRole('button', { name: /Pro 6개월.*41,400원.*결제 완료/ })
  await expect(manualRow).toBeVisible()
  await manualRow.click()
  await expect(dialog.getByRole('definition').filter({ hasText: '41,400원' }).first()).toBeVisible()
  await expect(dialog.getByText('법적 영수증이 아닙니다')).toBeVisible()
  await expect(dialog.getByRole('link', { name: 'PG 영수증 보기' })).toHaveCount(0)
  await dialog.getByRole('button', { name: '뒤로' }).click()

  const pgRow = dialog.getByRole('button', { name: /Pro 월간.*13,800원.*결제 완료/ })
  await expect(pgRow).toBeVisible()
  await pgRow.click()
  const receiptLink = dialog.getByRole('link', { name: 'PG 영수증 보기' })
  await expect(receiptLink).toHaveAttribute('href', 'https://receipt.example.test/pg-transaction')
  await expect(receiptLink).toHaveAttribute('target', '_blank')
  await expect(receiptLink).toHaveAttribute('rel', 'noopener noreferrer')
  await dialog.getByRole('button', { name: '영수증 링크 복사' }).click()
  await expect(dialog.getByRole('status')).toContainText('영수증 링크를 복사했습니다')

  const scrollPane = dialog.locator('div.min-w-0.flex-1.overflow-y-auto')
  await expect(scrollPane).toHaveCount(1)
  await expect.poll(async () => scrollPane.evaluate((element) => getComputedStyle(element).overflowY)).toBe('auto')
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false)

  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(profile).toBeFocused()
  expect(runtimeErrors).toEqual([])
})

test('my-page server redirect preserves the page query', async ({ request }) => {
  // The infinite-scroll projects client subsequently removes the obsolete page query.
  const response = await request.get('/my-page?page=2', { maxRedirects: 0 })
  expect(response.status()).toBe(307)
  expect(response.headers().location).toBe('/projects?page=2')
})

test('Beta 204 keeps the pricing CTA and hides refund controls', async ({ page }) => {
  await routeSettingsScenario(page, 'beta', 'checkout-beta')
  const dialog = await openSubscriptionSettings(page)

  await expect(dialog.getByRole('link', { name: 'Pro 구독하기' })).toHaveAttribute('href', '/pricing')
  await expect(dialog.getByRole('button', { name: /환불/ })).toHaveCount(0)
})

test('gift-only Pro shows the gift period and does not start checkout or subscription management', async ({ page }) => {
  await routeSettingsScenario(page, 'beta', 'gift-only')
  const refundQuotes: string[] = []
  page.on('request', request => {
    if (request.url().endsWith('/refund-quote')) refundQuotes.push(request.url())
  })

  const dialog = await openSubscriptionSettings(page)
  await expect(dialog.getByRole('heading', { name: 'Pro 선물 이용권' })).toBeVisible()
  await expect(dialog.getByText('선물 이용 기간 2026.11.24 ~ 2026.12.24')).toBeVisible()
  await expect(dialog.getByText('다음 결제 예정 없음')).toBeVisible()
  await expect(dialog.getByRole('link', { name: 'Pro 구독하기' })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: /해지|환불/ })).toHaveCount(0)
  expect(refundQuotes).toHaveLength(0)

  await page.goto('/pricing')
  await expect(page.getByRole('button', { name: '선물 이용 중' })).toBeDisabled()
  await expect(page.getByText('선물 이용 기간 2026.11.24 ~ 2026.12.24')).toBeVisible()
})

for (const scenario of ['active-gift', 'cancelled-gift'] as const) {
  test(`${scenario} shows the gift period and actual renewal status`, async ({ page }) => {
    await routeSettingsScenario(page, scenario, scenario)
    const dialog = await openSubscriptionSettings(page)

    await expect(dialog.getByRole('heading', { name: 'Pro 월간' })).toBeVisible()
    await expect(dialog.getByText('선물 이용 기간 2026.11.24 ~ 2026.12.24')).toBeVisible()
    await expect(dialog.getByText('이용 기간 종료 2026.12.24')).toBeVisible()
    if (scenario === 'active-gift') {
      await expect(dialog.getByText('다음 결제일 2026.12.24')).toBeVisible()
      await expect(dialog.getByRole('button', { name: '구독 해지 예약' })).toBeVisible()
    } else {
      await expect(dialog.getByText('다음 결제 예정 없음')).toBeVisible()
      await expect(dialog.getByRole('button', { name: '해지 철회' })).toBeVisible()
    }
  })
}

test('active monthly subscription shows next billing and cancel/resume without refund CTA', async ({ page }) => {
  await routeSettingsScenario(page, 'active-monthly', 'active')
  const dialog = await openSubscriptionSettings(page)

  await expect(dialog.getByText('다음 결제일 2026.08.14')).toBeVisible()
  await expect(dialog.getByRole('button', { name: /환불/ })).toHaveCount(0)
  const cancelRequest = page.waitForRequest((request) => (
    request.method() === 'POST' && request.url().includes('/subscriptions/11111111-1111-4111-8111-111111111161/cancel')
  ))
  await dialog.getByRole('button', { name: '구독 해지 예약' }).click()
  await cancelRequest
  await expect(dialog.getByRole('button', { name: '해지 철회' })).toBeVisible()

  const resumeRequest = page.waitForRequest((request) => (
    request.method() === 'POST' && request.url().includes('/subscriptions/11111111-1111-4111-8111-111111111161/resume')
  ))
  await dialog.getByRole('button', { name: '해지 철회' }).click()
  await resumeRequest
  await expect(dialog.getByRole('button', { name: '구독 해지 예약' })).toBeVisible()
})

test('unused monthly subscription offers the full 15,900 won refund', async ({ page }) => {
  await routeSettingsScenario(page, 'monthly-eligible', 'active')
  const dialog = await openSubscriptionSettings(page)
  await expect(dialog.getByRole('button', { name: '15,900원 환불 요청' })).toBeVisible()

  const refundRequest = page.waitForRequest((request) => (
    request.method() === 'POST' && request.url().includes('/subscriptions/11111111-1111-4111-8111-111111111166/refund')
  ))
  page.once('dialog', async (dialogEvent) => {
    expect(dialogEvent.message()).toBe('15,900원 환불을 요청할까요? 환불 요청 후에는 되돌릴 수 없습니다.')
    await dialogEvent.accept()
  })
  await dialog.getByRole('button', { name: '15,900원 환불 요청' }).click()
  const request = await refundRequest
  expect(JSON.parse(request.postData() ?? '{}')).toEqual({ expectedAmountKrw: 15_900 })
})

test('unused six-month subscription offers the full 59,400 won refund', async ({ page }) => {
  await routeSettingsScenario(page, 'six-eligible', 'cancel-scheduled')
  const dialog = await openSubscriptionSettings(page)
  await expect(dialog.getByRole('button', { name: '59,400원 환불 요청' })).toBeVisible()

  const refundRequest = page.waitForRequest((request) => (
    request.method() === 'POST' && request.url().includes('/subscriptions/11111111-1111-4111-8111-111111111162/refund')
  ))
  page.once('dialog', async (dialogEvent) => {
    expect(dialogEvent.message()).toBe('59,400원 환불을 요청할까요? 환불 요청 후에는 되돌릴 수 없습니다.')
    await dialogEvent.accept()
  })
  await dialog.getByRole('button', { name: '59,400원 환불 요청' }).click()
  const request = await refundRequest
  expect(JSON.parse(request.postData() ?? '{}')).toEqual({ expectedAmountKrw: 59_400 })
  await expect(dialog.getByText(/환불 59,400원 · 처리 중/)).toBeVisible()
})

test('six-month ineligible quote hides CTA and translates the reason', async ({ page }) => {
  await routeSettingsScenario(page, 'six-ineligible', 'cancel-scheduled')
  const dialog = await openSubscriptionSettings(page)

  await expect(dialog.getByText('자동 갱신 처리 중에는 환불할 수 없습니다.')).toBeVisible()
  await expect(dialog.getByRole('button', { name: /환불 요청/ })).toHaveCount(0)
  await expect(dialog.getByText('RENEWAL_IN_PROGRESS')).toHaveCount(0)
})

test('ended subscription allows confirmed payment-method deletion', async ({ page }) => {
  await routeSettingsScenario(page, 'ended', 'no-current')
  const dialog = await openSubscriptionSettings(page)
  await expect(dialog.getByText('Pro 6개월')).toBeVisible()
  const deleteRequest = page.waitForRequest((request) => (
    request.method() === 'DELETE' && request.url().includes('/payment-methods/22222222-2222-4222-8222-222222222265')
  ))
  page.once('dialog', async (dialogEvent) => {
    expect(dialogEvent.message()).toBe('결제수단을 삭제할까요?')
    await dialogEvent.accept()
  })
  await dialog.getByRole('button', { name: '결제수단 삭제' }).click()
  await deleteRequest
  await expect(dialog.getByRole('button', { name: '결제수단 삭제' })).toHaveCount(0)
})

test('allowed withdrawal returns home and rejects the old JWT', async ({ page, request }) => {
  const token = `allowed-${Date.now()}`
  await routeWithdrawalScenario(page, token, 'allowed')
  const withdrawal = await openWithdrawalDialog(page)

  await expect(withdrawal.getByText('현재 회원탈퇴를 진행할 수 있습니다.')).toBeVisible()
  await withdrawal.getByRole('button', { name: '회원탈퇴' }).click()
  await expect(page).toHaveURL(/\/$/)

  const oldJwtResponse = await request.get('http://127.0.0.1:4410/api/v1/users/me', {
    headers: {
      Authorization: 'Bearer e2e-access-token',
      'x-e2e-withdrawal-token': token,
    },
  })
  expect(oldJwtResponse.status()).toBe(401)
})

test('blocked withdrawal renders the exact blocker and disables delete', async ({ page }) => {
  const token = `blocked-${Date.now()}`
  await routeWithdrawalScenario(page, token, 'blocked')
  const withdrawal = await openWithdrawalDialog(page)

  await expect(withdrawal.getByText('현재는 회원탈퇴를 진행할 수 없습니다.')).toBeVisible()
  await expect(withdrawal.locator('li')).toHaveText(['활성 구독이 있어요.'])
  await expect(withdrawal.getByRole('button', { name: '회원탈퇴' })).toBeDisabled()
})

test('stale withdrawal conflict replaces the allowed check with the latest blocker', async ({ page }) => {
  let checkCount = 0
  let deleteCount = 0
  const token = `stale-${Date.now()}`
  await routeWithdrawalScenario(page, token, (request) => {
    if (request.method() === 'DELETE') {
      deleteCount += 1
      return 'stale'
    }
    if (request.url().includes('/withdrawal-check')) checkCount += 1
    return 'allowed'
  })
  const withdrawal = await openWithdrawalDialog(page)

  await expect(withdrawal.getByText('현재 회원탈퇴를 진행할 수 있습니다.')).toBeVisible()
  await withdrawal.getByRole('button', { name: '회원탈퇴' }).click()
  await expect(withdrawal.getByText('결제 상태가 변경되어 탈퇴 가능 여부를 다시 확인해 주세요.')).toBeVisible()
  await expect(withdrawal.getByRole('button', { name: '회원탈퇴' })).toBeDisabled()
  expect(checkCount).toBeGreaterThan(0)
  expect(deleteCount).toBe(1)
})
