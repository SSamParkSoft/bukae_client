import { expect, test, type Page } from '@playwright/test'

type PlanScenario = 'checkout-beta' | 'checkout-active' | 'checkout-admin'
type CheckoutOutcome = 'success' | 'fail' | 'pending' | 'review'
type CheckoutPayload = { amount: number }

async function routePlanScenario(page: Page, scenario: PlanScenario) {
  await page.route(url => url.pathname === '/api/v1/user/plan', async (route) => {
    await route.continue({
      headers: {
        ...route.request().headers(),
        'x-e2e-plan-scenario': scenario,
      },
    })
  })
}

async function routeCheckoutOutcome(page: Page, outcome: CheckoutOutcome) {
  await page.route('**/api/v1/user/billing/checkout-sessions', async (route) => {
    await route.continue({
      headers: {
        ...route.request().headers(),
        'x-e2e-checkout-outcome': outcome,
      },
    })
  })
}

async function installFakeTossGateway(page: Page, outcome: 'success' | 'fail' | 'stay') {
  await page.route('https://*.tosspayments.com/**', (route) => route.abort())
  await page.route('https://js.tosspayments.com/v2/standard', async (route) => {
    const body = `
      (() => {
        const outcome = ${JSON.stringify(outcome)};
        const redirect = (url, values) => {
          const target = new URL(url);
          Object.entries(values).forEach(([key, value]) => target.searchParams.set(key, value));
          window.location.assign(target.toString());
        };
        window.TossPayments = (clientKey) => {
          window.sessionStorage.setItem('e2e-toss-client-key', clientKey);
          return {
            payment: ({ customerKey }) => ({
              requestBillingAuth: async ({ successUrl, failUrl }) => {
                window.sessionStorage.setItem('e2e-toss-call', JSON.stringify({
                  method: 'BILLING_AUTH',
                  successUrl,
                  failUrl,
                  customerKey,
                }));
                if (outcome === 'stay') return;
                redirect(outcome === 'fail' ? failUrl : successUrl, outcome === 'fail'
                  ? { code: 'PAY_PROCESS_CANCELED', message: 'provider-secret' }
                  : { authKey: 'e2e-auth-key', customerKey });
              },
            }),
          };
        };
      })();
    `
    await route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body,
    })
  })
}

