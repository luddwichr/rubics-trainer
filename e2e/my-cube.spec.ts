import { SOLVED } from '../src/app/cube'
import { ONE_TURN_LEFT } from '../test-data/cubes'
import { SPOTS } from './pages/cube'
import { expect, test } from './fixtures'
import { sidesOf } from './support/fake-camera'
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

test('while painting, the arrows turn the cube, and the fields stay with their stickers', async ({
  page,
  cube,
  myCube,
  stored,
}) => {
  await myCube.openPainting()
  await cube.arrows.left.click()
  // Keys do not count while the cube turns.
  await expect(async () => {
    await myCube.paintFirstSquare('r')
    await expect(myCube.color('Rot')).toHaveAccessibleName('Rot, 2', { timeout: 300 })
  }).toPass()
  // The arrow has brought the right side to the front.
  expect((await stored.read()).draft?.state[9]).toBe('r')
  await myCube.done.click()
  await expect(page.getByText('Ein paar Felder sind noch grau.')).toBeVisible()
})

test('the arrows are only there while the cube turns freely', async ({ app, cube, lessons, myCube }) => {
  await myCube.openPainting()
  await expect(cube.arrows.left).toHaveCount(1)
  await myCube.useCamera.click()
  await expect(cube.arrows.left).toHaveCount(0)
  await lessons.open('#/lernen/3/ueben')
  await expect(cube.arrows.left).toHaveCount(1)
  await app.back.click()
  await expect(cube.arrows.left).toHaveCount(0)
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

test('a twisted piece comes into sight and blinks until the user paints, also after turns of the whole cube', async ({
  page,
  camera,
  cube,
  myCube,
  sound,
}) => {
  // The edge at the bottom left is flipped, which nobody sees from the front.
  const flipped = Object.assign([...SOLVED], { 30: 'r', 43: 'w' })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await myCube.photographCube(camera, sidesOf(flipped))
  await expect(page.getByText('Der blinkende Stein ist verdreht.')).toBeVisible()
  const recordings = sound.listRequests()
  const blinks = await cube.watchBlinking()
  expect(await blinks(), 'the cube has turned to show the piece').toBe(true)

  await cube.swipe(SPOTS.right, SPOTS.center)
  expect(await blinks(), 'the piece is out of sight after a swipe').toBe(false)
  await cube.swipe(SPOTS.center, SPOTS.right)
  expect(await blinks(), 'back in sight').toBe(true)
  await myCube.button('Umdrehen').click()
  expect(await blinks(), 'upside down').toBe(true)
  await cube.swipe(SPOTS.center, SPOTS.above)
  expect(await blinks(), 'seen from below').toBe(false)
  await myCube.done.click()
  expect(await blinks(), 'the user sees the cube from above again').toBe(true)

  await cube.tap(SPOTS.front.topRightSticker)
  await expect(myCube.color('Weiß')).toHaveText('10')
  await expect(page.getByText('Sieht dein Würfel genauso aus?'), 'nothing blinks any more').toBeVisible()
  expect(await blinks()).toBe(false)
  expect(recordings, 'the text from before is not read out again').not.toContain(
    recordingOf('Sieht dein Würfel genauso'),
  )
})

test('a twisted piece stays marked next to the mark of the keyboard, and the cube is right after painting it', async ({
  page,
  camera,
  cube,
  myCube,
}) => {
  // The edge between the top and the front is flipped.
  const flipped = Object.assign([...SOLVED], { 7: 'g', 19: 'y' })
  await myCube.photographCube(camera, sidesOf(flipped))
  await expect(page.getByText('Der blinkende Stein ist verdreht.')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  const bothMarks = await cube.screenshot()
  // The square is green already, so only the mark of the piece can disappear.
  await page.keyboard.press('3')
  expect(await cube.screenshot()).not.toBe(bothMarks)

  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('3')
  await expect(myCube.color('Grün')).toHaveText('10')
  await page.keyboard.press('ArrowUp')
  // Keys do not count while the cube is still turning.
  await expect(async () => {
    await page.keyboard.press('1')
    await expect(myCube.color('Gelb')).toHaveText('9', { timeout: 300 })
  }).toPass()
  await myCube.tapDoneDuringTurn()
  await expect(myCube.solvedText).toBeVisible()
})

test('"Fertig" during a turn of the cube counts once after the turn, but not after leaving', async ({
  page,
  app,
  cube,
  myCube,
}) => {
  const countVibrations = await myCube.watchVibration()
  await myCube.openPainting()
  await myCube.tapDoneDuringTurn()
  await expect(page.getByText('Ein paar Felder sind noch grau.')).toBeVisible()
  expect(await countVibrations()).toBe(1)

  const pictureAfter = await cube.stopTime()
  await myCube.tapDoneDuringTurn()
  await app.back.click()
  await expect(app.entry('Lernen')).toBeVisible()
  for (let i = 0; i < 6; i++) {
    await pictureAfter(1000)
  }
  expect(await countVibrations()).toBe(1)
})

test('"Neu anfangen" deletes a cube that is not finished, which comes before one that is being solved', async ({
  page,
  myCube,
  stored,
}) => {
  await stored.seed({ mine: { state: ONE_TURN_LEFT } })
  await myCube.openStart()
  await myCube.restart.click()
  await myCube.paint.click()
  await myCube.paintFirstSquare('r')
  await expect(myCube.color('Rot')).toHaveText('2')
  await page.reload()
  await expect(myCube.fromBeforeText).toBeVisible()
  await myCube.restart.click()
  await expect(myCube.startText).toBeVisible()
  await myCube.paint.click()
  await expect(myCube.color('Rot')).toHaveText('1')
  await page.reload()
  await expect(page.getByText('Dann machen wir weiter.'), 'nothing was painted').toBeVisible()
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
  await expect(cube.arrows.left, 'the mouse shows every move').toHaveCount(0)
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
