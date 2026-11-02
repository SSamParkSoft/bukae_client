import { expect, test } from '@playwright/test'

test('connected apps confirms revoke through the web BFF and keeps another connection', async ({ page, request }, testInfo) => {
  test.skip(process.env.NEXT_PUBLIC_MCP_ENABLED !== 'true', 'MCP settings remain off by default')
  const runtimeErrors: string[] = []
  page.on('pageerror', (error) => runtimeErrors.push(error.message))
  await page.route('**/api/v1/me/mcp-connections', async (route) => {
    const response = await route.fetch()
    const body = await response.json()
    await route.fulfill({ response, json: {
      ...body,
      connections: body.connections.map((connection: { scopes: string[] }) => ({
        ...connection, scopes: ['reference:read', 'reference:create', 'unknown'],
      })),
    } })
  })
  await page.goto('/projects')
  const profile = page.getByRole('button', { name: /E2E Tester/ })
  await profile.hover()
  await page.getByRole('button', { name: '설정', exact: true }).click()
  const settings = page.getByRole('dialog', { name: '설정', exact: true })
  await settings.getByRole('tab', { name: '연결된 앱' }).click()
  await expect(settings.getByRole('textbox', { name: 'MCP 서버 URL' })).toHaveValue('https://mcp.bukae.co.kr/mcp')
  await expect(settings.getByText(/ChatGPT와 Claude/)).toBeVisible()
  await expect(settings.getByText(/지금 로그인.*자동으로 등록/)).toBeVisible()
  await expect(settings.getByText(/실제 앱 연동은 아직 검증 전/)).toBeVisible()
  await expect(settings.getByText(/외부 앱의 계정을 식별하지 않습니다/)).toBeVisible()
  await expect(settings.getByText(/허용한 권한에 따라 사용할 수 있는 기능이 다릅니다/)).toBeVisible()
  await settings.getByRole('button', { name: 'MCP URL 복사' }).click()
  await expect(settings.getByText(/MCP URL을 복사했습니다|복사하지 못했습니다/)).toBeVisible()
  await expect(settings.getByText('테스트 앱 A', { exact: true })).toBeVisible()
  await expect(settings.getByText('레퍼런스 조회').first()).toBeVisible()
  await expect(settings.getByText('레퍼런스 분석 접수').first()).toBeVisible()
  await expect(settings.getByText('추가 접근 권한').first()).toBeVisible()

  // Cookie authentication alone must never authorize this mutation.
  const unguarded = await request.delete('/api/v1/me/mcp-connections/e2e-app-a')
  expect(unguarded.status()).toBe(403)
  const alias = await request.delete('/api/v1/me/mcp-connections/e2e-app-a/extra')
  expect(alias.status()).toBe(404)

  await settings.getByRole('button', { name: '테스트 앱 A 연결 해제' }).click()
  await expect(settings.getByRole('button', { name: '취소' })).toBeFocused()
  await settings.getByRole('button', { name: '취소' }).click()
  await expect(settings.getByRole('button', { name: '테스트 앱 A 연결 해제' })).toBeFocused()
  await settings.getByRole('button', { name: '테스트 앱 A 연결 해제' }).click()
  await settings.getByRole('button', { name: '연결 해제 확인' }).click()
  await expect(settings.getByText('연결을 해제했습니다.')).toBeVisible()
  await expect(settings.getByText('테스트 앱 A', { exact: true })).toHaveCount(0)
  await expect(settings.getByText('테스트 앱 B', { exact: true })).toBeVisible()
  await expect(settings.getByRole('heading', { name: '연결된 앱' })).toBeFocused()
  await page.screenshot({ path: testInfo.outputPath('connected-apps.png') })
  expect(runtimeErrors).toEqual([])
  await page.keyboard.press('Escape')
  await expect(settings).toHaveCount(0)
  await expect(profile).toBeFocused()
})
