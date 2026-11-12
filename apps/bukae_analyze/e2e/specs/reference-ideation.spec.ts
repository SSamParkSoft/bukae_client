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
        common(oldCommonId, '기존 기획 인사이트'),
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

function pagedHistoryFixture() {
  const { items, page, size, hasPrevious, hasNext } = historyFixture()
  const firstPage = { items, page, size, hasPrevious, hasNext }
  const cachedTailId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
  const cachedTail = {
    ...firstPage.items[0],
    itemId: cachedTailId,
    reference: {
      ...firstPage.items[0].reference,
      referenceAnalysisId: cachedTailId,
      title: '캐시된 2페이지 기록',
    },
  }

  return {
    firstPage: {
      ...firstPage,
      hasNext: true,
    },
    secondPage: {
      ...firstPage,
      items: [cachedTail],
      page: 1,
      hasPrevious: true,
      hasNext: false,
    },
  }
}

function activeReferenceHistoryItem() {
  const fixture = historyFixture()
  const referenceAnalysisId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
  return {
    ...fixture.items[0],
    itemId: referenceAnalysisId,
    status: 'ANALYZING',
    reference: {
      ...fixture.items[0].reference,
      referenceAnalysisId,
      title: '새 레퍼런스 분석',
      status: 'ANALYZING',
    },
  }
}

function activeIdeationHistoryItem() {
  const selectedReferences = queuedFixture.sources.map((source) => ({
    sourceId: source.sourceId,
    referenceAnalysisId: source.referenceAnalysisId,
    platform: source.platform,
    platformVideoId: source.platformVideoId,
    sourceUrl: source.sourceUrl,
  }))

  return {
    itemType: 'COMMON',
    itemId: queuedFixture.referenceIdeationId,
    status: 'ANALYZING',
    occurredAt: HISTORY_TIMESTAMP,
    project: null,
    reference: null,
    common: {
      commonAnalysisId: queuedFixture.referenceIdeationId,
      contractVersion: 'reference-ideation.v1',
      status: 'ANALYZING',
      sourceIds: queuedFixture.sourceIds,
      referenceAnalysisIds: queuedFixture.sources.map((source) => source.referenceAnalysisId),
      title: '새 기획 인사이트',
      categoryIds: [],
      platforms: ['YOUTUBE'],
      failure: null,
      createdAt: HISTORY_TIMESTAMP,
      updatedAt: HISTORY_TIMESTAMP,
      thumbnailMosaic: queuedFixture.sources.map((source) => ({
        sourceId: source.sourceId,
        platform: source.platform,
        thumbnailUrl: source.thumbnailUrl,
      })),
      selectedReferences,
    },
  }
}

