import { defineConfig, devices } from '@playwright/test'
import { PORT } from './scripts/port.ts'

// scripts/serve.ts serves the app from this sub-path, like GitHub Pages serves a project.
// Tests open pages with relative URLs, like './', so they stay under it.
const BASE_URL = `http://127.0.0.1:${PORT}/rubics-trainer/`
const isCI = !!process.env['CI']

export default defineConfig({
  testDir: './e2e',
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
    url: BASE_URL,
    env: { PORT: String(PORT) },
    reuseExistingServer: !isCI,
    timeout: 10_000,
  },
})
