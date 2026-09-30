import { expect, test } from '@playwright/test'

test('redirects retired setup execution to project history', async ({ page }) => {
  await page.goto('/planning-setup?projectId=e2e-planning-setup-active')
  await expect(page).toHaveURL(/\/projects$/)
})
