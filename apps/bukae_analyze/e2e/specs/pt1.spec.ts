import { expect, test } from '@playwright/test'

test('redirects retired pt1 execution to project history', async ({ page }) => {
  await page.goto('/ai-planning?projectId=e2e-pt1-active')
  await expect(page).toHaveURL(/\/projects$/)
})
