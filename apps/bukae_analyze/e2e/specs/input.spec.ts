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