for (const entrypoint of ['reference submission', 'home ideation', 'project selection'] as const) {
  test(`publishes the new in-progress history row before a slow cached tail after ${entrypoint}`, async ({ page }) => {
    const pages = pagedHistoryFixture()
    const isReference = entrypoint === 'reference submission'
    const activeItem = isReference ? activeReferenceHistoryItem() : activeIdeationHistoryItem()
    let created = false
    let latePageRequested = false
    let releaseLatePage: (() => void) | undefined
    const latePageReleased = new Promise<void>((resolve) => { releaseLatePage = resolve })

    await page.route('**/api/v1/reference-categories**', (route) => route.fulfill({ json: [] }))
    await page.route('https://www.youtube.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>embed</title>' }))
    await page.route('**/api/v1/history**', async (route) => {
      const pageNumber = Number(new URL(route.request().url()).searchParams.get('page') ?? '0')
      if (!created) {
        await route.fulfill({ json: pageNumber === 0 ? pages.firstPage : pages.secondPage })
        return
      }
      if (pageNumber === 1) {
        latePageRequested = true
        await latePageReleased
        await route.fulfill({ json: pages.secondPage })
        return
      }
      await route.fulfill({
        json: {
          ...pages.firstPage,
          items: [activeItem, ...pages.firstPage.items],
        },
      })
    })

    const referenceResponse = {
      schemaVersion: 'reference-analysis-response.v3',
      referenceAnalysisId: activeItem.itemId,
      sourceId: activeItem.reference?.sourceId,
      sourceUrl: activeItem.reference?.sourceUrl,
      platform: activeItem.reference?.platform,
      platformVideoId: activeItem.reference?.platformVideoId,
      durationSec: 30,
      title: '새 레퍼런스 분석',
      memo: null,
      status: 'ANALYZING',
      failure: null,
      createdAt: HISTORY_TIMESTAMP,
      updatedAt: HISTORY_TIMESTAMP,
      result: null,
      promptAvailable: false,
      reportAvailable: false,
    }
    await page.route((url) => url.pathname === '/api/v1/reference-analyses', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
      if (route.request().method() !== 'POST') {
        await route.continue()
        return
      }
      created = true
      await route.fulfill({ status: 202, json: { ...referenceResponse, durationSec: null, status: 'QUEUED' } })
    })
    await page.route((url) => url.pathname === `/api/v1/reference-analyses/${activeItem.itemId}`, (route) => route.fulfill({ json: referenceResponse }))
    await page.route((url) => url.pathname === '/api/v1/reference-ideations', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
      if (route.request().method() !== 'POST') {
        await route.continue()
        return
      }
      created = true
      await route.fulfill({ status: 202, json: queuedFixture })
    })
    await page.route((url) => url.pathname === `/api/v1/reference-ideations/${queuedFixture.referenceIdeationId}`, (route) => route.fulfill({ json: { ...queuedFixture, status: 'ANALYZING' } }))

    await page.goto('/projects')
    await expect(page.getByRole('heading', { name: '레퍼런스 A', exact: true })).toBeVisible()
    await page.mouse.wheel(0, 800)
    await expect(page.getByText('캐시된 2페이지 기록', { exact: true })).toBeVisible()

    if (entrypoint === 'project selection') {
      await page.getByRole('button', { name: '선택', exact: true }).click()
      await page.getByRole('heading', { name: '레퍼런스 A', exact: true }).click()
      await page.getByRole('heading', { name: '레퍼런스 B', exact: true }).click()
      await expect(page.getByRole('checkbox', { name: '레퍼런스 A 선택', exact: true })).toBeChecked()
      await expect(page.getByRole('checkbox', { name: '레퍼런스 B 선택', exact: true })).toBeChecked()
      await page.getByRole('toolbar', { name: '선택한 분석 기록 작업' }).getByRole('button', { name: '기획 인사이트', exact: true }).click()
    } else {
      await page.getByRole('button', { name: '홈으로 이동' }).click()
      if (entrypoint === 'reference submission') {
        await page.getByRole('button', { name: '레퍼런스 분석', exact: true }).click()
        const dialog = page.getByRole('dialog', { name: '레퍼런스 분석' })
        await dialog.getByLabel('레퍼런스 URL').fill('https://www.youtube.com/shorts/new-history-row')
        await dialog.getByRole('button', { name: '레퍼런스 분석', exact: true }).click()
      } else {
        await page.getByRole('button', { name: '기획 인사이트', exact: true }).click()
        const dialog = page.getByRole('dialog', { name: '기획 인사이트' })
        await dialog.getByRole('button', { name: '레퍼런스 A 선택', exact: true }).click()
        await dialog.getByRole('button', { name: '레퍼런스 B 선택', exact: true }).click()
        await dialog.getByRole('button', { name: '기획 인사이트', exact: true }).click()
      }
    }

    await expect(page).toHaveURL(isReference
      ? `/reference?referenceAnalysisId=${activeItem.itemId}`
      : `/reference?referenceIdeationId=${queuedFixture.referenceIdeationId}`)
    await page.getByRole('link', { name: '내 프로젝트 보기', exact: true }).click()
    await expect(page).toHaveURL('/projects')
    await page.mouse.wheel(0, 800)
    await expect.poll(() => latePageRequested).toBe(true)

    const newCard = page.getByRole('article').filter({ has: page.getByRole('heading', { name: isReference ? '새 레퍼런스 분석' : '새 기획 인사이트', exact: true }) })
    await expect(newCard).toBeVisible()
    await expect(newCard.getByRole('status', { name: '상태: 진행 중' })).toBeVisible()
    await expect(page.getByText('캐시된 2페이지 기록', { exact: true })).toHaveCount(0)
    if (!isReference) {
      await expect(newCard.getByTitle('YouTube Shorts 기획 인사이트 공식 플레이어')).toHaveCount(2)
    }

    releaseLatePage?.()
    await expect(page.getByText('캐시된 2페이지 기록', { exact: true })).toBeVisible()
  })
}

