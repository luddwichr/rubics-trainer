import { apply } from '../src/app/cube'
import { solve } from '../src/app/solver'
import { FLOWER_ONE_TURN_AWAY, almostDone } from '../test-data/cubes'
import { SPOTS } from './pages/cube'
import { expect, test } from './fixtures'

const { front, beside } = SPOTS

for (let station = 1; station <= 8; station++) {
  test(`station ${station}: all pages, then the exercise wins a star and leads on`, async ({
    page,
    app,
    lessons,
    stored,
  }) => {
    // Only the last part of the exercise is left, because a whole one takes long.
    await stored.seed({ place: { station, exercise: { state: almostDone(station) } } })
    await lessons.open(`#/lernen/${station}`)
    await lessons.goToLastPage()
    await lessons.startExercise.click()
    await expect(lessons.exerciseText).toBeVisible()
    await lessons.turnUntil('Juhu')

    const [name, title] = station < 8 ? ['Nächste Station', `${station + 1}. `] : ['Zu deinem Würfel', 'Mein Würfel']
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect.poll(() => lessons.movementOf(name), 'it calls for a tap').toBe('forever')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await lessons.button(name).click()
    await expect(app.title).toContainText(title)

    await lessons.open('#/lernen')
    await expect(lessons.star(station, 'geschafft')).toBeVisible()
    await lessons.stationLink(station).click()
    await expect(lessons.pageDots(1), 'it starts from the front again').toBeVisible()
  })
}

test('an exercise keeps its cube over "Erklären" and over a reload, until it is won', async ({
  page,
  app,
  lessons,
  stored,
}) => {
  await lessons.open('#/lernen/2/ueben')
  const cube = await lessons.makeFirstTurn(stored)
  await lessons.explain.click()
  await lessons.goToLastPage()
  await lessons.startExercise.click()
  await expect(lessons.exerciseText).toBeVisible()
  expect(await stored.exerciseCube()).toEqual(cube)

  await app.open('#/')
  await page.reload()
  await lessons.openStation(2)
  await expect(lessons.exerciseText).toBeVisible()
  expect(await stored.exerciseCube()).toEqual(cube)
  await lessons.turnUntil('Juhu')
})

test('opening another station forgets the place in the one before', async ({ lessons }) => {
  await lessons.open('#/lernen/3/ueben')
  await expect(lessons.exerciseText).toBeVisible()
  await lessons.openStation(2)
  await expect(lessons.pageDots(1)).toBeVisible()
  await lessons.openStation(3)
  await expect(lessons.pageDots(1)).toBeVisible()
})

const wonAlone = 'Das hast du ganz ohne Tipp geschafft!'
const tryAlone = 'Schaffst du es auch ohne Tipp?'
const flowerAlmostDone = { station: 1, exercise: { state: FLOWER_ONE_TURN_AWAY } }

test('an exercise with a tip wins a star that does not smile, also after a reload', async ({
  page,
  app,
  cube,
  lessons,
  stored,
}) => {
  await stored.seed({ place: flowerAlmostDone })
  await lessons.open('#/lernen/1/ueben')
  await lessons.askForTip()
  expect((await stored.read()).place, 'the format of the seeds').toEqual({
    station: 1,
    exercise: { state: FLOWER_ONE_TURN_AWAY, usedTip: true },
  })
  await page.reload()
  await expect(lessons.exerciseText).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await cube.press("R'")
  await expect(page.getByText(tryAlone)).toBeVisible()
  expect(await app.countAnimations(), 'confetti').toBeGreaterThan(50)
  await lessons.open('#/lernen')
  await expect(lessons.star(1, 'geschafft')).toBeVisible()
})

test('a star keeps its smile when the exercise is won again with a tip', async ({ page, cube, lessons, stored }) => {
  await stored.seed({ stars: [1], smiles: [1], place: flowerAlmostDone })
  await lessons.open('#/lernen/1/ueben')
  await lessons.askForTip()
  await cube.press("R'")
  await expect(page.getByText('Juhu, geschafft!')).toBeVisible()
  await expect(page.getByText(tryAlone)).toBeHidden()
  await lessons.open('#/lernen')
  await expect(lessons.star(1, 'ohne Tipp geschafft')).toBeVisible()
})

