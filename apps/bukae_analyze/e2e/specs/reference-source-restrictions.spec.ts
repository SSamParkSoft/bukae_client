import { devices, expect, test } from '@playwright/test'
import failedFixture from '../mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-failed.json'

const restrictedFailures = [
  { code: 'SOURCE_AGE_RESTRICTED', message: '연령 제한이 있는 영상은 분석할 수 없습니다. 다른 영상 링크를 입력해 주세요.' },
  { code: 'SOURCE_ACCESS_RESTRICTED', message: '원본 플랫폼에서 접근이 제한된 영상입니다. 공개된 다른 영상 링크를 입력해 주세요.' },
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
        await page.route(`**/api/v1/reference-analyses/${failedFixture.referenceAnalysisId}`, (route) => route.fulfill({
          json: { ...failedFixture, failure: { code: failure.code, message: 'RAW_PROVIDER_SECRET', retryable: false } },
        }))
        await page.goto(`/reference?referenceAnalysisId=${failedFixture.referenceAnalysisId}`)
        await expect(page.getByRole('alert').filter({ hasText: failure.message })).toBeVisible()
        await expect(page.getByText('RAW_PROVIDER_SECRET', { exact: false })).toHaveCount(0)
        if (mobile) await expect(page.getByRole('heading', { name: '분석을 완료하지 못했어요' })).toBeVisible()
        else await expect(page.getByRole('button', { name: '레퍼런스 분석', exact: true })).toBeVisible()
      } finally {
        await context.close()
      }
    })
  }
}
