import { defineConfig, devices } from '@playwright/test';

/** Runs against the production build, so run `npm run build` first. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://127.0.0.1:4300', trace: 'retain-on-failure' },
  webServer: {
    command: 'node e2e/serve.mjs',
    url: 'http://127.0.0.1:4300',
    reuseExistingServer: !process.env['CI'],
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    // The engine of Safari.
    { name: 'webkit', use: devices['Desktop Safari'] },
    { name: 'phone-chromium', use: devices['Pixel 7'], testMatch: '**/phone.spec.ts' },
    { name: 'phone-webkit', use: devices['iPhone 15'], testMatch: '**/phone.spec.ts' },
  ].map((p) => (p.testMatch ? p : { ...p, testIgnore: '**/phone.spec.ts' })),
});
