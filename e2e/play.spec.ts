import { SOLVED, apply } from '../src/app/cube'
import { LIFT_STATION, ONE_TURN_LEFT, almostDone } from '../test-data/cubes'
import { SPOTS } from './pages/cube'
import { expect, test } from './fixtures'

const { front, beside, aboveLeft } = SPOTS

test('mixes the cube and finds the way home with tips', async ({ play }) => {
  await play.open('#/spielen')
  await play.mix.click()
  await expect(play.mixedText).toBeVisible()
  await play.turnUntil('Juhu, du hast es geschafft')
})

test('turns by swipe and by key, takes a turn back, and keeps the mixed cube over a reload', async ({
  page,
  cube,
  play,
  stored,
}) => {
  await play.open('#/spielen')
  await expect(play.tidyText).toBeVisible()
  const tidy = await cube.screenshot()
  await cube.swipe(front.rightColumn.low, front.rightColumn.slightlyHigher)
  await expect.poll(() => cube.screenshot(), 'a turn that stops early swings back').toBe(tidy)
  await cube.swipe(front.rightColumn.low, front.rightColumn.high)
  await expect(play.mixedText).toBeVisible()
  await play.undo.click()
  await expect(play.tidyText).toBeVisible()
  await cube.press('R')
  await expect(play.mixedText).toBeVisible()
  await cube.press("R'")
  await expect(play.tidyText).toBeVisible()
  await cube.press('R')
  await expect(play.mixedText).toBeVisible()
  expect((await stored.read()).play, 'the format of the seeds').toEqual({
    state: apply(SOLVED, 'R'),
    guide: expect.anything(),
  })
  await page.reload()
  await expect(play.mixedText).toBeVisible()
})

test('the keys X and Y turn the whole cube, and Y with Shift the other way', async ({ cube, play, stored }) => {
  await stored.seed({ play: { state: LIFT_STATION } })
  await play.open('#/spielen')
  let state = LIFT_STATION
  for (const move of ['x2', 'y', 'x2', "y'"] as const) {
    await cube.press(move)
    state = apply(state, [move])
    await expect.poll(() => stored.playCube(), move).toEqual(state)
  }
})

test('the arrows next to the cube turn the whole cube, and "Zug zurück" takes it back', async ({
  cube,
  play,
  stored,
}) => {
  await stored.seed({ play: { state: LIFT_STATION } })
  await play.open('#/spielen')
  let state = LIFT_STATION
  for (const [side, move] of [
    ['left', 'y'],
    ['right', "y'"],
  ] as const) {
    await cube.arrows[side].click()
    state = apply(state, [move])
    await expect.poll(() => stored.playCube(), side).toEqual(state)
  }
  await play.undo.click()
  await expect.poll(() => stored.playCube()).toEqual(apply(state, 'y'))
})

test('on a small phone, a turn brings the pictures of a tip into sight, and taking it back shows the text from its start', async ({
  page,
  app,
  play,
  stored,
}) => {
  await page.setViewportSize({ width: 360, height: 640 })
  // A trick with a long text
  const state = almostDone(5)
  await stored.seed({ play: { state }, place: { station: 5, exercise: { state } } })
  for (const address of ['#/spielen', '#/lernen/5/ueben']) {
    await test.step(address, async () => {
      await play.open(address)
      await play.tip.click()
      await expect(play.words).toHaveText('vorne rechts herum')
      expect((await play.movesInSight()).pictures).toBe(false)
      await play.turn.click()
      await expect(play.words).toHaveText('rechts hoch')
      expect(await play.movesInSight()).toEqual({ pictures: true, words: true })
      expect(await app.panelScroll()).toBeGreaterThan(0)
      await play.undo.click()
      await expect(play.words).toHaveText('vorne rechts herum')
      expect(await app.panelScroll()).toBe(0)
    })
  }
})

test('a tip leads back after a wrong turn, and then to the end with confetti', async ({
  page,
  app,
  cube,
  play,
  stored,
}) => {
  await stored.seed({ play: { state: ONE_TURN_LEFT } })
  await play.open('#/spielen')
  await play.tip.click()
  const tip = page.getByText('Drehe oben, bis alle vier Kanten zu ihren Seiten passen.')
  await expect(tip).toBeVisible()
  await cube.swipe(front.rightColumn.low, front.rightColumn.high)
  await expect(page.getByText('Komm, wir drehen den Zug zurück.')).toBeVisible()
  await play.turn.click()
  await expect(tip).toBeVisible()

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(async () => {
    await play.turn.click({ timeout: 300 })
    await expect(page.getByText('Juhu, du hast es geschafft')).toBeVisible({ timeout: 300 })
  }).toPass()
  expect(await app.countAnimations(), 'confetti').toBeGreaterThan(50)
})

