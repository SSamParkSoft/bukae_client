import { expect, test } from '@playwright/test'
import commonResponse from '../mock-api/src/fixtures/reference-common-public-v3/get-response-completed.json'
import commonEmbeds from '../mock-api/src/fixtures/reference-common-public-v3/get-response-completed-selected-references.json'
import historyItem from '../mock-api/src/fixtures/reference-common-public-v3/history-common-item-completed-selected-references.json'
import ideation from '../mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'

const oldThumbnail = 'https://storage.test/obsolete.jpg'

test.beforeEach(async ({ page }) => {
  await page.route('https://storage.test/**', () => { throw new Error('Stored thumbnail requested') })
  await page.route(/https:\/\/(www\.)?(youtube|instagram|tiktok)\.com\/.*/, (route) => route.fulfill({ contentType: 'text/html', body: '<p>Local platform player</p>' }))
  await page.route('**/api/v1/reference-categories**', (route) => route.fulfill({ json: [] }))
})

for (const thumbnailState of ['old', 'null', 'empty'] as const) {
  test(`keeps Common source slots and embeds with ${thumbnailState} thumbnail metadata`, async ({ page }) => {
    const thumbnailMosaic = thumbnailState === 'empty' ? [] : historyItem.common.selectedReferences.map((source) => ({ sourceId: source.sourceId, platform: source.platform, thumbnailUrl: thumbnailState === 'old' ? oldThumbnail : null }))
    const item = { ...historyItem, common: { ...historyItem.common, thumbnailMosaic } }
    await page.route('**/api/v1/history?**', (route) => route.fulfill({ json: { items: [item], page: 0, size: 20, totalElements: 1, totalPages: 1, hasPrevious: false, hasNext: false } }))
    await page.goto('/projects')
    const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: '공통 분석', exact: true }) })
    await expect(card).toBeVisible()
    await expect(card.locator('iframe')).toHaveCount(1)
    await expect(card.locator('img')).toHaveCount(0)
    await expect(card.getByText('불러오는 중')).toBeVisible()
    await page.route('**/api/v1/history/common/**', (route) => route.fulfill({ json: { ...commonResponse, thumbnailMosaic, selectedReferences: commonEmbeds.selectedReferences } }))
    await page.goto(`/reference?commonAnalysisId=${commonResponse.commonAnalysisId}`)
    const previews = page.getByRole('region', { name: '기획 인사이트 레퍼런스 미리보기' })
    await expect(previews.locator('iframe')).toHaveCount(2)
    await expect(previews.locator('img')).toHaveCount(0)
    await previews.locator('iframe').first().dispatchEvent('error')
    await expect(previews.getByText('Instagram 미리보기 없음')).toBeVisible()
    await expect(previews.locator('img')).toHaveCount(0)
  })
}

test('ideation ignores old thumbnails while source selection and error placeholders remain usable', async ({ page }) => {
  await page.route((url) => url.pathname === `/api/v1/reference-ideations/${ideation.referenceIdeationId}`, (route) => route.fulfill({ json: { ...ideation, sources: ideation.sources.map((source) => ({ ...source, thumbnailUrl: oldThumbnail })) } }))
  await page.goto(`/reference?referenceIdeationId=${ideation.referenceIdeationId}`)
  const results = page.getByTestId('reference-ideation-results')
  await expect(page.getByTitle('레퍼런스 A 영상')).toBeVisible()
  await page.getByTitle('레퍼런스 A 영상').dispatchEvent('error')
  await expect(results.getByText('영상 미리보기를 사용할 수 없습니다.')).toBeVisible()
  await expect(results.locator('img')).toHaveCount(0)
  await page.getByRole('button', { name: '레퍼런스 B 선택' }).click()
  await expect(results.getByText('영상 미리보기를 사용할 수 없습니다.')).toBeVisible()
  await expect(page.getByRole('heading', { name: '주제 전환2', exact: true })).toBeVisible()
  await expect(results.locator('img')).toHaveCount(0)
  await page.screenshot({ path: '/Users/phw/Library/Caches/bukae-agent/2026-09-28-internal-load-test/thumbnail-retirement-ideation.png', fullPage: true })
})
