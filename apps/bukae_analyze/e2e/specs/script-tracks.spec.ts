import { expect, test } from '@playwright/test'

const CURRENT_PROJECT_ID = 'e2e-script-tracks-current'
const LEGACY_PROJECT_ID = 'e2e-script-tracks-legacy'

test.describe('role-based scenes and script tracks', () => {
  test('keeps the role scene title and free-form role in Video Structure', async ({ page }) => {
    await page.goto(`/analysis?projectId=${CURRENT_PROJECT_ID}`)

    await expect(page.getByRole('heading', { name: 'AI 분석' })).toBeVisible()
    await page.getByRole('button', { name: 'Video Structure 분석' }).click()

    await expect(page.getByText('첫 결과를 보여주는 장면', { exact: true })).toBeVisible()
    await expect(page.getByText('시선을 붙잡는 도입 역할', { exact: true })).toBeVisible()
  })

  test('switches narration and screen-text tracks while keeping fixed overlays stable', async ({ page }) => {
    await page.goto(`/analysis?projectId=${CURRENT_PROJECT_ID}`)
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: '스크립트', exact: true }).click()

    await expect(page.getByRole('tab', { name: '전체 음성 스크립트' })).toBeVisible()
    await expect(page.getByText('나레이션 트랙 E2E 고유 문장', { exact: true })).toBeVisible()
    await expect(page.getByText('공유 고정자막 E2E', { exact: true })).toHaveCount(1)

    await page.getByRole('tab', { name: '화면 자막' }).click()
    await expect(page.getByText('화면 자막 트랙 E2E 고유 문장', { exact: true })).toBeVisible()
    await expect(page.getByText('나레이션 트랙 E2E 고유 문장', { exact: true })).toHaveCount(0)
    await expect(page.getByText('공유 고정자막 E2E', { exact: true })).toHaveCount(1)
  })

  test('renders timestamps as non-clickable text', async ({ page }) => {
    await page.goto(`/analysis?projectId=${CURRENT_PROJECT_ID}`)
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: '스크립트', exact: true }).click()

    const timestamp = page.getByText('00:17', { exact: true })
    await expect(timestamp).toBeVisible()
    await expect(timestamp).not.toHaveRole('button')
    await expect(timestamp).not.toHaveAttribute('href', /.+/)
    expect(await timestamp.evaluate((node) => node.closest('button, a'))).toBeNull()
  })

  test('shows unavailable for a legacy response without script tracks', async ({ page }) => {
    await page.goto(`/analysis?projectId=${LEGACY_PROJECT_ID}`)
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: '스크립트', exact: true }).click()

    await expect(page.getByText('스크립트 데이터를 사용할 수 없습니다', { exact: true })).toBeVisible()
    await expect(page.getByText('legacy scene transcript should not appear', { exact: true })).toHaveCount(0)

    await page.goto(`/planning-setup?projectId=${LEGACY_PROJECT_ID}`)
    await expect(page.getByText('독립 스크립트 데이터를 사용할 수 없어 선택할 수 없습니다.', { exact: true })).toHaveCount(2)
    await expect(page.getByRole('button', { name: /자막 활용하기/ })).toBeDisabled()
    await expect(page.getByRole('button', { name: /나레이션 활용하기/ })).toBeDisabled()
  })

  test('previews independent track text for each planning source choice', async ({ page }) => {
    const transcriptsResponse = page.waitForResponse((response) => (
      response.url().includes('/benchmark-analysis/scene-transcripts')
    ))
    await page.goto(`/planning-setup?projectId=${CURRENT_PROJECT_ID}`)
    const response = await transcriptsResponse
    expect(response.ok()).toBeTruthy()

    const subtitleCard = page.locator('article').filter({ hasText: '자막 활용하기' }).first()
    const narrationCard = page.locator('article').filter({ hasText: '나레이션 활용하기' }).first()

    await subtitleCard.getByRole('button', { name: '자세히 보기' }).click()
    await expect(subtitleCard.getByText('화면 자막 트랙 E2E 고유 문장', { exact: true })).toBeVisible()
    await expect(subtitleCard.getByText('공유 고정자막 E2E', { exact: true })).toHaveCount(1)
    await expect(subtitleCard.getByText('나레이션 트랙 E2E 고유 문장', { exact: true })).toHaveCount(0)

    await narrationCard.getByRole('button', { name: '자세히 보기' }).click()
    await expect(narrationCard.getByText('나레이션 트랙 E2E 고유 문장', { exact: true })).toBeVisible()
    await expect(narrationCard.getByText('화면 자막 트랙 E2E 고유 문장', { exact: true })).toHaveCount(0)
    await expect(narrationCard.getByText('공유 고정자막 E2E', { exact: true })).toHaveCount(1)
  })
})
