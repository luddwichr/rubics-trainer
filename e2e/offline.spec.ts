import { readdir } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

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
    const files = await readdir('dist', { recursive: true, withFileTypes: true })
    const expected = files
      .filter((file) => file.isFile() && !['index.html', 'sw.js', 'OFL.txt'].includes(file.name))
      .map((file) => `${file.parentPath}/${file.name}`.replace('dist/', ''))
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

test('works in a browser that refuses the service worker', async ({ page, app }) => {
  await page.addInitScript(() => {
    navigator.serviceWorker.register = () => Promise.reject(new Error('refused'))
  })
  await app.open()
  await expect(app.entry('Lernen')).toBeVisible()
})
