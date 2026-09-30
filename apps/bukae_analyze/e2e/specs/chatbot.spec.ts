import { expect, test } from '@playwright/test'

test('redirects retired chatbot execution to project history', async ({ page }) => {
  await page.goto('/ai-planning?projectId=e2e-planning-active&mode=chatbot')
  await expect(page).toHaveURL(/\/projects$/)
})
