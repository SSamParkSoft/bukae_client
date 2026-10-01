import { expect, test } from '@playwright/test'

test('renders completed shooting guide fixture', async ({ page }) => {
  await page.goto('/shooting-guide?projectId=e2e-generation-completed&generationRequestId=e2e-generation-request-completed')

  await expect(page.getByRole('button', { name: 'PDF 다운로드' })).toBeEnabled()
  await expect(page.getByText(/Scene 1|첫 장면/)).toBeVisible()
})

test('keeps the reference carousel usable when one capture URL fails', async ({ page }) => {
  await page.goto('/shooting-guide?projectId=e2e-generation-completed&generationRequestId=e2e-generation-request-completed')

  const referenceImage = page.locator('img[alt*="레퍼런스 캡쳐"]').first()
  await expect(referenceImage).toBeVisible()
  await page.getByRole('button', { name: '다음 레퍼런스 캡쳐' }).first().click()
  const nextImage = page.locator('img[alt*="레퍼런스 캡쳐"]').first()
  await expect(nextImage).toBeVisible()
  await nextImage.dispatchEvent('error')
  await expect(page.getByRole('img', { name: '레퍼런스 이미지를 불러오지 못했습니다' }).first()).toBeVisible()
  await expect(page.getByText('두 번째 장면 - 과정 증명')).toBeVisible()
})
