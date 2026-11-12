import { expect, test } from '@playwright/test'
import completed from '../mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'

const guide = { version: 'reference-analysis-planning-guide.v1', instructions: 'E2E 공통 기획 지침 원문' }

test('planning guide fetch failure retries, then copy records use and preserves the analysis', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const id = completed.referenceAnalysisId
  let requests = 0
  let uses = 0
  await page.route((url) => url.pathname === `/api/v1/reference-analyses/${id}`, (route) => route.fulfill({ json: { ...completed, promptAvailable: true } }))
  await page.route(`**/api/v1/reference-analyses/${id}/planning-guide`, (route) => {
    requests += 1
    return requests === 1 ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: guide })
  })
  await page.route(`**/api/v1/reference-analyses/${id}/artifacts/use`, (route) => {
    uses += 1
    return route.fulfill({ json: { referenceAnalysisId: id, artifactType: 'PROMPT', allowed: true } })
  })
  await page.goto(`/reference?referenceAnalysisId=${id}`)
  await page.getByRole('button', { name: '프롬프트 만들기', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '프롬프트 만들기', exact: true })
  await expect(dialog.getByRole('alert')).toContainText('기획 지침을 준비하지 못했습니다')
  await expect(dialog.getByRole('button', { name: '복사하기' })).toHaveCount(0)
  await dialog.getByRole('button', { name: '다시 시도' }).click()
  await expect(dialog.locator('pre')).toContainText(guide.instructions)
  expect(uses).toBe(0)
  await dialog.getByRole('button', { name: '복사하기' }).click()
  await expect(dialog.getByRole('button', { name: '복사 완료' })).toBeVisible()
  expect(uses).toBe(1)
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain(guide.instructions + '\n\n## 레퍼런스 분석 자료')
  expect(JSON.parse(copied.match(/```json\n([\s\S]*?)\n```/)![1]!)).toHaveProperty('transcriptSegments')
})

test('closing a loading guide prevents its delayed response from reopening the prompt', async ({ page }) => {
  const id = completed.referenceAnalysisId
  let finish!: () => void
  const released = new Promise<void>((resolve) => { finish = resolve })
  await page.route((url) => url.pathname === `/api/v1/reference-analyses/${id}`, (route) => route.fulfill({ json: { ...completed, promptAvailable: true } }))
  await page.route(`**/api/v1/reference-analyses/${id}/planning-guide`, async (route) => {
    await released
    await route.fulfill({ json: guide })
  })
  await page.goto(`/reference?referenceAnalysisId=${id}`)
  await page.getByRole('button', { name: '프롬프트 만들기', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: '기획 지침을 불러오는 중' })).toBeVisible()
  await page.getByRole('button', { name: '프롬프트 만들기 모달 닫기' }).click()
  const completedResponse = page.waitForResponse((response) => response.url().endsWith('/planning-guide'))
  finish()
  await completedResponse
  await expect(page.getByRole('dialog', { name: '프롬프트 만들기', exact: true })).toHaveCount(0)
  await expect(page.getByText(guide.instructions, { exact: false })).toHaveCount(0)
})

test('switching analysis while a guide loads discards the old guide response', async ({ page }) => {
  const id = completed.referenceAnalysisId
  const nextId = '00000000-0000-0000-0000-000000000099'
  let finish!: () => void
  const released = new Promise<void>((resolve) => { finish = resolve })
  await page.route((url) => url.pathname === `/api/v1/reference-analyses/${id}`, (route) => route.fulfill({ json: { ...completed, promptAvailable: true } }))
  await page.route((url) => url.pathname === `/api/v1/reference-analyses/${nextId}`, (route) => route.fulfill({ json: {
    ...completed, referenceAnalysisId: nextId, promptAvailable: true,
    result: { ...completed.result, videoSummary: { ...completed.result.videoSummary, content: '다음 분석의 내용' } },
  } }))
  await page.route(`**/api/v1/reference-analyses/${id}/planning-guide`, async (route) => {
    await released
    await route.fulfill({ json: guide }).catch(() => undefined)
  })
  await page.goto(`/reference?referenceAnalysisId=${id}`)
  await page.getByRole('button', { name: '프롬프트 만들기', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: '기획 지침을 불러오는 중' })).toBeVisible()
  await page.evaluate((target) => window.history.pushState(null, '', `/reference?referenceAnalysisId=${target}`), nextId)
  await expect(page.getByText('다음 분석의 내용', { exact: true })).toBeVisible()
  finish()
  await expect(page.getByRole('dialog', { name: '프롬프트 만들기', exact: true })).toHaveCount(0)
  await expect(page.getByText(guide.instructions, { exact: false })).toHaveCount(0)
})