test('opens reference submission and projects from the ideation polling actions', async ({ page }) => {
  const referenceIdeationId = queuedFixture.referenceIdeationId
  await page.route((url) => url.pathname === `/api/v1/reference-ideations/${referenceIdeationId}`, (route) => route.fulfill({ json: queuedFixture }))
  await page.goto(`/reference?referenceIdeationId=${referenceIdeationId}`)

  const loadingLabel = page.getByText('기획 인사이트를 만들고 있어요.', { exact: true })
  const actions = page.getByTestId('reference-analysis-actions')
  const referenceButton = actions.getByRole('button', { name: '레퍼런스 분석', exact: true })
  const projectsLink = actions.getByRole('link', { name: '내 프로젝트 보기', exact: true })
  await expect(loadingLabel).toBeVisible()
  await expect(referenceButton).toBeVisible()
  await expect(projectsLink).toBeVisible()

  await referenceButton.click()
  const dialog = page.getByRole('dialog', { name: '레퍼런스 분석', exact: true })
  await expect(dialog).toBeVisible()
  await expect(loadingLabel).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(referenceButton).toBeFocused()
  await expect(loadingLabel).toBeVisible()

  await projectsLink.click()
  await expect(page).toHaveURL('/projects')
})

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

  await page.route((url) => url.pathname === '/api/v1/reference-ideations', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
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

  await page.route((url) => url.pathname === `/api/v1/reference-ideations/${referenceIdeationId}`, async (route) => {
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
  await page.getByRole('button', { name: '기획 인사이트' }).click()

  const dialog = page.getByRole('dialog', { name: '기획 인사이트' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: '레퍼런스 A 선택' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '레퍼런스 B 선택' })).toBeVisible()

  await dialog.getByRole('button', { name: '레퍼런스 A 선택' }).click()
  await dialog.getByRole('button', { name: '레퍼런스 B 선택' }).click()
  await expect(dialog.getByText('2개 선택됨')).toBeVisible()
  await dialog.getByRole('button', { name: '기획 인사이트', exact: true }).click()

  await expect(page).toHaveURL(`/reference?referenceIdeationId=${referenceIdeationId}`)
  await expect.poll(() => detailStatuses, { timeout: 15_000 }).toEqual(['QUEUED', 'ANALYZING', 'COMPLETED'])

  expect(createRequests).toHaveLength(1)
  expect(createRequests[0]?.body).toEqual(createRequestFixture)
  expect(createRequests[0]?.idempotencyKey).toBeTruthy()
  expect(legacyRequests).toEqual([])
  await expect(page.getByText('주제 전환', { exact: true })).toBeVisible()

  const detailRequestsBeforeReload = detailStatuses.length
  await page.reload()
  await expect.poll(() => detailStatuses.length, { timeout: 10_000 }).toBeGreaterThan(detailRequestsBeforeReload)
  expect(detailStatuses.at(-1)).toBe('COMPLETED')
  expect(createRequests).toHaveLength(1)
  expect(legacyRequests).toEqual([])
})

