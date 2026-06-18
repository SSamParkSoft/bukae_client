import { expect, test } from '@playwright/test'

test('fills planning setup step and moves to AI planning', async ({ page }) => {
  await page.goto('/planning-setup?projectId=e2e-planning-setup-active')

  await expect(page.getByRole('heading', { name: '기획 프리세팅' })).toBeVisible()

  await expect(page.getByRole('button', { name: /나레이션 활용하기/ })).toBeVisible()
  await page.getByRole('button', { name: /자막 활용하기/ }).click()

  const nextStepButton = page.getByRole('button', { name: '다음 단계' })
  await expect(nextStepButton).toBeEnabled()
  await nextStepButton.click()

  await expect(page).toHaveURL(/\/ai-planning\?projectId=e2e-planning-setup-active/, {
    timeout: 15_000,
  })
  await expect(page.getByRole('heading', { name: 'AI 기획' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '레퍼런스 구조를 내 영상 대사로 바꾸기' })).toBeVisible({
    timeout: 15_000,
  })
  await expect(page.getByRole('heading', { name: '이 씬을 어떻게 활용할지 확인' })).toBeVisible()
})
