import { expect, test } from '@playwright/test'

test('renders completed analysis fixture', async ({ page }) => {
  await page.goto('/analysis?projectId=e2e-analysis-completed')

  await expect(page.getByRole('heading', { name: 'AI 분석' })).toBeVisible()
  await expect(page.getByText('Thumbnail 분석')).toBeVisible()
  await expect(page.getByText('Hook 분석')).toBeVisible()
})

test('renders failed analysis fixture', async ({ page }) => {
  await page.goto('/analysis?projectId=e2e-analysis-failed')

  await expect(page.getByRole('heading', { name: '분석에 실패했습니다' })).toBeVisible()
})