test('the confetti goes on in the next view, and goes away by itself', async ({ page, app, play, stored }) => {
  await page.clock.install()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await stored.seed({ play: { state: ONE_TURN_LEFT } })
  await play.open('#/spielen')
  await play.tip.click()
  await play.turn.click()
  await expect(page.getByText('Juhu, du hast es geschafft')).toBeVisible()
  await app.back.click()
  await expect(app.entry('Lernen')).toBeVisible()
  expect(await app.countAnimations()).toBeGreaterThan(50)
  await page.clock.fastForward(5000)
  await expect.poll(app.countAnimations).toBeLessThan(5)
})

test('the keyboard focus goes from "Tipp" to "Dreh!" and stays there', async ({ page, play, stored }) => {
  await stored.seed({ play: { state: LIFT_STATION } })
  await play.open('#/spielen')
  await play.tip.focus()
  await page.keyboard.press('Enter')
  await expect(play.turn).toBeFocused()
  await play.turnByKey('Enter')
  await expect(play.turn).toBeFocused()
})

test('the keyboard focus stays on "Zug zurück" and goes to the main button once it is gone', async ({ app, play }) => {
  await play.open('#/spielen')
  await play.turnByKey('r')
  await expect(play.mixedText).toBeVisible()
  await expect(app.focusedInPanel, 'turning by key does not move the focus into the panel').toHaveCount(0)
  await play.turnByKey('u')
  await play.undo.focus()
  await play.turnByKey('Enter')
  await expect(play.undo).toBeFocused()
  await play.turnByKey('Enter')
  await expect(play.mix).toBeFocused()
})

test('the keyboard focus goes to "Tipp" when a turn was taken back and no other is left', async ({
  app,
  play,
  stored,
}) => {
  await stored.seed({ play: { state: LIFT_STATION } })
  await play.open('#/spielen')
  await play.turnByKey('r')
  await play.undo.press('Enter')
  await expect(play.undo).toBeDisabled()
  await expect(play.tip).toBeFocused()

  await test.step('but it stays away once the user has left the panel', async () => {
    await play.turnByKey('r')
    await play.undo.focus()
    await app.blur()
    await play.undo.dispatchEvent('click')
    await expect(play.undo).toBeDisabled()
    await expect(app.focusedInPanel).toHaveCount(0)
  })
})

test.describe('swipes next to the cube on a phone', () => {
  test.use({ viewport: { width: 412, height: 780 } })

  test.beforeEach(async ({ play, stored }) => {
    await stored.seed({ play: { state: LIFT_STATION } })
    await play.open('#/spielen')
  })

  test('a long one up or down turns the cube upside down', async ({ cube, stored }) => {
    await cube.swipe(beside.low, beside.high)
    await expect.poll(() => stored.playCube()).toEqual(apply(LIFT_STATION, ['x2']))
    await cube.swipe(beside.high, beside.low)
    await expect.poll(() => stored.playCube()).toEqual(LIFT_STATION)
  })

  test('a long diagonal one turns the cube upside down and to the side', async ({ cube, stored }) => {
    await cube.swipe(beside.low, aboveLeft)
    await expect.poll(() => stored.playCube()).toEqual(apply(LIFT_STATION, ['x2', 'y']))
  })

  test('short ones only look at the cube from below or above, and do not add up', async ({ cube, play, stored }) => {
    await expect(play.mixedText).toBeVisible()
    const before = await cube.screenshot()
    await cube.swipe(beside.upper, beside.high)
    expect(await cube.screenshot(), 'the user looks from below').not.toBe(before)
    await cube.press('U')
    await expect.poll(() => stored.playCube()).toEqual(apply(LIFT_STATION, 'U'))

    for (let i = 0; i < 3; i++) {
      await cube.swipe(beside.high, beside.upper)
    }
    await cube.press('U')
    await expect.poll(() => stored.playCube()).toEqual(apply(LIFT_STATION, 'U U'))
  })

  test('an interrupted long one swings back to a view from above, and does not turn the cube upside down later', async ({
    cube,
    play,
    stored,
  }) => {
    await expect(play.mixedText).toBeVisible()
    const start = await cube.screenshot()
    // A swipe past the top that is too short to turn the cube upside down swings back to the same view.
    await cube.swipe(beside.high, beside.upper)
    const fromAbove = await cube.screenshot()
    expect(fromAbove).not.toBe(start)
    await cube.press('U')
    await expect(play.undo).toBeEnabled()
    await play.undo.click()
    await expect.poll(() => cube.screenshot()).toBe(start)

    await cube.interruptNextSwipe()
    await cube.swipe(beside.high, beside.low)
    await expect.poll(() => cube.screenshot(), 'the view swings back').toBe(fromAbove)
    await cube.swipe(beside.upper, beside.closer)
    await cube.press('U')
    await expect.poll(() => stored.playCube()).toEqual(apply(LIFT_STATION, 'U'))
  })
})