test('shows the shared Pro guidance for planning insights and preserves the selected references', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  let createRequests = 0
  await page.route('**/api/v1/reference-categories**', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/v1/history**', (route) => route.fulfill({ json: historyFixture() }))
  await page.route((url) => url.pathname === '/api/v1/reference-ideations', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    createRequests += 1
    await route.fulfill({ status: 403, json: { code: 'PLAN002', message: 'Pro 구독이 필요합니다.' } })
  })

  await page.goto('/')
  const initialBodyOverflow = await page.evaluate(() => document.body.style.overflow)
  const trigger = page.getByRole('button', { name: '기획 인사이트', exact: true })
  await trigger.click()
  const selectionDialog = page.getByRole('dialog', { name: '기획 인사이트', exact: true })
  await selectionDialog.getByRole('button', { name: '레퍼런스 A 선택', exact: true }).click()
  await selectionDialog.getByRole('button', { name: '레퍼런스 B 선택', exact: true }).click()
  await selectionDialog.getByRole('button', { name: '기획 인사이트', exact: true }).click()

  const proDialog = page.getByRole('dialog').filter({ has: page.getByRole('link', { name: '요금제 확인' }) })
  await expect(proDialog).toBeVisible()
  await expect(proDialog.getByRole('heading', { name: 'Pro 구독이 필요한 기능이에요' })).toBeVisible()
  await expect(proDialog.getByRole('heading', { name: 'Pro 구독이 필요한 기능이에요' })).toBeVisible()
  await expect(proDialog.getByRole('link', { name: '요금제 확인' })).toHaveAttribute('href', '/pricing')
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('hidden')
  await page.keyboard.press('Escape')
  await expect(proDialog).toHaveCount(0)
  await expect(selectionDialog.getByText('2개 선택됨')).toBeVisible()
  await expect(selectionDialog.getByRole('button', { name: '기획 인사이트', exact: true })).toBeFocused()
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('hidden')
  expect(createRequests).toBe(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe(initialBodyOverflow)
})

