import { SOLVED } from '../test-data/app'
import { ONE_TURN_LEFT } from '../test-data/cubes'
import { SPOTS } from './pages/cube'
import { expect, test } from './fixtures'
import { recordingOf } from './support/sound'

test('the cube can be painted with the keyboard alone, which keeps its focus', async ({ page, myCube }) => {
  await myCube.openStart()
  await myCube.paint.press('Enter')
  await expect(page.getByText('Mit der Tastatur:')).toBeVisible()
  await expect(myCube.done).toBeFocused()
  await myCube.color('Grün').press('Enter')
  await expect(myCube.color('Grün')).toHaveAttribute('aria-pressed', 'true')
  await expect(myCube.color('Grün')).toBeFocused()

  // Around the middle of a side, which is painted already
  const around = ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowUp']
  await page.keyboard.press('ArrowRight')
  for (const key of ['3', ...around.flatMap((arrow) => [arrow, '3'])]) {
    await page.keyboard.press(key)
  }
  await expect(myCube.color('Grün')).toHaveAccessibleName('Grün, 9')
  await expect(myCube.color('Grün')).toBeFocused()

  await page.keyboard.press('ArrowLeft')
  // Keys do not count while the cube is still turning.
  await expect(async () => {
    await page.keyboard.press('6')
    await expect(myCube.color('Rot')).toHaveAccessibleName('Rot, 2', { timeout: 300 })
  }).toPass()
  await expect(myCube.color('Grün')).toHaveAccessibleName('Grün, 9')
})

test('a long swipe does not turn the cube upside down while painting', async ({ page, cube, myCube }) => {
  await page.setViewportSize({ width: 412, height: 780 })
  await myCube.openPainting()
  for (const key of ['ArrowRight', 'ArrowRight', '6']) {
    await page.keyboard.press(key)
  }
  await expect(myCube.color('Rot')).toHaveAccessibleName('Rot, 2')
  await cube.swipe(SPOTS.beside.high, SPOTS.beside.low)
  // The mark is still on the same square, so green replaces red.
  await page.keyboard.press('3')
  await expect(myCube.color('Grün')).toHaveAccessibleName('Grün, 2')
  await expect(myCube.color('Rot')).toHaveAccessibleName('Rot, 1')
})

test('"Fertig" shakes, the phone vibrates, and the mouse says what is wrong with a painted cube, every time', async ({
  page,
  myCube,
  sound,
}) => {
  const countVibrations = await myCube.watchVibration()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await myCube.openPainting()
  expect(await myCube.movementOf('Fertig')).toBe('still')
  const recordings = sound.listRequests()
  const problem = 'Ein paar Felder sind noch grau.'
  for (const time of [1, 2]) {
    expect(await myCube.tapDoneAndSeeMovement()).toEqual(['Fertig'])
    await expect(page.getByText(problem)).toBeVisible()
    expect(await countVibrations()).toBe(time)
    await expect.poll(() => recordings.filter((file) => file === recordingOf(problem))).toHaveLength(time)
  }
})

test('painting starts at the top of the panel on small phones', async ({ page, app, myCube }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await myCube.openStart()
  await expect(myCube.paint).toBeVisible()
  await app.scrollPanel('end')
  await expect.poll(app.panelScroll).toBeGreaterThan(0)
  await myCube.paint.click()
  await expect(myCube.colors).toHaveCount(6)
  expect(await app.panelScroll()).toBe(0)
})

test('a wrong turn of the real cube swings back, and the right one solves it', async ({
  page,
  app,
  cube,
  myCube,
  stored,
}) => {
  await stored.seed({ mine: { state: ONE_TURN_LEFT } })
  await myCube.openStart()
  await myCube.goOn.click()
  await expect(myCube.turn).toBeVisible()
  await cube.swipe(SPOTS.front.rightColumn.low, SPOTS.front.rightColumn.high)
  const slipped = page.getByText('Schaue auf den Pfeil.')
  await expect(slipped).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // The button does not count while the cube is still swinging back.
  await expect(async () => {
    await myCube.turn.click()
    await expect(slipped).toBeHidden({ timeout: 300 })
  }).toPass()
  await expect(myCube.solvedText).toBeVisible()
  expect(await app.countAnimations(), 'confetti').toBeGreaterThan(50)
  await myCube.button('Noch ein Würfel').click()
  await expect(myCube.startText).toBeVisible()
})

test('a cube that is already solved is not kept as unfinished', async ({ app, myCube, stored }) => {
  // A solved cube that an older visit has kept
  await stored.seed({ mine: { state: SOLVED } })
  await myCube.openStart()
  await myCube.goOn.click()
  await expect(myCube.solvedText).toBeVisible()
  await myCube.button('Alles lernen').click()
  await expect(app.title).toHaveText('Lernen')
  await myCube.openStart()
  await expect(myCube.startText).toBeVisible()
})
