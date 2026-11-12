import { expect, test } from '@playwright/test'

test('renders completed analysis fixture', async ({ page }) => {
  await page.goto('/analysis?projectId=e2e-analysis-completed')

  await expect(page.getByText('3초 만에 이해되는 핵심 약속')).toBeVisible()
  await expect(page.getByText('Thumbnail 분석')).toBeVisible()
  await expect(page.getByText('Hook 분석')).toBeVisible()
})

test('renders failed analysis fixture', async ({ page }) => {
  await page.goto('/analysis?projectId=e2e-analysis-failed')

  await expect(page.getByRole('heading', { name: '작업을 완료하지 못했어요' })).toBeVisible()
})
