import { expect, test } from '@playwright/test'
import failed from '../mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-failed.json'
import ideation from '../mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-queued.json'

const analysisPath = `/api/v1/reference-analyses/${failed.referenceAnalysisId}`
const categoryIds = ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']
const recoverable = {
  ...failed,
  title: '보존할 제목',
  memo: '보존할 메모',
  categoryIds,
  failure: { code: 'KOREAN_NARRATIVE_REQUIRED', message: 'RAW_PROVIDER_SECRET', retryable: true },
}

test('analysis retry preserves input and opens a new result only after acceptance', async ({ page }) => {
  const newId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  const requests: Array<{ body: unknown; key: string | undefined }> = []
  await page.route((url) => url.pathname === analysisPath, (route) => route.fulfill({ json: recoverable }))
  await page.route((url) => url.pathname === '/api/v1/reference-analyses', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    requests.push({ body: route.request().postDataJSON(), key: route.request().headers()['idempotency-key'] })
    await route.fulfill({ status: 202, json: { ...failed, referenceAnalysisId: newId, status: 'QUEUED', failure: null } })
  })
  await page.route((url) => url.pathname === `/api/v1/reference-analyses/${newId}`, (route) => route.fulfill({
    json: { ...failed, referenceAnalysisId: newId, status: 'ANALYZING', failure: null },
  }))
  await page.goto(`/reference?referenceAnalysisId=${failed.referenceAnalysisId}`)
  await expect(page.getByRole('heading', { name: '분석 결과를 완성하지 못했어요' })).toBeVisible()
  await expect(page.getByText('RAW_PROVIDER_SECRET', { exact: false })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '레퍼런스 분석', exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/error-design-desktop.png' })
  await page.getByRole('button', { name: '다시 분석하기', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(newId))
  expect(requests).toHaveLength(1)
  expect(requests[0].body).toEqual({ sourceUrl: failed.sourceUrl, title: recoverable.title, memo: recoverable.memo, categoryIds })
  expect(requests[0].key).toMatch(/^[a-f0-9-]{36}$/)
})

test('lost create response reuses the same key and payload', async ({ page }) => {
  const requests: Array<{ body: unknown; key: string | undefined }> = []
  await page.route((url) => url.pathname === analysisPath, (route) => route.fulfill({ json: recoverable }))
  await page.route((url) => url.pathname === '/api/v1/reference-analyses', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    requests.push({ body: route.request().postDataJSON(), key: route.request().headers()['idempotency-key'] })
    await route.abort('failed')
  })
  await page.goto(`/reference?referenceAnalysisId=${failed.referenceAnalysisId}`)
  const retry = page.getByRole('button', { name: '다시 분석하기', exact: true })
  await retry.click()
  await expect(page.getByRole('alert').filter({ hasText: '연결 상태' })).toBeVisible()
  await retry.click()
  await expect.poll(() => requests.length).toBe(2)
  expect(requests[1]).toEqual(requests[0])
  await expect(page).toHaveURL(new RegExp(failed.referenceAnalysisId))
})

test('GET failure retries the lookup without creating an analysis', async ({ page }) => {
  let reads = 0
  let creates = 0
  await page.route((url) => url.pathname === analysisPath, async (route) => {
    reads += 1
    await route.fulfill(reads === 1 ? { status: 503, json: { message: 'unavailable' } } : { json: failed })
  })
  await page.route((url) => url.pathname === '/api/v1/reference-analyses', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    creates += 1
    await route.abort()
  })
  await page.goto(`/reference?referenceAnalysisId=${failed.referenceAnalysisId}`)
  await page.getByRole('button', { name: '다시 시도', exact: true }).click()
  await expect(page.getByRole('heading', { name: '작업을 완료하지 못했어요' })).toBeVisible()
  expect(reads).toBe(2)
  expect(creates).toBe(0)
  await expect(page.getByRole('button', { name: '다시 분석하기', exact: true })).toHaveCount(0)
})

test('ideation retry preserves the selected source order', async ({ page }) => {
  const requests: unknown[] = []
  await page.route((url) => url.pathname === `/api/v1/reference-ideations/${ideation.referenceIdeationId}`, (route) => route.fulfill({
    json: { ...ideation, status: 'FAILED', failure: { code: 'MODEL_OUTPUT_INVALID', message: 'raw', retryable: true } },
  }))
  await page.route((url) => url.pathname === '/api/v1/reference-ideations', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    requests.push(route.request().postDataJSON())
    await route.fulfill({ status: 409, json: { code: 'PLAN004' } })
  })
  await page.goto(`/reference?referenceIdeationId=${ideation.referenceIdeationId}`)
  await page.getByRole('button', { name: '다시 기획하기', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: '요청 상태를 확인해 주세요' })).toBeVisible()
  expect(requests).toEqual([{ sources: ideation.sources.map(({ sourceId, referenceAnalysisId }) => ({ sourceId, referenceAnalysisId })) }])
})

test('mobile plan denial opens a dismissible bottom sheet over the failed result', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route((url) => url.pathname === analysisPath, (route) => route.fulfill({ json: recoverable }))
  await page.route((url) => url.pathname === '/api/v1/reference-analyses', (route) => route.request().method() === 'POST' ? route.fulfill({ status: 403, json: { code: 'PLAN002' } }) : route.continue())
  await page.goto(`/reference?referenceAnalysisId=${failed.referenceAnalysisId}`)
  await page.getByRole('button', { name: '다시 분석하기', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Pro 구독이 필요한 기능이에요' })
  await expect(dialog).toBeVisible()
  const bounds = await dialog.boundingBox()
  expect(bounds).not.toBeNull()
  expect(bounds!.width).toBeLessThanOrEqual(390)
  expect(bounds!.y).toBeGreaterThan(300)
  await page.screenshot({ path: 'test-results/error-design-mobile-sheet.png' })
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '분석 결과를 완성하지 못했어요' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('unknown browser URL shows the branded full-page 404', async ({ page }) => {
  await page.goto('/missing-error-design-preview')
  await expect(page.getByRole('heading', { name: '페이지를 찾을 수 없어요' })).toBeVisible()
  await expect(page.getByRole('link', { name: '홈으로', exact: true })).toBeVisible()
})
