import { devices, expect, test } from '@playwright/test'
import failedFixture from '../mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-failed.json'

const restrictedFailures = [
  { code: 'SOURCE_AGE_RESTRICTED', title: '연령 제한이 있는 영상이에요' },
  { code: 'SOURCE_ACCESS_RESTRICTED', title: '원본 영상에 접근할 수 없어요' },
]

for (const mobile of [false, true]) {
  for (const failure of restrictedFailures) {
    test(`${mobile ? 'mobile' : 'desktop'} renders ${failure.code} with frontend copy`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        ...(mobile ? devices['Pixel 7'] : devices['Desktop Chrome']),
        storageState: 'e2e/.auth/user.json',
      })
      const page = await context.newPage()
      try {
        await page.route((url) => url.pathname === `/api/v1/reference-analyses/${failedFixture.referenceAnalysisId}`, (route) => route.fulfill({
          json: { ...failedFixture, failure: { code: failure.code, message: 'RAW_PROVIDER_SECRET', retryable: false } },
        }))
        await page.goto(`/reference?referenceAnalysisId=${failedFixture.referenceAnalysisId}`)
        await expect(page.getByRole('heading', { name: failure.title })).toBeVisible()
        await expect(page.getByText('RAW_PROVIDER_SECRET', { exact: false })).toHaveCount(0)
        await expect(page.getByRole('button', { name: '다시 분석하기', exact: true })).toHaveCount(0)
        await expect(page.getByRole('link', { name: '목록으로', exact: true })).toBeVisible()
      } finally {
        await context.close()
      }
    })
  }
}
