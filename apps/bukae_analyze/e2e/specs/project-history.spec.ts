import { expect, test } from '@playwright/test'

test('filters project history by platform and sorts without losing the URL contract', async ({ page }) => {
  await page.goto('/projects?sort=NEWEST&page=2')

  await expect(page.getByRole('button', { name: '전체' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('2026.08.02 만료 · D-7')).toHaveClass(/text-red-300/)
  await expect(page.getByText('기존 E2E 프로젝트')).toBeVisible()

  await page.getByRole('button', { name: 'YouTube Shorts' }).click()
  await expect.poll(() => new URL(page.url()).searchParams.get('platform')).toBe('YOUTUBE')
  await expect.poll(() => new URL(page.url()).searchParams.get('sort')).toBe('NEWEST')
  await expect.poll(() => new URL(page.url()).searchParams.get('page')).toBe('1')
  await expect(page.getByRole('button', { name: 'YouTube Shorts' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('완료 E2E 프로젝트')).toBeVisible()
  await expect(page.getByText('Instagram E2E 프로젝트')).toHaveCount(0)
  await expect(page.getByText('기존 E2E 프로젝트')).toHaveCount(0)

  await page.getByRole('combobox', { name: '프로젝트 정렬' }).selectOption('OLDEST')
  await expect.poll(() => new URL(page.url()).searchParams.get('platform')).toBe('YOUTUBE')
  await expect.poll(() => new URL(page.url()).searchParams.get('sort')).toBe('OLDEST')
  await expect.poll(() => new URL(page.url()).searchParams.get('page')).toBe('1')
})

test('redirects expired shooting-guide access and removes only the notice parameter', async ({ page }) => {
  await page.goto('/shooting-guide?projectId=e2e-generation-expired&generationRequestId=e2e-generation-request-expired')

  await expect(page).toHaveURL(/\/projects$/)
  await expect(page.getByText('보관기간이 만료되어 삭제된 프로젝트입니다', { exact: true })).toBeVisible()
})
