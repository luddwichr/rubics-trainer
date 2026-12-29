import { readdir } from 'node:fs/promises'
import { join, relative } from 'node:path'
import type { Page } from '@playwright/test'
import { DIST } from '../scripts/serve'
import { expect, test } from './fixtures'
import { findA11yProblems } from './support/a11y'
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

  test('the button shows that a search is running, and does nothing until it is over', async ({ page, about }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const server = await about.delaySearch()
    await about.openAbout()
    await page.evaluate(async () => void (await navigator.serviceWorker.ready))
    await about.searchForUpdate()
    await expect(about.searching).toBeDisabled()
    await expect(about.searching).toBeFocused()
    expect(await about.countSearchAnimations()).toBeGreaterThan(0)
    await page.keyboard.press('Enter')
    expect(await server.count()).toBe(1)

    await server.answer()
    await expect(about.status).toHaveText('Du hast die neueste Version.')
    await expect(about.status).toBeInViewport({ ratio: 1 })
    await expect(about.search).toBeFocused()
    await about.search.click()
    await expect.poll(server.count).toBe(2)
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

const isInstalled = (page: Page) => page.evaluate(async () => void (await navigator.serviceWorker.ready))

updateTest(
  'keeps the old version while the app is open, and starts the new one after it was closed',
  async ({ page, app, deployment }) => {
    const isUpdateWaiting = () =>
      page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)
    await app.open()
    await isInstalled(page)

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

updateTest.describe('while the recordings are still loading', () => {
  // The tests go offline or start the new version before the last recording is stored.
  // Both cancel the recording that is loading, and the app goes on with it later.
  updateTest.use({ expectedMessage: /ERR_(?:INTERNET_DISCONNECTED|FAILED) .*\/audio\// })

  updateTest(
    'offers a new version on the start page when the user comes back, and starts it after a tap',
    async ({ page, app, deployment }) => {
      await page.setViewportSize({ width: 360, height: 640 })
      await app.open()
      await isInstalled(page)
      await expect(page.getByText('Hallo, ich bin Pippa!')).toBeVisible()
      await expect(app.update).toBeHidden()

      await deployment.update('Die neue Würfelmaus')
      await app.setHidden(false)
      await expect(app.update).toBeVisible()
      await expect(page.getByText('Es gibt eine neue Würfelmaus!')).toBeVisible()
      expect.soft(await findA11yProblems(page)).toEqual([])
      expect.soft(await app.tooWide()).toEqual([])

      await app.update.click()
      await expect(app.title).toHaveText('Die neue Würfelmaus')
      await expect(page.getByText('Hallo, ich bin Pippa!')).toBeVisible()
      await expect(app.update).toBeHidden()
    },
  )

  updateTest(
    'searches for a new version in "Über die App", and starts it after a tap',
    async ({ page, context, app, about, deployment }) => {
      await about.openAbout()
      await isInstalled(page)
      await about.searchForUpdate()
      await expect(about.status).toHaveText('Du hast die neueste Version.')

      await deployment.update('Die neue Würfelmaus')
      await context.setOffline(true)
      await about.search.click()
      await expect(about.status).toHaveText('Die Suche hat nicht geklappt. Prüfe die Verbindung zum Internet.')
      await context.setOffline(false)

      await about.search.click()
      await expect(about.status).toHaveText('Eine neue Version ist da.')

      // A reload keeps the old version, which still knows about the new one.
      await page.reload()
      await about.searchForUpdate()
      await expect(about.status).toHaveText('Eine neue Version ist da.')
      await app.update.click()
      await expect(page).toHaveTitle('Über die App – Die neue Würfelmaus')
    },
  )
})

test('works in a browser that refuses the service worker', async ({ page, app, about }) => {
  await page.addInitScript(() => {
    navigator.serviceWorker.register = () => Promise.reject(new Error('refused'))
  })
  await app.open()
  await expect(app.entry('Lernen')).toBeVisible()
  await app.entry('Über die App').click()
  await about.searchForUpdate()
  await expect(about.status).toContainText('Dieser Browser speichert die App nicht.')
})
