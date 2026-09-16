import { expect, test } from '@playwright/test'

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
  await page.route('**/api/v1/user/plan', async (route) => {
    const request = route.request()
    await route.continue({ headers: { ...request.headers(), 'x-e2e-plan-scenario': 'beta-exhausted' } })
  })
  await page.route('**/api/v1/reference-analyses', async (route) => {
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
