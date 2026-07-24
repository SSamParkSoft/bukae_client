import { afterEach, describe, expect, it, vi } from 'vitest'

const envKeys = ['CI', 'E2E_ANALYZE_PORT', 'E2E_ANALYZE_ORIGIN', 'MOCK_API_PORT'] as const
const originalEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]))

async function loadConfig(overrides: Partial<Record<(typeof envKeys)[number], string>> = {}) {
  vi.resetModules()
  for (const key of envKeys) delete process.env[key]
  Object.assign(process.env, overrides)
  return (await import('./playwright.config')).default
}

function serversFor(config: Awaited<ReturnType<typeof loadConfig>>) {
  if (!Array.isArray(config.webServer)) throw new Error('Expected two Playwright web servers')
  return config.webServer
}

afterEach(() => {
  for (const key of envKeys) {
    const value = originalEnv[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('Playwright E2E server isolation', () => {
  it('uses isolated defaults and passes derived origins to both child servers', async () => {
    const config = await loadConfig()
    const servers = serversFor(config)

    expect(config.use?.baseURL).toBe('http://localhost:3302')
    expect(servers.map((server) => server.url)).toEqual([
      'http://127.0.0.1:4410/health',
      'http://localhost:3302',
    ])
    expect(servers.every((server) => server.reuseExistingServer === false)).toBe(true)
    expect(servers.map((server) => server.env)).toEqual([
      {
        E2E_ANALYZE_PORT: '3302',
        E2E_ANALYZE_ORIGIN: 'http://localhost:3302',
        MOCK_API_PORT: '4410',
      },
      {
        E2E_ANALYZE_PORT: '3302',
        E2E_ANALYZE_ORIGIN: 'http://localhost:3302',
        MOCK_API_PORT: '4410',
      },
    ])
  })

  it('uses custom isolated ports for URLs and child process environment', async () => {
    const config = await loadConfig({ E2E_ANALYZE_PORT: '3333', MOCK_API_PORT: '4444' })
    const servers = serversFor(config)

    expect(config.use?.baseURL).toBe('http://localhost:3333')
    expect(servers.map((server) => server.url)).toEqual([
      'http://127.0.0.1:4444/health',
      'http://localhost:3333',
    ])
    expect(servers[0].env).toMatchObject({
      E2E_ANALYZE_PORT: '3333',
      E2E_ANALYZE_ORIGIN: 'http://localhost:3333',
      MOCK_API_PORT: '4444',
    })
    expect(servers[1].env).toMatchObject(servers[0].env ?? {})
  })

  it('keeps local E2E on the dev server', async () => {
    const config = await loadConfig()
    const servers = serversFor(config)

    expect(servers[1].command).toBe('pnpm dev:e2e')
    expect(servers[1].env).not.toHaveProperty('NEXT_PUBLIC_API_BASE_URL')
  })

  it('uses the prebuilt production server with the mock API in CI', async () => {
    const config = await loadConfig({ CI: 'true' })
    const servers = serversFor(config)

    expect(servers[1].command).toBe('pnpm start:e2e')
    expect(servers[1].env).toMatchObject({
      E2E_ANALYZE_PORT: '3302',
      NEXT_PUBLIC_API_BASE_URL: 'http://127.0.0.1:4410',
    })
  })

  it.each([
    ['E2E_ANALYZE_PORT', '3002', 'port 3002 is reserved for the developer server'],
    ['MOCK_API_PORT', '3002', 'port 3002 is reserved for the developer server'],
    ['E2E_ANALYZE_PORT', 'not-a-port', 'E2E_ANALYZE_PORT must be a valid TCP port'],
    ['MOCK_API_PORT', '65536', 'MOCK_API_PORT must be a valid TCP port'],
  ] as const)('rejects unsafe %s=%s', async (key, value, message) => {
    await expect(loadConfig({ [key]: value })).rejects.toThrow(message)
  })

  it('rejects equal Analyze and mock API ports', async () => {
    await expect(loadConfig({ E2E_ANALYZE_PORT: '3333', MOCK_API_PORT: '3333' })).rejects.toThrow(
      'Analyze and mock API E2E ports must differ',
    )
  })
})