async function openPricing(page: Page, scenario: PlanScenario, outcome: CheckoutOutcome = 'success') {
  await routePlanScenario(page, scenario)
  await routeCheckoutOutcome(page, outcome)
  await page.goto('/pricing')
  await expect(page.getByRole('heading', { name: 'Beta', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Pro', exact: true })).toBeVisible()
}

function proCard(page: Page) {
  return page.locator('article').filter({
    has: page.getByRole('heading', { name: 'Pro', exact: true }),
  })
}

async function clickProCheckout(page: Page) {
  const createResponse = page.waitForResponse((response) => (
    response.url().includes('/api/v1/user/billing/checkout-sessions')
    && response.request().method() === 'POST'
  ))
  const checkoutPayload = createResponse.then(async (response) => ({
    response,
    payload: await response.json() as CheckoutPayload,
  }))
  const redirect = page.waitForURL(/\/billing\/toss\/(success|fail)\?checkoutSessionId=/)
  await Promise.all([
    checkoutPayload,
    redirect,
    proCard(page).getByRole('button', { name: 'Pro 시작하기' }).click(),
  ])
  const { response, payload } = await checkoutPayload
  expect(response.status()).toBe(201)
  return { response, payload }
}

function confirmResponse(page: Page) {
  return page.waitForResponse((response) => (
    response.url().includes('/api/v1/user/billing/toss/')
    && response.url().endsWith('/confirm')
    && response.request().method() === 'POST'
  ))
}

async function readFakeTossCall(page: Page): Promise<Record<string, unknown>> {
  const value = await page.evaluate(() => JSON.parse(sessionStorage.getItem('e2e-toss-call') ?? '{}'))
  return value as Record<string, unknown>
}

test.describe('Toss checkout boundary', () => {
  test('admin can open mocked checkout while already Pro without external payment', async ({ page }) => {
    await installFakeTossGateway(page, 'stay')
    await openPricing(page, 'checkout-admin')
    const checkout = page.waitForResponse((response) => (
      response.url().includes('/api/v1/user/billing/checkout-sessions')
      && response.request().method() === 'POST'
    ))

    await proCard(page).getByRole('button', { name: '결제창 열기' }).click()

    expect((await checkout).status()).toBe(201)
    await expect.poll(() => readFakeTossCall(page)).toMatchObject({ method: 'BILLING_AUTH' })
    await expect(page).toHaveURL(/\/pricing$/)
  })

  test('default monthly Pro billing auth redirects and confirms with the session client key', async ({ page }) => {
    await installFakeTossGateway(page, 'success')
    await openPricing(page, 'checkout-beta')
    const response = confirmResponse(page)
    const { response: checkout, payload: checkoutPayload } = await clickProCheckout(page)

    const confirmed = await response
    await expect(page.getByRole('heading', { name: '결제가 완료됐어요' })).toBeVisible()
    expect((await confirmed.json()).status).toBe('PAID')
    expect(confirmed.url()).toContain('/billing-authorizations/confirm')
    expect(confirmed.request().postDataJSON()).toMatchObject({
      checkoutSessionId: new URL(page.url()).searchParams.get('checkoutSessionId'),
      authKey: 'e2e-auth-key',
      customerKey: 'bukae_test_customer_01',
    })
    expect(checkout.request().postDataJSON()).toEqual({ productCode: 'PRO_MONTHLY' })
    expect(checkoutPayload.amount).toBe(15_900)
    expect(checkout.request().headers()['idempotency-key']).toBeTruthy()
    const tossCall = await readFakeTossCall(page)
    expect(tossCall.method).toBe('BILLING_AUTH')
    expect(tossCall.successUrl).toContain('checkoutSessionId=')
    expect(tossCall.failUrl).toContain('checkoutSessionId=')
    expect(await page.evaluate(() => sessionStorage.getItem('e2e-toss-client-key'))).toBe('test_client_key_only')
    expect(page.url()).toContain('checkoutSessionId=')
  })

  test('provider cancellation shows safe fail copy and does not confirm', async ({ page }) => {
    await installFakeTossGateway(page, 'fail')
    await openPricing(page, 'checkout-beta', 'fail')

    let confirmCount = 0
    page.on('request', (request) => {
      if (request.url().includes('/api/v1/user/billing/toss/') && request.url().endsWith('/confirm')) {
        confirmCount += 1
      }
    })
    await clickProCheckout(page)

    await expect(page.getByRole('heading', { name: '결제를 취소했어요' })).toBeVisible()
    await expect(page.getByText('결제창을 닫았어요.')).toBeVisible()
    await expect(page.getByText('provider-secret')).toHaveCount(0)
    expect(confirmCount).toBe(0)
  })

  for (const outcome of ['pending', 'review'] as const) {
    test(`${outcome} status stays out of the completed state`, async ({ page }) => {
      await installFakeTossGateway(page, 'success')
      await openPricing(page, 'checkout-beta', outcome)
      const response = confirmResponse(page)
      await clickProCheckout(page)

      await response
      await expect(page.getByRole('heading', { name: '결제 상태를 확인하고 있어요' })).toBeVisible()
      await expect(page.getByText('홈으로 돌아가 설정의 결제내역에서 상태를 확인해 주세요.')).toBeVisible()
      await expect(page.getByRole('heading', { name: '결제가 완료됐어요' })).toHaveCount(0)
    })
  }

  test('duplicate callback returns the same paid transaction without a second settlement', async ({ page }) => {
    await installFakeTossGateway(page, 'success')
    await openPricing(page, 'checkout-beta')
    let confirmCount = 0
    page.on('request', (request) => {
      if (request.url().includes('/api/v1/user/billing/toss/') && request.url().endsWith('/confirm')) {
        confirmCount += 1
      }
    })
    const firstResponse = confirmResponse(page)
    await clickProCheckout(page)

    const firstConfirmed = await firstResponse
    await expect(page.getByRole('heading', { name: '결제가 완료됐어요' })).toBeVisible()
    const firstPayload = await firstConfirmed.json()
    const callbackUrl = page.url()

    const secondResponse = confirmResponse(page)
    await page.goto(callbackUrl)
    const secondPayload = await (await secondResponse).json()
    await expect(page.getByRole('heading', { name: '결제가 완료됐어요' })).toBeVisible()

    expect(secondPayload.status).toBe('PAID')
    expect(secondPayload.paymentTransactionId).toBe(firstPayload.paymentTransactionId)
    expect(secondPayload.subscriptionId).toBe(firstPayload.subscriptionId)
    expect(confirmCount).toBe(2)
  })
})
