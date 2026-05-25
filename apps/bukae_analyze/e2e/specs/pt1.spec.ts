import { expect, test } from '@playwright/test'

test('renders PT1 planning questions', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('bukae_analyze:workflow-step:e2e-pt1-active', 'planning')
  })
  await page.goto('/ai-planning?projectId=e2e-pt1-active')

  await expect(page.getByRole('heading', { name: 'AI 기획' })).toBeVisible()
  await expect(page.getByText('이 콘텐츠를 가장 먼저 설득하고 싶은 사람은 누구인가요?')).toBeVisible()
  await expect(page.getByText('시청자가 믿을 수 있도록 보여줄 수 있는 결과나 근거가 있나요?')).toBeVisible()
})
