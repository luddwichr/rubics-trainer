import { readdir } from 'node:fs/promises'
import { join, relative } from 'node:path'
import type { Page } from '@playwright/test'
import { DIST } from '../scripts/serve'
import { expect, test } from './fixtures'
import { deployApp } from './support/deployment'
import type { Deployment } from './support/deployment'

test.describe('with a service worker', () => {
  test.use({ serviceWorkers: 'allow' })

  /** Every file that the browser keeps for the app, whatever the caches are called */
  const storedFiles = (page: Page) =>
    page.evaluate(async () => {
      const stores = await Promise.all((await caches.keys()).map((name) => caches.open(name)))
      const requests = (await Promise.all(stores.map((store) => store.keys()))).flat()
      return requests.map(({ url }) => url.slice(document.baseURI.length)).toSorted()
    })

  test('stores the whole app and all recordings on the first visit, then works and reads aloud without a network', async ({
    page,
    context,
    app,
    sound,
  }) => {
    await sound.watch()
    await app.open()
    const files = await readdir(DIST, { recursive: true, withFileTypes: true })
    const expected = files
      .filter((file) => file.isFile() && !['index.html', 'sw.js', 'OFL.txt'].includes(file.name))
      .map((file) => relative(DIST, join(file.parentPath, file.name)))
    // The recordings follow in the background, after the app itself.
    // Going offline before the last one would show up in the console.
    await expect.poll(async () => (await storedFiles(page)).filter(Boolean)).toEqual(expected.toSorted())

    await context.setOffline(true)
    await page.reload()
    await expect(app.entry('Lernen')).toBeVisible()
    await app.readAloud.click()
    await expect.poll(sound.countPlayed).toBe(1)
  })
})

const updateTest = test.extend<{ deployment: Deployment }>({
  serviceWorkers: 'allow',
  // oxlint-disable-next-line no-empty-pattern -- Playwright reads the names of the fixtures from this pattern
  deployment: async ({}, use) => {
    const deployment = await deployApp()
    await use(deployment)
    await deployment.stop()
  },
  baseURL: async ({ deployment }, use) => use(deployment.url),
})

updateTest(
  'keeps the old version while the app is open, and starts the new one after it was closed',
  async ({ page, app, deployment }) => {
    const isUpdateWaiting = () =>
      page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)
    await app.open()
    await page.evaluate(async () => void (await navigator.serviceWorker.ready))

    await deployment.update('Die neue Würfelmaus')
    // The browser looks for a new version with every page load.
    await page.reload()
    await expect.poll(isUpdateWaiting).toBe(true)
    await page.reload()
    await expect(app.title).toHaveText('Die Würfelmaus')

    // The browser needs a moment to notice that the app is closed.
    await expect(async () => {
      await page.goto('about:blank')
      await app.open()
      await expect(app.title).toHaveText('Die neue Würfelmaus', { timeout: 500 })
    }).toPass({ intervals: [1000, 2000, 3000] })
  },
)

test('works in a browser that refuses the service worker', async ({ page, app }) => {
  await page.addInitScript(() => {
    navigator.serviceWorker.register = () => Promise.reject(new Error('refused'))
  })
  await app.open()
  await expect(app.entry('Lernen')).toBeVisible()
})
