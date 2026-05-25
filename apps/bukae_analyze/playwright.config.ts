import { defineConfig, devices } from '@playwright/test'

const authFile = 'e2e/.auth/user.json'
const analyzePort = Number(process.env.E2E_ANALYZE_PORT ?? 3002)
const mockApiPort = Number(process.env.MOCK_API_PORT ?? 4010)
const analyzeOrigin = `http://localhost:${analyzePort}`
const mockApiOrigin = `http://127.0.0.1:${mockApiPort}`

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
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: 'pnpm dev:e2e',
      url: analyzeOrigin,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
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
