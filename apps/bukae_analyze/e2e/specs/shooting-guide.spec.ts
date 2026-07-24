import { expect, test } from '@playwright/test'

test('renders completed shooting guide fixture', async ({ page }) => {
  await page.goto('/shooting-guide?projectId=e2e-generation-completed&generationRequestId=e2e-generation-request-completed')

  await expect(page.getByRole('heading', { name: '촬영가이드 & 스크립트' })).toBeVisible()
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

test('uses the shared credit purchase dialog when generation start lacks credit', async ({ page }) => {
  await page.route('**/api/v1/projects/*/generations', async (route) => {
    await route.fulfill({
      status: 402,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 'U003',
        message: '보유 크레딧이 부족합니다.',
      }),
    })
  })

  await page.goto('/shooting-guide?projectId=e2e-generation-low-credit&briefVersionId=e2e-brief-version-1')

  const dialog = page.getByRole('dialog', { name: '크레딧이 부족해요' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: '다시 시도' })).toHaveCount(0)
  await expect(dialog.getByRole('link', { name: '크레딧 구매하기' })).toHaveAttribute('href', '/pricing')

  await dialog.getByRole('button', { name: '처음으로' }).click()
  await expect(page).toHaveURL(/\/$/)
})
