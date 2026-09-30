import { expect, test } from '@playwright/test'

test('retired entrypoints redirect without project execution requests', async ({ page }) => {
  const executionPosts: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && /\/api\/v1\/projects(?:\/|$|\?)/.test(request.url())) {
      executionPosts.push(request.url())
    }
  })
  for (const path of [
    '/analysis?handoff=old-handoff',
    '/planning-setup?projectId=old-project',
    '/ai-planning?projectId=old-project&mode=chatbot',
    '/shooting-guide?projectId=old-project&briefVersionId=old-brief',
  ]) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/projects$/)
  }
  expect(executionPosts).toEqual([])
})

test('historical completed guide stays read-only with PDF and no generation POST', async ({ page }) => {
  const executionPosts: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && /\/api\/v1\/projects(?:\/|$|\?)/.test(request.url())) executionPosts.push(request.url())
  })
  await page.goto('/shooting-guide?projectId=e2e-generation-completed&generationRequestId=e2e-generation-request-completed&mode=history')
  await expect(page.getByText(/Scene 1|첫 장면/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'PDF 다운로드' })).toBeEnabled()
  await expect(page.getByRole('button', { name: /스크립트 수정|수정하기/ })).toHaveCount(0)
  expect(executionPosts).toEqual([])
})
