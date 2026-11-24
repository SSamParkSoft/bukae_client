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
  await page.route(url => url.pathname === '/api/v1/user/plan', async (route) => {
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

  await page.route(url => url.pathname === '/api/v1/user/plan', async (route) => {
    const request = route.request()
    await route.continue({ headers: { ...request.headers(), 'x-e2e-plan-scenario': 'beta-exhausted' } })
  })
  await page.route(`**/api/v1/reference-ideations/${ideationId}/artifacts/use`, async (route) => {
    artifactRequests.push({ body: route.request().postDataJSON(), key: route.request().headers()['idempotency-key'] })
    await route.fulfill({ json: { commonAnalysisId: ideationId, artifactType: 'PROMPT', allowed: true } })
  })
  await page.route((url) => url.pathname === `/api/v1/reference-ideations/${ideationId}`, async (route) => {
    await route.fulfill({ json: ideation })
  })
  for (const source of ideation.sources) {
    await page.route((url) => url.pathname === `/api/v1/reference-analyses/${source.referenceAnalysisId}`, async (route) => {
      await route.fulfill({ json: sourceAnalysis(source) })
    })
  }

  await page.goto(`/reference?referenceIdeationId=${ideationId}`)
  await expect(page.getByText('프롬프트를 확인하고 복사합니다.')).toBeVisible()
  await expect(page.getByText('PDF를 생성하고 다운로드합니다.')).toBeVisible()
  await page.getByRole('button', { name: '프롬프트 만들기' }).click()
  const promptDialog = page.getByRole('dialog', { name: '프롬프트 만들기' })
  await expect(promptDialog).toBeVisible()
  const displayedPrompt = await promptDialog.locator('pre').innerText()
  expect(displayedPrompt).toContain('# BUKAE 기획 인사이트 기반 영상 기획')
  expect(displayedPrompt).toContain('라디오 버튼')
  expect(displayedPrompt).toContain('A-T1')
  expect(displayedPrompt).toContain('B-T1')
  expect(displayedPrompt).not.toContain('준비되셨을까요?')
  for (const idea of ideation.result.ideas) expect(displayedPrompt).toContain(idea.title)
  expect(artifactRequests).toEqual([])
  await promptDialog.getByRole('button', { name: '복사하기' }).click()
  await expect.poll(() => artifactRequests.length).toBe(1)
  expect(artifactRequests[0]?.body).toEqual({ artifactType: 'PROMPT' })
  expect(artifactRequests[0]?.key).toBeTruthy()
  await expect(promptDialog.getByRole('button', { name: '복사 완료' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(displayedPrompt)
})

test('an individual project displays and copies the shared planning guide with its evidence', async ({ page, baseURL }) => {
  if (!baseURL) throw new Error('Playwright baseURL is required for clipboard permissions')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL })
  const analysis = { ...completedAnalysis, promptAvailable: true, reportAvailable: true }
  const analysisId = analysis.referenceAnalysisId
  const artifactRequests: unknown[] = []
  await page.route((url) => url.pathname === `/api/v1/reference-analyses/${analysisId}`, async (route) => {
    await route.fulfill({ json: analysis })
  })
  await page.route(`**/api/v1/reference-analyses/${analysisId}/planning-guide`, (route) => route.fulfill({
    json: { version: 'reference-analysis-planning-guide.v1', instructions: '# BUKAE 레퍼런스 기반 영상 기획\n라디오 버튼으로 다음 기획을 선택하세요.' },
  }))
  await page.route(`**/api/v1/reference-analyses/${analysisId}/artifacts/use`, async (route) => {
    artifactRequests.push(route.request().postDataJSON())
    await route.fulfill({ json: { referenceAnalysisId: analysisId, artifactType: 'PROMPT', allowed: true } })
  })

  await page.goto(`/reference?referenceAnalysisId=${analysisId}`)
  await page.getByRole('button', { name: '프롬프트 만들기', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '프롬프트 만들기' })
  await expect(dialog).toBeVisible()
  const displayedPrompt = await dialog.locator('pre').innerText()
  expect(displayedPrompt).toContain('# BUKAE 레퍼런스 기반 영상 기획')
  expect(displayedPrompt).toContain('라디오 버튼')
  expect(displayedPrompt).toContain('transcriptSegmentIds')
  expect(displayedPrompt).toContain(analysis.result.videoSummary.content)
  expect(displayedPrompt).toContain(analysis.result.transcriptSegments[0]!.text)
  expect(displayedPrompt).not.toContain('준비되셨을까요?')
  expect(artifactRequests).toEqual([])
  await dialog.getByRole('button', { name: '복사하기', exact: true }).click()
  await expect(dialog.getByRole('button', { name: '복사 완료', exact: true })).toBeVisible()
  expect(artifactRequests).toEqual([{ artifactType: 'PROMPT' }])
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(displayedPrompt)
})

for (const resource of ['analysis', 'ideation'] as const) {
  for (const width of [1280, 390]) {
    test(`Pro feature dialogs guide locked ${resource} actions at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      const artifactRequests: string[] = []
      await page.route(url => url.pathname === '/api/v1/user/plan', async (route) => {
        await route.continue({ headers: { ...route.request().headers(), 'x-e2e-plan-scenario': 'beta-exhausted' } })
      })
      await page.route('**/artifacts/use', async (route) => {
        artifactRequests.push(route.request().url())
        await route.fulfill({ status: 403, json: { code: 'PLAN002', message: 'Pro required' } })
      })

      if (resource === 'analysis') {
        const analysis = { ...completedAnalysis, promptAvailable: false, reportAvailable: false }
        await page.route((url) => url.pathname === `/api/v1/reference-analyses/${analysis.referenceAnalysisId}`, async (route) => {
          await route.fulfill({ json: analysis })
        })
        await page.goto(`/reference?referenceAnalysisId=${analysis.referenceAnalysisId}`)
      } else {
        const ideation = { ...completedIdeation, promptAvailable: false, reportAvailable: false }
        await page.route((url) => url.pathname === `/api/v1/reference-ideations/${ideation.referenceIdeationId}`, async (route) => {
          await route.fulfill({ json: ideation })
        })
        for (const source of ideation.sources) {
          await page.route((url) => url.pathname === `/api/v1/reference-analyses/${source.referenceAnalysisId}`, async (route) => {
            await route.fulfill({ json: sourceAnalysis(source) })
          })
        }
        await page.goto(`/reference?referenceIdeationId=${ideation.referenceIdeationId}`)
      }

      for (const [action, buttonName] of [
        ['prompt', '프롬프트 만들기'],
        ['report', '레퍼런스 리포트 생성하기'],
      ] as const) {
        const trigger = page.getByRole('button', { name: buttonName, exact: true })
        await trigger.click()
        const dialog = page.getByRole('dialog').filter({ has: page.getByRole('link', { name: '요금제 확인' }) })
        await expect(dialog).toBeVisible()
        await expect(dialog.getByRole('heading', { name: 'Pro 구독이 필요한 기능이에요' })).toBeVisible()
        await expect(dialog.getByText('Pro 구독이 필요한 기능이에요')).toBeVisible()
        await expect(dialog.getByRole('link', { name: '요금제 확인' })).toHaveAttribute('href', '/pricing')
        if (action === 'prompt') await page.keyboard.press('Escape')
        else await dialog.getByRole('button', { name: '닫기', exact: true }).click()
        await expect(dialog).toHaveCount(0)
        await expect(trigger).toBeFocused()
      }
      expect(artifactRequests).toEqual([])
    })
  }
}
