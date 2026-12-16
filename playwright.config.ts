import { defineConfig } from '@playwright/test'

const baseURL = process.env.SIGMA_URL || 'http://127.0.0.1:5189'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/tests/*.spec.ts',
  workers: 2,
  timeout: 20000,
  expect: { timeout: 4000 },
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: process.env.SIGMA_URL
    ? undefined
    : {
        command: 'npm run dev -- --host 127.0.0.1 --port 5189 --strictPort',
        url: baseURL,
        reuseExistingServer: true,
      },
})