test('"Neu anfangen" gives a new chance for a smile after a tip', async ({ page, cube, lessons, stored }) => {
  await stored.seed({ place: flowerAlmostDone })
  await lessons.open('#/lernen/1/ueben')
  await lessons.askForTip()
  await lessons.restart.click()
  await expect(lessons.tip).toBeVisible()
  let state = (await stored.exerciseCube())!
  const inSeeds = 'the format of the seeds'
  expect(await stored.read(), inSeeds).toEqual({ place: { station: 1, exercise: { state } } })
  const moves = solve(state, 1).steps.flatMap((step) => step.moves)
  for (const move of moves.slice(0, -1)) {
    await cube.press(move)
    state = apply(state, [move])
    await expect.poll(() => stored.exerciseCube()).toEqual(state)
  }
  await cube.press(moves.at(-1)!)
  await expect(page.getByText(wonAlone)).toBeVisible()
  expect(await stored.read(), inSeeds).toEqual({ stars: [1], smiles: [1], place: null })
  await lessons.open('#/lernen')
  await expect(lessons.star(1, 'ohne Tipp geschafft')).toBeVisible()
})

test('"Neu anfangen" brings a new cube, which Pippa does not praise', async ({ page, cube, lessons, stored }) => {
  await stored.seed({ place: { station: 2, exercise: { state: FLOWER_ONE_TURN_AWAY } } })
  await lessons.open('#/lernen/2/ueben')
  await cube.press("R'")
  const praise = page.getByText('Fertig: Die Blume')
  await expect(praise).toBeVisible()
  await expect(lessons.undo).toBeEnabled()
  const before = await stored.exerciseCube()
  await lessons.restart.click()
  await expect(lessons.undo).toBeDisabled()
  await expect(lessons.exerciseText).toBeVisible()
  await expect(praise).toBeHidden()
  await expect(lessons.tip).toBeVisible()
  expect(await stored.exerciseCube()).not.toEqual(before)
})

test('a turn that is still running does not count after "Neu anfangen"', async ({ lessons, stored }) => {
  await lessons.open('#/lernen/3/ueben')
  await lessons.askForTip()
  const newCube = await lessons.tapDuringTurn('Neu anfangen')
  expect(await stored.raw()).toBe(newCube)
  await expect(lessons.undo).toBeDisabled()
})

test('in an exercise, a long swipe next to the cube turns it upside down, but with a tip short ones do not add up', async ({
  page,
  cube,
  lessons,
}) => {
  await page.setViewportSize({ width: 412, height: 780 })
  await lessons.open('#/lernen/8/ueben')
  await expect(lessons.undo).toBeDisabled()
  await cube.swipe(beside.low, beside.high)
  await expect(lessons.undo).toBeEnabled()
  await lessons.undo.click()
  await expect(lessons.undo).toBeDisabled()

  await lessons.tip.click()
  await expect(lessons.words).toHaveText('auf den Kopf stellen')
  for (let i = 0; i < 3; i++) {
    await cube.swipe(front.short.low, front.short.high)
    await expect(lessons.undo).toBeDisabled()
  }
  await cube.swipe(front.middleColumn.low, front.middleColumn.high)
  await expect(lessons.undo).toBeEnabled()
})

test('an interrupted swipe swings back, and does not turn the cube upside down later', async ({
  page,
  cube,
  lessons,
}) => {
  await lessons.open('#/lernen/8/ueben')
  await lessons.tip.click()
  await expect(lessons.words).toHaveText('auf den Kopf stellen')
  const before = await cube.screenshot()
  await cube.interruptNextSwipe()
  await cube.swipeAndHold(front.middleColumn.low, front.middleColumn.high)
  expect(await cube.screenshot(), 'the cube follows the finger').not.toBe(before)
  await page.mouse.up()
  await expect.poll(() => cube.screenshot(), 'the cube swings back').toBe(before)
  await cube.swipe(front.short.low, front.short.high)
  await expect(lessons.undo).toBeDisabled()
})
