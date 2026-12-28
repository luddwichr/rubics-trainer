import { defineConfig, devices } from '@playwright/test'
import { E2E_BUILD } from './e2e/support/build.ts'
import { lockE2e } from './scripts/e2e-lock.ts'
import { PORT as APP_PORT } from './scripts/port.ts'
import { BASE_PATH, HOST } from './scripts/serve.ts'

// Not the port of `npm run serve`, which serves dist/
const PORT = process.env['PORT'] ? APP_PORT : APP_PORT + 4
// Tests open pages with relative URLs, like './', so they stay under this path.
const BASE_URL = `http://${HOST}:${PORT}${BASE_PATH}`
const isCI = !!process.env['CI']

// Not in globalSetup, because Playwright looks for a running server before that.
await lockE2e()
// The server and the workers inherit it.
process.env['DIST'] ??= E2E_BUILD

export default defineConfig({
  testDir: './e2e',
  // Not part of the command of the server, because a server that already runs is used again.
  globalSetup: './e2e/support/build.ts',
  // README.md shows the pictures that e2e/screenshots.spec.ts compares.
  snapshotPathTemplate: 'docs/{arg}{ext}',
  // Otherwise the first run without a picture stores a new one, and the next run passes with it.
  updateSnapshots: 'none',
  // No budget for differences, because an "l" instead of an "i" only changes a few pixels.
  expect: { toHaveScreenshot: { threshold: 0, maxDiffPixels: 0, scale: 'device' } },
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // Drawing in software needs several threads per worker.
  // On a machine with many threads, more workers only add load, but the small one in CI gets faster with all of them.
  workers: isCI ? '100%' : '40%',
  reporter: isCI ? 'github' : 'failures',
  projects: [
    {
      name: 'chromium',
      // The full Chromium in new headless mode, which behaves like the real browser
      use: { ...devices['Desktop Chrome'], channel: 'chromium' },
    },
  ],
  use: {
    baseURL: BASE_URL,
    locale: 'de-DE',
    // The app's service worker would keep cached files between reloads, so it is off by default.
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'node scripts/serve.ts',
    // Not an address of the app, because the server starts before the build.
    port: PORT,
    env: { PORT: String(PORT) },
    reuseExistingServer: !isCI,
    timeout: 10_000,
  },
})
