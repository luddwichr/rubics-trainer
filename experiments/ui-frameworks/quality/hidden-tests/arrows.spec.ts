import { apply } from '../src/app/cube'
import { LIFT_STATION, ONE_TURN_LEFT } from '../test-data/cubes'
import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

const arrowsOf = (page: Page) => ({
  left: page.getByRole('button', { name: 'Würfel nach links drehen', exact: true }),
  right: page.getByRole('button', { name: 'Würfel nach rechts drehen', exact: true }),
})

test('HIDDEN arrows turn the cube in "Spielen", and "Zug zurück" takes it back', async ({ page, play, stored }) => {
  const arrows = arrowsOf(page)
  await stored.seed({ play: { state: LIFT_STATION } })
  await play.open('#/spielen')
  let state = LIFT_STATION
  for (const [side, move] of [
    ['left', 'y'],
    ['right', "y'"],
  ] as const) {
    await arrows[side].click()
    state = apply(state, [move])
    await expect.poll(() => stored.playCube(), side).toEqual(state)
  }
  await play.undo.click()
  await expect.poll(() => stored.playCube()).toEqual(apply(state, 'y'))
})

test('HIDDEN arrows turn the cube in an exercise', async ({ page, lessons, stored }) => {
  await stored.seed({ place: { station: 3, exercise: { state: LIFT_STATION } } })
  await lessons.open('#/lernen/3/ueben')
  await arrowsOf(page).right.click()
  await expect.poll(() => stored.exerciseCube()).toEqual(apply(LIFT_STATION, "y'"))
})

test('HIDDEN while painting, the fields stay with their stickers', async ({ page, myCube, stored }) => {
  await myCube.openPainting()
  await arrowsOf(page).left.click()
  await expect(async () => {
    await myCube.paintFirstSquare('r')
    await expect(myCube.color('Rot')).toHaveAccessibleName('Rot, 2', { timeout: 300 })
  }).toPass()
  expect((await stored.read()).draft?.state[9]).toBe('r')
  await myCube.done.click()
  await expect(page.getByText('Ein paar Felder sind noch grau.')).toBeVisible()
})

test('HIDDEN arrows are only there while the cube turns freely', async ({ page, app, lessons, myCube }) => {
  const { left } = arrowsOf(page)
  await myCube.openPainting()
  await expect(left).toHaveCount(1)
  await myCube.useCamera.click()
  await expect(left).toHaveCount(0)
  await lessons.open('#/lernen/3/ueben')
  await expect(left).toHaveCount(1)
  await app.back.click()
  await expect(left).toHaveCount(0)
  await lessons.open('#/merkzettel')
  await expect(left).toHaveCount(0)
})

test('HIDDEN no arrows while the mouse shows every move', async ({ page, myCube, stored }) => {
  await stored.seed({ mine: { state: ONE_TURN_LEFT } })
  await myCube.openStart()
  await myCube.goOn.click()
  await expect(myCube.turn).toBeVisible()
  await expect(arrowsOf(page).left).toHaveCount(0)
})

test('HIDDEN arrows are completely in the picture on every screen', async ({ page, cube, play }) => {
  await play.open('#/spielen')
  for (const [width, height] of [
    [360, 640],
    [320, 640],
    [412, 780],
    [640, 360],
    [768, 1024],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height })
    const picture = (await cube.picture.boundingBox())!
    for (const [side, arrow] of Object.entries(arrowsOf(page))) {
      const { x, y, width: size, height: tall } = (await arrow.boundingBox())!
      const name = `${side} at ${width}x${height}`
      expect.soft(x, name).toBeGreaterThanOrEqual(picture.x)
      expect.soft(y, name).toBeGreaterThanOrEqual(picture.y)
      expect.soft(x + size, name).toBeLessThanOrEqual(picture.x + picture.width)
      expect.soft(y + tall, name).toBeLessThanOrEqual(picture.y + picture.height)
    }
  }
})
