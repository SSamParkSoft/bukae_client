import { expect, test } from '@playwright/test'
import completedReferenceFixture from '../mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'

const completedReference = {
  ...completedReferenceFixture,
  referenceAnalysisId: '00000000-0000-4000-8000-000000000001',
  sourceId: '00000000-0000-4000-8000-000000000002',
}

for (const enteredTitle of ['', '직접 입력한 레퍼런스']) {
  test(`uses ${enteredTitle ? 'the manually entered title' : 'the original source title when omitted'} in project history`, async ({ page }) => {
    const sourceTitle = '원본 캡션 첫 줄'
    const expectedTitle = enteredTitle || sourceTitle
    let created = false
    let metadataResolved = false
    let statusRequests = 0
    const status = () => ({
      ...completedReference,
      title: enteredTitle || (metadataResolved ? sourceTitle : null),
      status: 'ANALYZING',
      result: null,
    })
    await page.route('**/api/v1/reference-categories**', (route) => route.fulfill({ json: [] }))
    await page.route('https://www.youtube.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>embed</title>' }))
    await page.route((url) => url.pathname === '/api/v1/reference-analyses', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
      expect(route.request().postDataJSON().title).toBe(enteredTitle || null)
      created = true
      await route.fulfill({ status: 202, json: { ...status(), status: 'QUEUED', durationSec: null } })
    })
    await page.route((url) => url.pathname === `/api/v1/reference-analyses/${completedReference.referenceAnalysisId}`, async (route) => {
      statusRequests += 1
      metadataResolved = statusRequests >= 2
      await route.fulfill({ json: status() })
    })
    await page.route('**/api/v1/history**', (route) => route.fulfill({ json: {
      items: created ? [{
        itemType: 'REFERENCE', itemId: completedReference.referenceAnalysisId,
        status: 'ANALYZING', occurredAt: completedReference.createdAt,
        project: null, common: null,
        reference: {
          referenceAnalysisId: completedReference.referenceAnalysisId,
          sourceId: completedReference.sourceId,
          title: status().title, memo: null, platform: completedReference.platform,
          platformVideoId: completedReference.platformVideoId,
          status: 'ANALYZING', failure: null, createdAt: completedReference.createdAt,
          updatedAt: completedReference.updatedAt, categoryIds: [], thumbnailUrl: null,
        },
      }] : [],
      page: 0, size: 20, totalElements: created ? 1 : 0,
      totalPages: created ? 1 : 0, hasPrevious: false, hasNext: false,
    } }))

    await page.goto('/')
    await page.getByRole('button', { name: '레퍼런스 분석', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '레퍼런스 분석' })
    await dialog.getByLabel('레퍼런스 URL').fill('https://www.youtube.com/shorts/title-smoke')
    await dialog.getByRole('button', { name: '추가 정보 - 제목, 카테고리, 메모' }).click()
    await expect(dialog.getByText('비워두면 원본 제목·설명의 첫 줄을 사용해요. 직접 입력한 제목이 우선해요.')).toBeVisible()
    if (enteredTitle) await dialog.getByPlaceholder('레퍼런스 이름').fill(enteredTitle)
    await dialog.getByRole('button', { name: '레퍼런스 분석', exact: true }).click()
    await expect(page).toHaveURL(`/reference?referenceAnalysisId=${completedReference.referenceAnalysisId}`)
    await expect.poll(() => metadataResolved).toBe(true)
    await page.getByRole('link', { name: '내 프로젝트 보기', exact: true }).click()
    await expect(page.getByRole('heading', { name: expectedTitle, exact: true })).toBeVisible()
    if (enteredTitle) await expect(page.getByRole('heading', { name: sourceTitle, exact: true })).toHaveCount(0)
  })
}

for (const [platform, sourceUrl] of [
  ['YouTube', 'https://www.youtube.com/shorts/e2e-input-test'],
  ['TikTok', 'https://www.tiktok.com/@creator/video/1234567890123456789'],
]) {
  test(`starts a ${platform} reference analysis from the home submission modal`, async ({ page }) => {
    await page.goto('/')
    if (platform === 'TikTok') {
      await expect(page.getByRole('link', { name: 'TikTok Shorts' })).toHaveAttribute('href', 'https://www.tiktok.com')
      await expect(page.getByText('일시 중단', { exact: true })).toHaveCount(0)
    }
    await page.getByRole('button', { name: '레퍼런스 분석', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '레퍼런스 분석' })
    const urlInput = dialog.getByLabel('레퍼런스 URL')
    const startButton = dialog.getByRole('button', { name: '레퍼런스 분석', exact: true })
    await expect(urlInput).toBeEnabled()
    await expect(startButton).toBeEnabled()
    await page.waitForLoadState('networkidle')
    await expect(urlInput).toHaveAttribute('placeholder', 'YouTube Shorts, Instagram Reels, TikTok URL')
    await urlInput.fill(sourceUrl)
    await expect(urlInput).toHaveValue(sourceUrl)
    const requestPromise = page.waitForRequest((request) => request.method() === 'POST'
      && new URL(request.url()).pathname === '/api/v1/reference-analyses')
    await startButton.click()
    const request = await requestPromise
    expect(request.postDataJSON()).toMatchObject({ sourceUrl })

    await expect(page).toHaveURL(/\/reference\?referenceAnalysisId=/, { timeout: 30_000 })
    await expect(page.getByTestId('reference-analysis-results')).toBeVisible()
  })
}

test('shows Beta exhaustion guidance when the server denies a new analysis', async ({ page }) => {
  await page.route(url => url.pathname === '/api/v1/user/plan', async (route) => {
    const request = route.request()
    await route.continue({ headers: { ...request.headers(), 'x-e2e-plan-scenario': 'beta-exhausted' } })
  })
  await page.route((url) => url.pathname === '/api/v1/reference-analyses', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    await route.fulfill({ status: 402, contentType: 'application/json', body: JSON.stringify({ code: 'PLAN001', message: 'Beta trial exhausted' }) })
  })

  await page.goto('/')
  await page.getByRole('button', { name: '레퍼런스 분석', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '레퍼런스 분석' })
  await dialog.getByLabel('레퍼런스 URL').fill('https://www.youtube.com/shorts/e2e-beta-exhausted')
  await dialog.getByRole('button', { name: '레퍼런스 분석', exact: true }).click()

  await expect(dialog.getByRole('alert')).toContainText('Beta 체험을 모두 사용했어요')
  await expect(dialog.getByRole('link', { name: '요금제 확인' })).toHaveAttribute('href', '/pricing')
  await expect(dialog.getByRole('alert')).not.toContainText('PLAN001')
})
