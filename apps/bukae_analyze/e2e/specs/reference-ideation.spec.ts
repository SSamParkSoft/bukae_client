import { expect, test } from '@playwright/test'
import createRequestFixture from '../mock-api/src/fixtures/reference-ideation-public-v1/fixtures/create-request-valid.json'
import completedFixture from '../mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import queuedFixture from '../mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-queued.json'
import combinedHistoryResponseFixture from '../mock-api/src/fixtures/combined-history-ideation-v1/fixtures/response.json'

const HISTORY_TIMESTAMP = '2026-09-01T00:00:00.000Z'

function historyFixture() {
  return {
    items: queuedFixture.sources.map((source, index) => ({
      itemType: 'REFERENCE',
      itemId: source.referenceAnalysisId,
      status: 'COMPLETED',
      occurredAt: HISTORY_TIMESTAMP,
      project: null,
      reference: {
        referenceAnalysisId: source.referenceAnalysisId,
        sourceId: source.sourceId,
        title: index === 0 ? '레퍼런스 A' : '레퍼런스 B',
        memo: null,
        sourceUrl: source.sourceUrl,
        platform: source.platform,
        platformVideoId: source.platformVideoId,
        status: 'COMPLETED',
        failure: null,
        createdAt: HISTORY_TIMESTAMP,
        updatedAt: HISTORY_TIMESTAMP,
        categoryIds: [],
        thumbnailUrl: source.thumbnailUrl,
      },
      common: null,
    })),
    page: 0,
    size: 20,
    totalElements: 2,
    totalPages: 1,
    hasPrevious: false,
    hasNext: false,
  }
}

function combinedHistoryFixture() {
  const sourceIds = [
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
  ]
  const referenceAnalysisIds = [
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  ]
  const newIdeation = combinedHistoryResponseFixture.items[0]
  const newIdeationId = newIdeation.common.commonAnalysisId
  const oldCommonId = '33333333-3333-4333-8333-333333333336'

  const common = (commonAnalysisId: string, title: string, contractVersion?: 'reference-ideation.v1') => ({
    itemType: 'COMMON',
    itemId: commonAnalysisId,
    status: 'COMPLETED',
    occurredAt: HISTORY_TIMESTAMP,
    project: null,
    reference: null,
    common: {
      commonAnalysisId,
      ...(contractVersion ? { contractVersion } : {}),
      status: 'COMPLETED',
      sourceIds,
      referenceAnalysisIds,
      title,
      categoryIds: [],
      platforms: ['YOUTUBE'],
      failure: null,
      createdAt: HISTORY_TIMESTAMP,
      updatedAt: HISTORY_TIMESTAMP,
      thumbnailMosaic: [],
    },
  })

  return {
    newIdeationId,
    response: {
      items: [
        newIdeation,
        common(oldCommonId, '기존 공통 분석'),
        {
          itemType: 'REFERENCE',
          itemId: referenceAnalysisIds[0],
          status: 'COMPLETED',
          occurredAt: HISTORY_TIMESTAMP,
          project: null,
          reference: {
            referenceAnalysisId: referenceAnalysisIds[0],
            sourceId: sourceIds[0],
            title: '기존 레퍼런스',
            memo: null,
            sourceUrl: 'https://example.com/old-reference',
            platform: 'YOUTUBE',
            platformVideoId: 'old-reference',
            status: 'COMPLETED',
            failure: null,
            createdAt: HISTORY_TIMESTAMP,
            updatedAt: HISTORY_TIMESTAMP,
            categoryIds: [],
            thumbnailUrl: null,
          },
          common: null,
        },
      ],
      page: 0,
      size: 20,
      totalElements: 3,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    },
  }
}

