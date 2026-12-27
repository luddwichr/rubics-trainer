import type { Page } from '@playwright/test'
import { MIXED, seededExercise } from '../test-data/cubes'
import type { App } from './pages/app'
import { expect, test } from './fixtures'

test.skip(
  !process.env['DEVCONTAINER'] && !process.env['CI'],
  'Other fonts change every picture, so they are only compared in the dev container and in CI.',
)

test.use({ isSharp: true, viewport: { width: 412, height: 780 }, deviceScaleFactor: 2 })

/** Compares the whole screen with the picture in docs/. */
async function comparePicture(page: Page, app: App, name: string) {
  await app.waitForFont()
  await app.blur()
  await page.mouse.move(0, 0)
  await expect(page).toHaveScreenshot(`${name}.png`)
}

test('the start page', async ({ page, app }) => {
  await app.open()
  await expect(app.entry('Lernen')).toBeVisible()
  await comparePicture(page, app, 'start')
})

test('the stations with stars, some of which smile', async ({ page, app, lessons, stored }) => {
  await stored.seed({ stars: [0, 1, 2, 3], smiles: [1, 3] })
  await app.open('#/lernen')
  await expect(lessons.star(3, 'ohne Tipp geschafft')).toBeVisible()
  await comparePicture(page, app, 'stations')
})

test('a page of a lesson with the moves of a trick', async ({ page, app, lessons, stored }) => {
  await stored.seed({ place: { station: 3, page: 4 } })
  await app.open('#/lernen/3')
  await expect(lessons.trickName).toHaveText('Der Fahrstuhl')
  await comparePicture(page, app, 'lesson')
})

test('a tip while playing', async ({ page, app, play, stored }) => {
  await stored.seed({ play: { state: seededExercise(3) } })
  await app.open('#/spielen')
  await play.tip.click()
  await expect(play.turn).toBeVisible()
  await comparePicture(page, app, 'tip')
})

test('painting a real cube', async ({ page, app, myCube }) => {
  await myCube.openPainting()
  await myCube.paintFront(MIXED)
  await comparePicture(page, app, 'painting')
})

test('the sheet, where it shows the first trick', async ({ page, app, cheatsheet }) => {
  await cheatsheet.openSheet()
  await app.waitForFont()
  await cheatsheet.scrollToStation('Der Fahrstuhl')
  await comparePicture(page, app, 'sheet')
})

test('the settings', async ({ page, app, settings, stored }) => {
  await stored.seed({ stars: [0, 1, 2, 3] })
  await settings.openSettings()
  await expect(settings.starCount(4)).toBeVisible()
  await comparePicture(page, app, 'settings')
})

test('about the app', async ({ page, app }) => {
  await app.open('#/ueber')
  await expect(app.title).toHaveText('Über die App')
  await comparePicture(page, app, 'about')
})

test.describe('on a wide screen', () => {
  test.use({ viewport: { width: 1200, height: 750 } })

  test('playing with the card that shows the trick of the station', async ({ page, app, play, stored }) => {
    await stored.seed({ play: { state: seededExercise(3) } })
    await app.open('#/spielen')
    await play.cardToggle.click()
    await expect(play.card('4. Zwei Fahrstühle')).toBeVisible()
    await comparePicture(page, app, 'wide')
  })
})
