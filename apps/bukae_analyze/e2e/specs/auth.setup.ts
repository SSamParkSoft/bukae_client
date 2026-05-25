import { expect, test as setup } from '@playwright/test'

const authFile = 'e2e/.auth/user.json'

setup('authenticate with mock API', async ({ request }) => {
  const response = await request.post('/api/auth/session', {
    data: {
      accessToken: 'e2e-access-token',
    },
  })

  expect(response.ok()).toBeTruthy()
  await request.storageState({ path: authFile })
})