test('submits two completed references and polls the new ideation through completion', async ({ page }) => {
  const createRequests: Array<{ body: unknown; idempotencyKey: string | undefined }> = []
  const detailStatuses: string[] = []
  const legacyRequests: Array<{ method: string; url: string }> = []
  const referenceIdeationId = queuedFixture.referenceIdeationId
  const referenceHistoryResponse = {
    items: [],
    page: 0,
    size: 20,
    totalElements: 0,
    totalPages: 0,
    hasPrevious: false,
    hasNext: false,
  }

  await page.route('**/api/v1/reference-categories**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    })
  })

  await page.route('**/api/v1/history**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(historyFixture()),
    })
  })

  await page.route('**/api/v1/reference-ideations', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }

    createRequests.push({
      body: route.request().postDataJSON(),
      idempotencyKey: route.request().headers()['idempotency-key'],
    })
    await route.fulfill({
      status: 202,
      contentType: 'application/json',
      body: JSON.stringify(queuedFixture),
    })
  })

  await page.route(`**/api/v1/reference-ideations/${referenceIdeationId}`, async (route) => {
    detailStatuses.push('')
    const detailNumber = detailStatuses.length
    if (detailNumber === 1) {
      detailStatuses[detailNumber - 1] = queuedFixture.status
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(queuedFixture),
      })
      return
    }
    if (detailNumber === 2) {
      const analyzingFixture = { ...queuedFixture, status: 'ANALYZING' }
      detailStatuses[detailNumber - 1] = analyzingFixture.status
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(analyzingFixture),
      })
      return
    }

    const completedResponse = { ...completedFixture, referenceIdeationId }
    detailStatuses[detailNumber - 1] = completedResponse.status
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(completedResponse),
    })
  })

  await page.route('**/api/v1/reference-analyses**', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(referenceHistoryResponse),
      })
      return
    }
    legacyRequests.push({ method: route.request().method(), url: route.request().url() })
    await route.abort()
  })
  await page.route('**/api/v1/history/common**', async (route) => {
    legacyRequests.push({ method: route.request().method(), url: route.request().url() })
    await route.abort()
  })

  await page.goto('/')
  await page.getByRole('button', { name: '공통 분석 시작하기' }).click()

  const dialog = page.getByRole('dialog', { name: '공통 분석 시작' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: '레퍼런스 A 선택' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '레퍼런스 B 선택' })).toBeVisible()

  await dialog.getByRole('button', { name: '레퍼런스 A 선택' }).click()
  await dialog.getByRole('button', { name: '레퍼런스 B 선택' }).click()
  await expect(dialog.getByText('2개 선택됨')).toBeVisible()
  await dialog.getByRole('button', { name: '공통 분석 시작하기' }).click()

  await expect(page).toHaveURL(`/reference?referenceIdeationId=${referenceIdeationId}`)
  await expect.poll(() => detailStatuses, { timeout: 15_000 }).toEqual(['QUEUED', 'ANALYZING', 'COMPLETED'])

  expect(createRequests).toHaveLength(1)
  expect(createRequests[0]?.body).toEqual(createRequestFixture)
  expect(createRequests[0]?.idempotencyKey).toBeTruthy()
  expect(legacyRequests).toEqual([])
  await expect(page.getByText('주제 전환', { exact: true })).toHaveCount(0)

  const detailRequestsBeforeReload = detailStatuses.length
  await page.reload()
  await expect.poll(() => detailStatuses.length, { timeout: 10_000 }).toBeGreaterThan(detailRequestsBeforeReload)
  expect(detailStatuses.at(-1)).toBe('COMPLETED')
  expect(createRequests).toHaveLength(1)
  expect(legacyRequests).toEqual([])
})

test('restores the session on a fresh page and requests selectable reference history', async ({ page }) => {
  await page.route('**/api/v1/reference-categories**', async (route) => {
    await route.fulfill({ json: [] })
  })
  await page.route('**/api/v1/history**', async (route) => {
    await route.fulfill({ json: historyFixture() })
  })

  const sessionResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/auth/session' && response.request().method() === 'GET')
  await page.goto('/')
  expect((await sessionResponse).status()).toBe(200)

  const historyRequest = page.waitForRequest((request) => new URL(request.url()).pathname === '/api/v1/history')
  await page.getByRole('button', { name: '공통 분석 시작하기' }).click()
  await historyRequest
  const dialog = page.getByRole('dialog', { name: '공통 분석 시작' })
  await expect(dialog.getByRole('button', { name: '레퍼런스 A 선택', exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '레퍼런스 B 선택', exact: true })).toBeVisible()
})

