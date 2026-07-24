import { expect, test } from '@playwright/test'

test('starts analysis from benchmark URL input', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('button', { name: '확인했어요' }).click()

  const urlInput = page.getByLabel('레퍼런스 숏폼 URL')
  const startButton = page.getByRole('button', { name: '분석 시작' })
  await expect(urlInput).toBeEnabled()
  await expect(startButton).toBeEnabled()
  await page.waitForLoadState('networkidle')
  await urlInput.fill('https://www.youtube.com/shorts/e2e-input-test')
  await expect(urlInput).toHaveValue('https://www.youtube.com/shorts/e2e-input-test')
  await startButton.click()

  await expect(page).toHaveURL(/\/analysis\?projectId=/, { timeout: 30_000 })
  await expect(page.getByRole('heading', { name: 'AI 분석' })).toBeVisible()
  await expect(page.getByText('Thumbnail 분석')).toBeVisible()
})

test('shows the shared credit purchase dialog before analysis starts', async ({ page }) => {
  await page.route('**/api/v1/user/credit/balance', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ balance: 0, planName: 'Beta' }),
    })
  })

  await page.goto('/')
  await page.getByRole('button', { name: '확인했어요' }).click()
  await page.getByLabel('레퍼런스 숏폼 URL').fill('https://www.youtube.com/shorts/e2e-no-credit')
  await page.getByRole('button', { name: '분석 시작' }).click()

  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByText('Plan Your Shorts')).toBeVisible()
  await expect(page.getByLabel('레퍼런스 숏폼 URL')).toBeVisible()
  const dialog = page.getByRole('dialog', { name: '크레딧이 부족해요' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: '다시 시도' })).toHaveCount(0)
  await expect(dialog.getByRole('link', { name: '크레딧 구매하기' })).toHaveAttribute('href', '/pricing')
})
