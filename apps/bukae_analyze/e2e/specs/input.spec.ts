import { expect, test } from '@playwright/test'

test('starts a reference analysis from the home submission modal', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '레퍼런스 분석', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '레퍼런스 분석' })
  const urlInput = dialog.getByLabel('레퍼런스 URL')
  const startButton = dialog.getByRole('button', { name: '레퍼런스 분석', exact: true })
  await expect(urlInput).toBeEnabled()
  await expect(startButton).toBeEnabled()
  await page.waitForLoadState('networkidle')
  await urlInput.fill('https://www.youtube.com/shorts/e2e-input-test')
  await expect(urlInput).toHaveValue('https://www.youtube.com/shorts/e2e-input-test')
  await startButton.click()

  await expect(page).toHaveURL(/\/reference\?referenceAnalysisId=/, { timeout: 30_000 })
  await expect(page.getByTestId('reference-analysis-results')).toBeVisible()
})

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
