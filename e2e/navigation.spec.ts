import type { App } from './pages/app'
import type { Lessons } from './pages/lessons'
import { expect, test } from './fixtures'

/** Opens the first station from the start page. */
async function openStation(app: App, lessons: Lessons) {
  await app.open()
  await app.entry('Lernen').click()
  await lessons.stationLink(1).click()
  await expect(app.title).toHaveText(/^1\. /)
}

test('the back buttons of the app do not lead down again, so the one of the browser leads further up', async ({
  page,
  app,
  lessons,
}) => {
  for (const [name, goUp] of [
    ['from the bar', () => app.back.click()],
    ['on the first page of a station', () => lessons.pageBack.click()],
    ['after a reload', () => page.reload().then(() => app.back.click())],
  ] as const) {
    await test.step(name, async () => {
      await openStation(app, lessons)
      await goUp()
      await expect(app.title).toHaveText('Lernen')
      await page.goBack()
      await expect(app.title).toHaveText('Die Würfelmaus')
    })
  }
})

test('a station that was opened by its address leads up without a way down again', async ({ app, lessons }) => {
  await app.open('#/lernen/1')
  const entries = await app.historyLength()
  await lessons.pageBack.press('Enter')
  await expect(app.title).toHaveText('Lernen')
  await expect(lessons.stationLink(0), 'the next station').toBeFocused()
  await app.back.click()
  await expect(app.title).toHaveText('Die Würfelmaus')
  expect(await app.historyLength()).toBe(entries)
})

test('an unknown address opens the start page', async ({ app }) => {
  // Every object in JavaScript has a "constructor".
  for (const address of ['#/unbekannt', '#/constructor']) {
    await test.step(address, async () => {
      await app.open('#/ueber')
      await expect(app.title).toHaveText('Über die App')
      await app.open(address)
      await expect(app.title).toHaveText('Die Würfelmaus')
      await expect(app.entry('Lernen')).toBeVisible()
    })
  }
})

test('two quick taps on the back button do not leave the app', async ({ app, lessons }) => {
  await openStation(app, lessons)
  await app.tapBackTwice()
  await expect(app.title).toHaveText('Lernen')
})

test('the back button also works in a browser that cannot look into its history', async ({ page, app, lessons }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined }))
  await openStation(app, lessons)
  await app.back.click()
  await expect(app.title).toHaveText('Lernen')
  await app.back.click()
  await expect(app.title).toHaveText('Die Würfelmaus')
})

test('the back button opens a new tab with the usual key', async ({ context, app }) => {
  await app.open('#/lernen/1')
  const newTab = context.waitForEvent('page')
  await app.back.click({ modifiers: ['ControlOrMeta'] })
  await expect((await newTab).getByRole('heading', { level: 1 })).toHaveText('Lernen')
  await expect(app.title).toHaveText(/^1\. /)
})

test('the keyboard focus goes to where the user goes on in the next view', async ({ page, app, lessons }) => {
  await app.open()
  await app.entry('Merkzettel').press('Enter')
  await expect(app.title).toHaveText('Merkzettel')
  await expect(app.title, 'without a main button').toBeFocused()
  await app.back.press('Enter')
  await expect(app.title).toHaveText('Die Würfelmaus')
  await expect(app.entry('Lernen'), 'the first entry').toBeFocused()
  await page.keyboard.press('Enter')
  await expect(lessons.stationLink(0), 'the next station').toBeFocused()
  await page.keyboard.press('Enter')
  await expect(lessons.next, 'the main button').toBeFocused()
})

test('the app says that it loads until the first view is there', async ({ page, app }) => {
  const code = Promise.withResolvers<void>()
  await page.route(/\.js$/, async (route) => {
    await code.promise
    await route.continue()
  })
  const opened = app.open()
  await expect(app.loading).toBeVisible()
  await expect(app.entry('Lernen')).toBeHidden()
  code.resolve()
  await opened
  await expect(app.entry('Lernen')).toBeVisible()
  await expect(app.loading).toBeHidden()
})
