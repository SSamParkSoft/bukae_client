import { expect, test, type Page } from '@playwright/test'

type CreditScenario = 'checkout-beta' | 'checkout-active'
type CheckoutOutcome = 'success' | 'fail' | 'pending' | 'review'
type CheckoutPayload = { amount: number }

async function routeCreditScenario(page: Page, scenario: CreditScenario) {
  await page.route('**/api/v1/user/credit/**', async (route) => {
    await route.continue({
      headers: {
        ...route.request().headers(),
        'x-e2e-credit-scenario': scenario,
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

async function installFakeTossGateway(page: Page, outcome: 'success' | 'fail') {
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
                redirect(outcome === 'fail' ? failUrl : successUrl, outcome === 'fail'
                  ? { code: 'PAY_PROCESS_CANCELED', message: 'provider-secret' }
                  : { authKey: 'e2e-auth-key', customerKey });
              },
              requestPayment: async ({ successUrl, failUrl, orderId, amount }) => {
                window.sessionStorage.setItem('e2e-toss-call', JSON.stringify({
                  method: 'ONE_TIME_PAYMENT',
                  successUrl,
                  failUrl,
                  orderId,
                  amount,
                }));
                redirect(outcome === 'fail' ? failUrl : successUrl, outcome === 'fail'
                  ? { code: 'PAY_PROCESS_CANCELED', message: 'provider-secret' }
                  : { paymentKey: 'e2e-payment-key', orderId, amount: String(amount.value) });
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

async function openPricing(page: Page, scenario: CreditScenario, outcome: CheckoutOutcome = 'success') {
  await routeCreditScenario(page, scenario)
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

async function clickProCheckout(page: Page, period: 'monthly' | 'six-month') {
  if (period === 'monthly') {
    await page.locator('label').filter({ hasText: '매월' }).click()
  }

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
    proCard(page).getByRole('button', { name: 'Pro 구독하기' }).click(),
  ])
  const { response, payload } = await checkoutPayload
  expect(response.status()).toBe(201)
  return { response, payload }
}

async function clickTopUpCheckout(page: Page) {
  const createResponse = page.waitForResponse((response) => (
    response.url().includes('/api/v1/user/billing/checkout-sessions')
    && response.request().method() === 'POST'
  ))
  const redirect = page.waitForURL(/\/billing\/toss\/(success|fail)\?checkoutSessionId=/)
  await Promise.all([
    createResponse,
    redirect,
    page.locator('article').filter({ hasText: '추가 크레딧' }).getByRole('button', { name: '크레딧 충전하기' }).click(),
  ])
  const response = await createResponse
  expect(response.status()).toBe(201)
  return response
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
  test('monthly Pro billing auth redirects and confirms with the session client key', async ({ page }) => {
    await installFakeTossGateway(page, 'success')
    await openPricing(page, 'checkout-beta')
    const response = confirmResponse(page)
    const { response: checkout, payload: checkoutPayload } = await clickProCheckout(page, 'monthly')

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

  test('six-month Pro billing auth uses the six-month product contract', async ({ page }) => {
    await installFakeTossGateway(page, 'success')
    await openPricing(page, 'checkout-beta')
    const response = confirmResponse(page)
    const { response: checkout, payload: checkoutPayload } = await clickProCheckout(page, 'six-month')

    const confirmed = await response
    await expect(page.getByRole('heading', { name: '결제가 완료됐어요' })).toBeVisible()
    const payload = await confirmed.json()
    expect(payload.status).toBe('PAID')
    expect(confirmed.url()).toContain('/billing-authorizations/confirm')
    expect(confirmed.request().postDataJSON()).toMatchObject({
      checkoutSessionId: new URL(page.url()).searchParams.get('checkoutSessionId'),
      authKey: 'e2e-auth-key',
      customerKey: 'bukae_test_customer_01',
    })
    expect(checkout.request().postDataJSON()).toEqual({ productCode: 'PRO_SIX_MONTH' })
    expect(checkoutPayload.amount).toBe(59_400)
    expect(checkout.request().headers()['idempotency-key']).toBeTruthy()
    expect((await readFakeTossCall(page)).method).toBe('BILLING_AUTH')
    expect(page.url()).toContain('checkoutSessionId=')
  })

  test('active Pro top-up uses one-time payment and confirms after redirect', async ({ page }) => {
    await installFakeTossGateway(page, 'success')
    await openPricing(page, 'checkout-active')
    const response = confirmResponse(page)
    const checkout = await clickTopUpCheckout(page)

    const confirmed = await response
    await expect(page.getByRole('heading', { name: '결제가 완료됐어요' })).toBeVisible()
    const payload = await confirmed.json()
    expect(payload.status).toBe('PAID')
    expect(checkout.request().postDataJSON()).toEqual({ productCode: 'TOP_UP_7000' })
    expect(checkout.request().headers()['idempotency-key']).toBeTruthy()
    const tossCall = await readFakeTossCall(page)
    expect(tossCall.method).toBe('ONE_TIME_PAYMENT')
    expect(tossCall.orderId).toBeTruthy()
    expect(tossCall.amount).toEqual({ currency: 'KRW', value: 10_000 })
    const paymentBody = confirmed.request().postDataJSON()
    expect(confirmed.url()).toContain('/payments/confirm')
    expect(paymentBody).toMatchObject({
      checkoutSessionId: new URL(page.url()).searchParams.get('checkoutSessionId'),
      paymentKey: 'e2e-payment-key',
      orderId: tossCall.orderId,
      amount: 10_000,
    })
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
    await clickProCheckout(page, 'monthly')

    await expect(page.getByRole('heading', { name: '결제가 완료되지 않았어요' })).toBeVisible()
    await expect(page.getByText('결제를 취소했어요. 원하시면 다시 시도해 주세요.')).toBeVisible()
    await expect(page.getByText('provider-secret')).toHaveCount(0)
    expect(confirmCount).toBe(0)
  })

  for (const outcome of ['pending', 'review'] as const) {
    test(`${outcome} status stays out of the completed state`, async ({ page }) => {
      await installFakeTossGateway(page, 'success')
      await openPricing(page, 'checkout-beta', outcome)
      const response = confirmResponse(page)
      await clickProCheckout(page, 'monthly')

      await response
      await expect(page.getByRole('heading', { name: '결제를 확인하고 있어요' })).toBeVisible()
      await expect(page.getByText('결제내역에서 상태를 다시 확인해 주세요.')).toBeVisible()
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
    await clickProCheckout(page, 'monthly')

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
