import { expect, test } from '@playwright/test'

test('renders completed shooting guide fixture', async ({ page }) => {
  await page.goto('/shooting-guide?projectId=e2e-generation-completed&generationRequestId=e2e-generation-request-completed')

  await expect(page.getByRole('heading', { name: '촬영가이드 & 스크립트' })).toBeVisible()
  await expect(page.getByText(/Scene 1|첫 장면/)).toBeVisible()
})
