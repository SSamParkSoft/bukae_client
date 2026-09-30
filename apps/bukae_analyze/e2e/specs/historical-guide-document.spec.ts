import { expect, test } from '@playwright/test'

test('opens the historical guide PDF document from a GET artifact', async ({ page }) => {
  const artifactPath = '/api/v1/projects/e2e-generation-completed/generations/e2e-generation-request-completed/artifacts/SCRIPT_MD'
  let artifactMethod: string | null = null
  await page.route(`**${artifactPath}`, async (route) => {
    artifactMethod = route.request().method()
    await route.fulfill({
      status: 200,
      contentType: 'text/markdown; charset=utf-8',
      body: '# 보관된 촬영 문서\n\n완료 프로젝트의 스크립트입니다.',
    })
  })
  await page.goto('/shooting-guide?projectId=e2e-generation-completed&generationRequestId=e2e-generation-request-completed&mode=history')
  const download = page.getByRole('button', { name: 'PDF 다운로드' })
  await expect(download).toBeEnabled()
  const documentPromise = page.waitForEvent('popup')
  await download.click()
  const document = await documentPromise
  await expect(document.getByRole('heading', { name: '보관된 촬영 문서' })).toBeVisible()
  await expect(document.getByText('완료 프로젝트의 스크립트입니다.')).toBeVisible()
  expect(artifactMethod).toBe('GET')
})
