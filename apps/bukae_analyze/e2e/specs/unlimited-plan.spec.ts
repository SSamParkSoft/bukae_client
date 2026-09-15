import { expect, test } from '@playwright/test'
import completedIdeation from '../mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import completedAnalysis from '../mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'

function sourceAnalysis(source: typeof completedIdeation.sources[number]) {
  const analysis = structuredClone(completedAnalysis)
  analysis.referenceAnalysisId = source.referenceAnalysisId
  analysis.sourceId = source.sourceId
  analysis.sourceUrl = source.sourceUrl
  analysis.platform = source.platform
  analysis.platformVideoId = source.platformVideoId ?? `${source.sourceId}-video`
  analysis.promptAvailable = true
  analysis.reportAvailable = true
  for (const stage of analysis.result.frameworkStages) {
    for (const evidence of stage.videoEvidence) evidence.referenceAnalysisId = source.referenceAnalysisId
  }
  return analysis
}

test('pricing shows the unlimited monthly catalog price', async ({ page }) => {
  await page.route('**/api/v1/user/plan', async (route) => {
    const request = route.request()
    await route.continue({ headers: { ...request.headers(), 'x-e2e-plan-scenario': 'checkout-beta' } })
  })

  await page.goto('/pricing')

  await expect(page.getByText('15,900원 / 월')).toBeVisible()
})

test('a past Pro ideation stays usable and records the actual prompt copy', async ({ page, baseURL }) => {
  if (!baseURL) throw new Error('Playwright baseURL is required for clipboard permissions')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL })
  const ideation = { ...completedIdeation, promptAvailable: true, reportAvailable: true }
  const ideationId = ideation.referenceIdeationId
  const artifactRequests: Array<{ body: unknown; key: string | undefined }> = []

  await page.route('**/api/v1/user/plan', async (route) => {
    const request = route.request()
    await route.continue({ headers: { ...request.headers(), 'x-e2e-plan-scenario': 'beta-exhausted' } })
  })
  await page.route(`**/api/v1/reference-ideations/${ideationId}/artifacts/use`, async (route) => {
    artifactRequests.push({ body: route.request().postDataJSON(), key: route.request().headers()['idempotency-key'] })
    await route.fulfill({ json: { commonAnalysisId: ideationId, artifactType: 'PROMPT', allowed: true } })
  })
  await page.route(`**/api/v1/reference-ideations/${ideationId}`, async (route) => {
    await route.fulfill({ json: ideation })
  })
  for (const source of ideation.sources) {
    await page.route(`**/api/v1/reference-analyses/${source.referenceAnalysisId}`, async (route) => {
      await route.fulfill({ json: sourceAnalysis(source) })
    })
  }

  await page.goto(`/reference?referenceIdeationId=${ideationId}`)
  await expect(page.getByText('프롬프트를 확인하고 복사합니다.')).toBeVisible()
  await expect(page.getByText('PDF를 생성하고 다운로드합니다.')).toBeVisible()
  await page.getByRole('button', { name: '프롬프트 만들기' }).click()
  const promptDialog = page.getByRole('dialog', { name: '프롬프트 만들기' })
  await expect(promptDialog).toBeVisible()
  expect(artifactRequests).toEqual([])
  await promptDialog.getByRole('button', { name: '복사하기' }).click()
  await expect.poll(() => artifactRequests.length).toBe(1)
  expect(artifactRequests[0]?.body).toEqual({ artifactType: 'PROMPT' })
  expect(artifactRequests[0]?.key).toBeTruthy()
  await expect(promptDialog.getByRole('button', { name: '복사 완료' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).not.toBe('')
})
