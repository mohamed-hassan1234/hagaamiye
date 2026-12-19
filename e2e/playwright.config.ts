import { defineConfig, devices } from '@playwright/test';

const port = process.env.E2E_PORT ?? '4100';
export default defineConfig({
  testDir: './tests',
  timeout: 45_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'report' }]],
  use: {
    // Uses the locally installed Microsoft Edge; set PW_CHANNEL=chromium after `npx playwright install` to use the bundled browser.
    channel: process.env.PW_CHANNEL ?? 'msedge',
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL ?? 'msedge', viewport: { width: 1366, height: 820 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: process.env.PW_CHANNEL ?? 'msedge' } },
  ],
  webServer: {
    command: 'node serve.mjs',
    url: `http://localhost:${port}/api/v1/health`,
    timeout: 180_000,
    reuseExistingServer: false,
    stdout: 'pipe',
  },
});