test('finishes OAuth once then opens home and requests reference history', async ({ page, context }) => {
  await context.clearCookies()
  let refreshCount = 0
  let sessionPostCount = 0
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/auth/session' && request.method() === 'POST') {
      sessionPostCount += 1
    }
  })
  await page.route('**/api/v1/auth/refresh', async (route) => {
    refreshCount += 1
    await route.fulfill({
      headers: {
        'access-control-allow-origin': route.request().headers().origin ?? new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      },
      json: { accessToken: 'e2e-access-token', accessExpiresIn: 3600, tokenType: 'Bearer' },
    })
  })
  await page.route('**/api/v1/reference-categories**', async (route) => {
    await route.fulfill({ json: [] })
  })
  await page.route('**/api/v1/history**', async (route) => {
    await route.fulfill({ json: historyFixture() })
  })

  await page.goto('/oauth/finalize')
  await expect(page).toHaveURL(new URL('/', page.url()).href)
  const historyRequest = page.waitForRequest((request) => new URL(request.url()).pathname === '/api/v1/history')
  await page.getByRole('button', { name: '공통 분석 시작하기' }).click()
  await historyRequest
  const dialog = page.getByRole('dialog', { name: '공통 분석 시작' })
  await expect(dialog.getByRole('button', { name: '레퍼런스 A 선택', exact: true })).toBeVisible()
  expect(refreshCount).toBe(1)
  expect(sessionPostCount).toBe(1)
})

test('shows the fixed common analysis credit cost in the creation modal', async ({ page }) => {
  await page.route('**/api/v1/reference-categories**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) })
  })
  await page.route('**/api/v1/history**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(historyFixture()) })
  })

  await page.goto('/')
  await page.getByRole('button', { name: '공통 분석 시작하기' }).click()

  const dialog = page.getByRole('dialog', { name: '공통 분석 시작' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: '공통 분석 크레딧 안내' }).focus()
  await expect(dialog.getByRole('tooltip')).toBeVisible()
  const tooltip = dialog.getByRole('tooltip')
  await expect(tooltip).toContainText('공통 분석')
  await expect(tooltip).toContainText('200 크레딧')
  const row = tooltip.locator('p')
  await expect(row).toHaveCSS('font-size', '12px')
  await expect(row).toHaveCSS('display', 'flex')
  await expect(row).toHaveCSS('justify-content', 'space-between')
  const spanTops = await row.locator('span').evaluateAll((spans) => spans.map((span) => span.getBoundingClientRect().top))
  expect(spanTops[0]).toBeCloseTo(spanTops[1], 0)
})

test('shows failed reference history alongside completed analyses for newly supported failure codes', async ({ page }) => {
  const fixture = historyFixture()
  const failures = ['DURATION_CONTRACT_INVALID', 'PROVIDER_RATE_LIMITED']
  const failedItems = failures.map((failure, index) => {
    const itemId = `cccccccc-cccc-4ccc-8ccc-ccccccccccc${index + 1}`
    return {
      ...fixture.items[index],
      itemId,
      status: 'FAILED',
      reference: {
        ...fixture.items[index].reference,
        referenceAnalysisId: itemId,
        title: `실패 기록 ${index + 1}`,
        status: 'FAILED',
        failure,
      },
    }
  })
  await page.route('**/api/v1/history?**', async (route) => {
    await route.fulfill({ json: { ...fixture, items: [...failedItems, ...fixture.items], totalElements: 4 } })
  })

  await page.goto('/projects')

  for (const title of ['실패 기록 1', '실패 기록 2', '레퍼런스 A', '레퍼런스 B']) {
    await expect(page.getByText(title, { exact: true })).toBeVisible()
  }
  await expect(page.getByText('분석 기록을 불러오지 못했습니다.', { exact: true })).toHaveCount(0)
})

test('opens new ideation rows from combined project history through the new detail endpoint', async ({ page }) => {
  const fixture = combinedHistoryFixture()
  const detailRequests: string[] = []
  const legacyRequests: string[] = []

  await page.route('**/api/v1/history**', async (route) => {
    if (route.request().url().includes('/history/common')) {
      legacyRequests.push(route.request().url())
      await route.abort()
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(fixture.response),
    })
  })

  await page.route(`**/api/v1/reference-ideations/${fixture.newIdeationId}`, async (route) => {
    detailRequests.push(new URL(route.request().url()).pathname)
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ...queuedFixture, referenceIdeationId: fixture.newIdeationId }),
    })
  })

  await page.goto('/projects')
  await page.getByText('Reference idea', { exact: true }).click()

  await expect(page).toHaveURL(`/reference?referenceIdeationId=${fixture.newIdeationId}`)
  await expect.poll(() => detailRequests).toEqual([`/api/v1/reference-ideations/${fixture.newIdeationId}`])
  expect(legacyRequests).toEqual([])
  await expect(page.getByText('주제 전환', { exact: true })).toHaveCount(0)
})
