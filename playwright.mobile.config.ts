import { defineConfig, devices } from '@playwright/test';

const port = 5521;

// 只启动公开演示站的互动应用，用它部署时的 /app/ 路径。
export default defineConfig({
  testDir: 'e2e',
  testMatch: 'studio-mobile.spec.ts',
  outputDir: 'test-results/mobile-tests',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'iphone-webkit', use: { ...devices['iPhone 13'] } },
    {
      name: 'android-chromium',
      use: {
        ...devices['Pixel 7'],
        launchOptions: { args: ['--use-gl=angle', '--ignore-gpu-blocklist'] },
      },
    },
  ],
  webServer: {
    command: `MICROCITY_STUDIO_BASE=/app/ pnpm build:studio && MICROCITY_STUDIO_BASE=/app/ MICROCITY_STUDIO_PORT=${port} pnpm --filter @microcity/studio preview --strictPort`,
    url: `http://127.0.0.1:${port}/app/`,
  },
});
