import { expect, test } from '@playwright/test'

test('starts analysis from benchmark URL input', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('button', { name: '확인했어요' }).click()

  await page
    .getByLabel('레퍼런스 숏폼 URL')
    .fill('https://www.youtube.com/shorts/e2e-input-test')
  await page.getByRole('button', { name: '분석 시작' }).click()

  await expect(page).toHaveURL(/\/analysis\?projectId=/, { timeout: 15_000 })
  await expect(page.getByRole('heading', { name: 'AI 분석' })).toBeVisible()
  await expect(page.getByText('Thumbnail 분석')).toBeVisible()
})
