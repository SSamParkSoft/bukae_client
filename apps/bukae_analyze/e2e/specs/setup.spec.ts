import { expect, test } from '@playwright/test'

test('fills planning setup step and moves to AI planning', async ({ page }) => {
  await page.goto('/planning-setup?projectId=e2e-planning-active')

  await expect(page.getByRole('heading', { name: '기획 프리세팅' })).toBeVisible()

  await page.getByRole('button', { name: '홍보' }).click()
  await page.getByRole('button', { name: '선택하세요' }).click()
  await page.getByRole('option', { name: '15~30초' }).click()
  await page.getByRole('button', { name: '손/신체 일부 출연' }).click()
  await page
    .getByPlaceholder(/다이어트 식단/)
    .fill('초보자가 바로 따라할 수 있는 20초 홈트 루틴')

  const nextStepButton = page.getByRole('button', { name: '다음 단계' })
  await expect(nextStepButton).toBeEnabled()
  await nextStepButton.click()

  await expect(page).toHaveURL(/\/ai-planning\?projectId=e2e-planning-active/, {
    timeout: 15_000,
  })
  await expect(page.getByRole('heading', { name: 'AI 기획' })).toBeVisible()
})
