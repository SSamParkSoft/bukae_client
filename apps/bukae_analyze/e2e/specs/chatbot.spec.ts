import { expect, test } from '@playwright/test'

test('renders chatbot planning flow', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('bukae_analyze:workflow-step:e2e-planning-active', 'planning')
  })
  await page.goto('/ai-planning?projectId=e2e-planning-active&mode=chatbot')

  await expect(page.getByText('이 콘텐츠를 가장 먼저 설득하고 싶은 사람은 누구인가요?')).toBeVisible()
  await expect(page.getByPlaceholder(/운동을 막 시작한|입력/)).toBeVisible()
})
