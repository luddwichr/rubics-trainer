import type { Play } from './pages/play'
import type { StoredData } from './support/stored-data'
import type { State } from '../test-data/app'
import { FLOWER_ONE_TURN_AWAY, LIFT_STATION } from '../test-data/cubes'
import { expect, test } from './fixtures'

/** Opens "Spielen" with the given cube, and the card with the trick of its station. */
async function openCard(play: Play, stored: StoredData, state: State) {
  await stored.seed({ play: { state } })
  await play.open('#/spielen')
  await play.cardToggle.click()
}

test('the card shows the trick of the current station, and takes turns with the tip', async ({ play, stored }) => {
  await stored.seed({ play: { state: LIFT_STATION } })
  await play.open('#/spielen')
  const card = play.card('3. Der Fahrstuhl')

  await test.step('"Merkzettel" opens it and closes it again, and keeps the keyboard focus', async () => {
    await play.cardToggle.press('Enter')
    await expect(card).toBeVisible()
    await expect(play.cardMoves).toHaveText(['rechts hoch', 'oben nach links', 'rechts runter', 'oben nach rechts'])
    await expect(play.cardToggle).toHaveAttribute('aria-expanded', 'true')
    await expect(play.cardToggle).toBeFocused()
    await play.cardToggle.click()
    await expect(play.mixedText).toBeVisible()
    await expect(card).toBeHidden()
  })

  await test.step('it takes the place of a tip', async () => {
    await play.tip.click()
    await expect(play.turn).toBeVisible()
    await play.cardToggle.click()
    await expect(card).toBeVisible()
    await expect(play.turn).toBeHidden()
  })

  await test.step('a tip takes its place', async () => {
    await play.tip.click()
    await expect(play.turn).toBeVisible()
    await expect(card).toBeHidden()
  })
})

test('the card keeps its place while the user turns', async ({ page, app, play, stored }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await openCard(play, stored, LIFT_STATION)
  await expect(play.card('3. Der Fahrstuhl')).toBeVisible()
  await app.scrollPanel(60)
  expect(await app.panelScroll()).toBe(60)
  await play.turnByKey('r')
  await expect(play.card('3. Der Fahrstuhl')).toBeAttached()
  expect(await app.panelScroll()).toBe(60)
})

test('the card stays when a new plan starts at an earlier station', async ({ play, stored }) => {
  await openCard(play, stored, LIFT_STATION)
  await expect(play.progress(2)).toBeVisible()
  // After more than 12 turns off the plan, the mouse makes a new one.
  for (const key of 'rfdrfdrfdrfdrf') {
    await play.turnByKey(key)
  }
  await expect(play.progress(0)).toBeVisible()
  await expect(play.card('3. Der Fahrstuhl')).toBeVisible()
})

test('the card closes when its station is done', async ({ page, cube, play, stored }) => {
  await openCard(play, stored, FLOWER_ONE_TURN_AWAY)
  await expect(play.card('1. Die Blume')).toBeVisible()
  await cube.press("R'")
  await expect(page.getByText('Fertig: Die Blume')).toBeVisible()
  await expect(play.card('1. Die Blume')).toBeHidden()
})

test('the card closes when the user takes back the only turn, and when the cube is mixed', async ({ play }) => {
  await play.open('#/spielen')
  await play.turnByKey('r')
  await play.cardToggle.click()
  await expect(play.card('1. Die Blume')).toBeVisible()
  await play.undo.click()
  await expect(play.tidyText).toBeVisible()
  await expect(play.card('1. Die Blume')).toBeHidden()

  await play.turnByKey('r')
  await play.cardToggle.click()
  await expect(play.card('1. Die Blume')).toBeVisible()
  await play.mix.click()
  await expect(play.mixedText).toBeVisible()
  await expect(play.card('1. Die Blume')).toBeHidden()
})