test('shows Pro guidance from project selection without losing references or retry identity', async ({ page }) => {
  const requestKeys: Array<string | undefined> = []
  await page.route('**/api/v1/reference-categories**', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/v1/history**', (route) => route.fulfill({ json: historyFixture() }))
  await page.route((url) => url.pathname === '/api/v1/reference-ideations', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    requestKeys.push(route.request().headers()['idempotency-key'])
    await route.fulfill({ status: 403, json: { code: 'PLAN002', message: 'Pro 구독이 필요합니다.' } })
  })

  await page.goto('/projects')
  await page.getByRole('button', { name: '선택', exact: true }).click()
  await page.getByText('레퍼런스 A', { exact: true }).click()
  await page.getByText('레퍼런스 B', { exact: true }).click()
  const trigger = page.getByRole('button', { name: '기획 인사이트', exact: true })
  const dialog = page.getByRole('dialog', { name: 'Pro 구독이 필요한 기능이에요', exact: true })

  for (const [index, closeMethod] of ['Escape', 'button'].entries()) {
    await trigger.click()
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { name: 'Pro 구독이 필요한 기능이에요' })).toBeVisible()
    await expect(dialog.getByRole('link', { name: '요금제 확인' })).toHaveAttribute('href', '/pricing')
    await expect(page.getByText('기획 인사이트를 시작하지 못했어요. 다시 시도해주세요')).toHaveCount(0)
    if (closeMethod === 'Escape') await page.keyboard.press('Escape')
    else await dialog.getByRole('button', { name: '요금제 안내 닫기' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()
    await expect(page.getByRole('checkbox', { name: '레퍼런스 A 선택' })).toBeChecked()
    await expect(page.getByRole('checkbox', { name: '레퍼런스 B 선택' })).toBeChecked()
    await expect(page.getByText('2개 선택 중', { exact: true })).toBeVisible()
    expect(requestKeys).toHaveLength(index + 1)
  }
  expect(requestKeys[0]).toBeTruthy()
  expect(requestKeys[1]).toBe(requestKeys[0])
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
  await page.getByRole('button', { name: '기획 인사이트' }).click()
  await historyRequest
  const dialog = page.getByRole('dialog', { name: '기획 인사이트' })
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
  await page.getByRole('button', { name: '기획 인사이트' }).click()
  await historyRequest
  const dialog = page.getByRole('dialog', { name: '기획 인사이트' })
  await expect(dialog.getByRole('button', { name: '레퍼런스 A 선택', exact: true })).toBeVisible()
  expect(refreshCount).toBe(1)
  expect(sessionPostCount).toBe(1)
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

  await page.route((url) => url.pathname === `/api/v1/reference-ideations/${fixture.newIdeationId}`, async (route) => {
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

test('loads all 30 slice history rows without totals and keeps filters and in-progress status', async ({ page }) => {
  const template = historyFixture().items[0]
  const items = Array.from({ length: 30 }, (_, index) => {
    const id = `aaaaaaaa-aaaa-4aaa-8aaa-${String(index).padStart(12, '0')}`
    const status = index === 0 ? 'ANALYZING' : 'COMPLETED'
    return { ...template, itemId: id, status, reference: { ...template.reference, referenceAnalysisId: id, title: `기록 ${index + 1}`, status } }
  })
  const requestedPages: number[] = []
  let releaseTail: (() => void) | undefined
  const tailReady = new Promise<void>((resolve) => { releaseTail = resolve })
  await page.route('**/api/v1/reference-categories**', (route) => route.fulfill({ json: [] }))
  await page.route('https://www.youtube.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>embed</title>' }))
  await page.route('**/api/v1/history**', async (route) => {
    const url = new URL(route.request().url())
    const pageNumber = Number(url.searchParams.get('page') ?? 0)
    requestedPages.push(pageNumber)
    if (pageNumber === 1) await tailReady
    const filtered = url.searchParams.get('platform') === 'INSTAGRAM' ? [] : items
    await route.fulfill({ json: { items: filtered.slice(pageNumber * 20, (pageNumber + 1) * 20), page: pageNumber, size: 20, hasPrevious: pageNumber > 0, hasNext: (pageNumber + 1) * 20 < filtered.length } })
  })
  await page.goto('/projects')
  await expect(page.getByRole('article')).toHaveCount(20)
  await expect(page.getByRole('article').first().getByText('진행 중', { exact: true })).toBeVisible()
  await page.getByRole('article').last().scrollIntoViewIfNeeded()
  await page.mouse.wheel(0, 1200)
  await expect(page.getByRole('status', { name: '추가 분석 기록을 불러오는 중', exact: true })).toBeVisible()
  releaseTail?.()
  await expect(page.getByRole('article')).toHaveCount(30)
  const titles = await page.getByRole('article').getByRole('heading').allTextContents()
  expect(titles).toEqual(items.map((item) => item.reference.title))
  expect(new Set(titles).size).toBe(30)
  expect(requestedPages).toContain(1)
  expect(requestedPages).not.toContain(2)
  await page.getByRole('button', { name: '플랫폼', exact: true }).click()
  await page.getByRole('option', { name: 'Instagram', exact: true }).click()
  await page.getByRole('button', { name: '확인', exact: true }).click()
  await expect(page).toHaveURL(/platform=INSTAGRAM/)
  await expect(page.getByText('현재 필터에 해당하는 분석 기록이 아직 없어요.')).toBeVisible()
  await page.getByRole('button', { name: '플랫폼', exact: true }).click()
  await page.getByRole('option', { name: '전체', exact: true }).click()
  await page.getByRole('button', { name: '확인', exact: true }).click()
  await expect(page.getByRole('article').first().getByText('진행 중', { exact: true })).toBeVisible()
})
