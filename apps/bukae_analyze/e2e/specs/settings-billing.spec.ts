import { expect, test } from '@playwright/test'

test('desktop settings exposes account, credit, and billing read-only flows', async ({ page, baseURL }) => {
  if (!baseURL) throw new Error('Playwright baseURL is required for clipboard permissions')

  const runtimeErrors: string[] = []
  page.on('pageerror', (error) => runtimeErrors.push(error.message))
  page.on('console', (message) => {
    const location = message.location().url
    const isExpectedLocalAnalytics404 = /\/_vercel\/(?:insights|speed-insights)\//.test(location)
    if (message.type() === 'error' && !isExpectedLocalAnalytics404) {
      runtimeErrors.push(`${message.text()} ${location}`.trim())
    }
  })

  await page.setViewportSize({ width: 1024, height: 768 })
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: baseURL,
  })
  await page.goto('/projects')
  await expect(page.getByRole('heading', { name: '내 프로젝트' })).toBeVisible()

  await page.getByRole('button', { name: /E2E Tester/ }).hover()
  await page.getByRole('button', { name: '설정' }).click()
  const dialog = page.getByRole('dialog', { name: '설정' })
  await expect(dialog).toBeVisible()
  const dialogBox = await dialog.boundingBox()
  expect(Math.round(dialogBox?.width ?? 0)).toBe(720)
  expect(Math.round(dialogBox?.height ?? 0)).toBe(600)
  const sidebarBox = await dialog.locator('aside').boundingBox()
  expect(Math.round(sidebarBox?.width ?? 0)).toBe(180)
  await expect(dialog.getByRole('tab')).toHaveCount(3)
  await expect(dialog.getByText('Google 계정으로 로그인됨')).toBeVisible()

  await dialog.getByRole('tab', { name: '결제 및 청구' }).click()
  const transactionRows = dialog.locator('button[aria-label*="원"]')
  await expect(transactionRows.first()).toHaveAttribute('aria-label', /Pro 6개월.*41,400원.*결제 완료/)
  const manualRow = dialog.getByRole('button', { name: /Pro 6개월.*41,400원.*결제 완료/ })
  await expect(manualRow).toBeVisible()
  await manualRow.click()
  await expect(dialog.getByRole('definition').filter({ hasText: '41,400원' }).first()).toBeVisible()
  await expect(dialog.getByText('법적 영수증이 아닙니다')).toBeVisible()
  await expect(dialog.getByRole('link', { name: 'PG 영수증 보기' })).toHaveCount(0)
  await dialog.getByRole('button', { name: '뒤로' }).click()

  const pgRow = dialog.getByRole('button', { name: /Pro 월간.*13,800원.*결제 완료/ })
  await expect(pgRow).toBeVisible()
  await pgRow.click()
  const receiptLink = dialog.getByRole('link', { name: 'PG 영수증 보기' })
  await expect(receiptLink).toHaveAttribute('href', 'https://receipt.example.test/pg-transaction')
  await expect(receiptLink).toHaveAttribute('target', '_blank')
  await expect(receiptLink).toHaveAttribute('rel', 'noopener noreferrer')
  await dialog.getByRole('button', { name: '영수증 링크 복사' }).click()
  await expect(dialog.getByRole('status')).toContainText('영수증 링크를 복사했습니다')

  const scrollPane = dialog.locator('div.min-w-0.flex-1.overflow-y-auto')
  await expect(scrollPane).toHaveCount(1)
  await expect.poll(async () => scrollPane.evaluate((element) => getComputedStyle(element).overflowY)).toBe('auto')
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false)

  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: '설정' })).toBeFocused()
  expect(runtimeErrors).toEqual([])
})

test('my-page preserves page query when redirecting to projects', async ({ page }) => {
  await page.goto('/my-page?page=2')
  await expect(page).toHaveURL(/\/projects\?page=2$/)
})
