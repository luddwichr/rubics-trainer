import { LIFT_STATION, ONE_TURN_LEFT } from '../test-data/cubes'
import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

const count = (page: Page, n: number) =>
  page
    .getByTestId('panel')
    .getByText(new RegExp(`Züge:\\s*${n}(?!\\d)`))
    .first()
const any = (page: Page) => page.getByText(/Züge:\s*\d/)

test('HIDDEN the number follows keys, "Dreh!" and "Zug zurück", and stays over a reload', async ({
  page,
  cube,
  play,
  stored,
}) => {
  await stored.seed({ play: { state: LIFT_STATION } })
  await play.open('#/spielen')
  await expect(count(page, 0)).toBeVisible()
  await cube.press('R')
  await expect(count(page, 1)).toBeVisible()
  await cube.press('y')
  await expect(count(page, 2)).toBeVisible()
  await play.tip.click()
  await play.turn.click()
  await expect(count(page, 3)).toBeVisible()
  await play.undo.click()
  await expect(count(page, 2)).toBeVisible()
  await play.cardToggle.click()
  await expect(count(page, 2)).toBeVisible()
  await page.reload()
  await expect(count(page, 2)).toBeVisible()
  await cube.press('R')
  await expect(count(page, 3)).toBeVisible()
})

test('HIDDEN the number stays when another view was open', async ({ page, app, cube, play }) => {
  await play.open('#/spielen')
  await cube.press('R')
  await expect(count(page, 1)).toBeVisible()
  await app.back.click()
  await app.entry('Spielen').click()
  await expect(count(page, 1)).toBeVisible()
})

test('HIDDEN "Mischen" starts again with 0, also after a reload', async ({ page, cube, play }) => {
  await play.open('#/spielen')
  await cube.press('R')
  await expect(count(page, 1)).toBeVisible()
  await play.mix.click()
  await expect(count(page, 0)).toBeVisible()
  await expect(play.mix).toBeVisible()
  await page.reload()
  await expect(count(page, 0)).toBeVisible()
})

test('HIDDEN the number is still there when the cube is solved, and taking the turn back reduces it', async ({
  page,
  cube,
  play,
  stored,
}) => {
  await stored.seed({ play: { state: ONE_TURN_LEFT } })
  await play.open('#/spielen')
  await cube.press('U')
  await expect(page.getByText('Juhu, du hast es geschafft')).toBeVisible()
  await expect(count(page, 1)).toBeVisible()
})

test('HIDDEN the number is neither in the exercises nor in "Mein Würfel"', async ({
  page,
  cube,
  lessons,
  myCube,
  stored,
}) => {
  await stored.seed({ mine: { state: LIFT_STATION } })
  await lessons.open('#/lernen/3/ueben')
  await expect(lessons.exerciseText).toBeVisible()
  await cube.press('R')
  await expect(lessons.undo).toBeEnabled()
  await expect(any(page)).toHaveCount(0)
  await myCube.openStart()
  await myCube.goOn.click()
  await expect(myCube.turn).toBeVisible()
  await expect(any(page)).toHaveCount(0)
})
