import { defineConfig, devices } from '@playwright/test'

const authFile = 'e2e/.auth/user.json'
function parsePort(value: string | undefined, name: string, fallback: number) {
  const port = Number(value ?? fallback)
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`${name} must be a valid TCP port`)
  }
  return port
}

const analyzePort = parsePort(process.env.E2E_ANALYZE_PORT, 'E2E_ANALYZE_PORT', 3302)
const mockApiPort = parsePort(process.env.MOCK_API_PORT, 'MOCK_API_PORT', 4410)

if (analyzePort === 3002 || mockApiPort === 3002) {
  throw new Error('port 3002 is reserved for the developer server')
}
if (analyzePort === mockApiPort) {
  throw new Error('Analyze and mock API E2E ports must differ')
}

const analyzeOrigin = `http://localhost:${analyzePort}`
const mockApiOrigin = `http://127.0.0.1:${mockApiPort}`
const isCi = process.env.CI === 'true' || process.env.CI === '1'
const childEnv = {
  E2E_ANALYZE_PORT: String(analyzePort),
  E2E_ANALYZE_ORIGIN: analyzeOrigin,
  MOCK_API_PORT: String(mockApiPort),
}
const analyzeEnv = isCi
  ? { ...childEnv, NEXT_PUBLIC_API_BASE_URL: mockApiOrigin }
  : childEnv

export default defineConfig({
  testDir: './e2e/specs',
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: true,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: analyzeOrigin,
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'pnpm mock-api:e2e',
      url: `${mockApiOrigin}/health`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: childEnv,
    },
    {
      command: isCi ? 'pnpm start:e2e' : 'pnpm dev:e2e',
      url: analyzeOrigin,
      reuseExistingServer: false,
      timeout: 120_000,
      env: analyzeEnv,
    },
  ],
  projects: [
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        storageState: authFile,
      },
      dependencies: ['setup'],
      testIgnore: /auth\.setup\.ts/,
    },
    {
      name: 'mobile-chrome',
      use: {
        ...devices['Pixel 7'],
        storageState: authFile,
      },
      dependencies: ['setup'],
      testMatch: /mobile\.spec\.ts/,
    },
  ],
})
