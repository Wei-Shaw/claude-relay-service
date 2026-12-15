import { defineConfig, devices } from '@playwright/test'

// Production build served by vite preview; every API call is mocked (see e2e/helpers.js)
// E2E_PORT lets several checkouts run their suites at the same time without sharing a server
const port = Number(process.env.E2E_PORT || 4173)

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}/admin-next/`,
    ...devices['Desktop Chrome']
  },
  webServer: {
    command: `npx vite build && npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}/admin-next/`,
    reuseExistingServer: !process.env.CI,
    timeout: 180000
  }
})
