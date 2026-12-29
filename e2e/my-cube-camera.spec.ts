import type { Locator } from '@playwright/test'
import { ALL_CENTERS, BLANK, apply, solvedCube } from '../src/app/cube'
import { tiltSide } from '../src/app/scan-colors'
import { COLOR_NAMES } from '../src/app/texts'
import { MIXED } from '../test-data/cubes'
import { SPOTS } from './pages/cube'
import { SHOWN, sidesOf } from './support/fake-camera'
import { expect, test } from './fixtures'

/** Red and orange are the other way around. */
const MIRRORED = ALL_CENTERS[1]!

test('reads a real cube, also with a side that is tilted, and goes on with it after a reload', async ({
  page,
  camera,
  myCube,
  stored,
}) => {
  const yellow = SHOWN[4]!
  await myCube.photographCube(camera, SHOWN.with(4, [...tiltSide(yellow, 1)]))
  await expect(myCube.turn).toBeVisible()
  // Every single sticker counts, and the page shows them only as a drawing.
  expect(await stored.read(), 'the format of the seeds').toEqual({ mine: { state: MIXED }, draft: null })

  await page.reload()
  const question = page.getByText('Dann machen wir weiter.')
  await expect(question).toBeVisible()
  await myCube.restart.click()
  await expect(myCube.startText).toBeVisible()
  await page.reload()
  await expect(question, 'the old cube stays until there is a new one').toBeVisible()
  await myCube.goOn.click()
  await myCube.turnUntil('Fertig: Die Blume')
})

test('photos and painting go together, the newest counts, and everything is kept over a reload', async ({
  page,
  camera,
  cube,
  myCube,
  stored,
}) => {
  const front = SHOWN[0]!
  const wrong = front[0] === 'r' ? 'g' : 'r'
  // The camera sees the top left sticker of the front in a wrong color.
  const sides = SHOWN.with(0, front.with(0, wrong))
  await camera.install(sides)
  await myCube.openPainting()

  await test.step('a painted field stays with its sticker when the cube is turned', async () => {
    await cube.swipe(SPOTS.farRight, SPOTS.center)
    await myCube.paintFirstSquare('w')
    // The swipe has brought the right side to the front.
    const state = BLANK.with(9, 'w')
    const photos = Array.from({ length: 6 }, () => null)
    expect(await stored.read(), 'the format of the seeds').toEqual({ draft: { state, photos, painted: [9] } })
  })

  await test.step('the photo of a side replaces what was painted there', async () => {
    await myCube.useCamera.click()
    await myCube.photographSides(camera, sides, [0, 1])
    await expect(myCube.finishedPhotos).toHaveCount(2)
    const { draft } = await stored.read()
    expect(draft?.painted).toEqual([])
    expect(draft?.state.slice(9, 18)).toEqual(SHOWN[1])
  })

  await test.step('painting corrects the photo', async () => {
    await myCube.button('Anmalen').click()
    await myCube.paintFirstSquare(front[0]!)
  })

  await page.reload()
  await expect(myCube.fromBeforeText).toBeVisible()
  await myCube.goOn.click()

  await test.step('the camera goes on with the first side that is missing', async () => {
    await myCube.useCamera.click()
    await expect(page.getByText('Zeige mir die blaue Mitte.')).toBeVisible()
    await myCube.photographSides(camera, sides, [2, 3, 4, 5])
    await expect(page.getByText('Sieht dein Würfel genauso aus?')).toBeVisible()
  })

  await test.step('a side of a complete cube can be photographed again', async () => {
    await myCube.useCamera.click()
    await expect(page.getByText('Welche Seite möchtest du neu fotografieren?')).toBeVisible()
    await expect(myCube.photo, 'no side can be replaced by accident').toBeDisabled()
    await myCube.photos.nth(5).click()
    await myCube.photographSides(camera, sides, [5])
    await expect(page.getByText('Sieht dein Würfel genauso aus?')).toBeVisible()
    await myCube.done.click()
    await expect(myCube.turn).toBeVisible()
    expect(await stored.read()).toEqual({ mine: { state: MIXED }, draft: null })
  })
})

test('asks for the sides in the order of the chosen colors', async ({ page, camera, myCube, stored }) => {
  await stored.seed({ centers: MIRRORED })
  await myCube.takeFirstPhoto(camera)
  await expect(page.getByText('Zeige mir die rote Mitte.')).toBeVisible()
})

test('reads a cube with the chosen colors', async ({ camera, myCube, stored }) => {
  const state = apply(solvedCube(MIRRORED), 'R U F')
  await stored.seed({ centers: MIRRORED })
  await myCube.photographCube(camera, sidesOf(state))
  await expect(myCube.turn).toBeVisible()
  expect((await stored.read()).mine?.state).toEqual(state)
})

test('the camera picture covers raven and tree, and the camera is off after the user has left', async ({
  app,
  camera,
  myCube,
  scenery,
}) => {
  await camera.install()
  await myCube.openStart()
  await expect(scenery.tree).toBeVisible()
  await scenery.raven.click()
  await expect(scenery.ravenSentence).toBeVisible()

  await myCube.useCamera.press('Enter')
  await expect(myCube.photo, 'the keyboard focus goes to the main button').toBeFocused()
  expect(await camera.isOn()).toBe(true)
  await expect(scenery.raven).toBeHidden()
  await expect(scenery.tree).toBeHidden()
  await expect(scenery.ravenSentence, 'the raven falls silent').toHaveCount(0)

  await app.back.click()
  await expect.poll(camera.isOn).toBe(false)
  const starts = await camera.countStarts()
  await app.setHidden(true)
  await app.setHidden(false)
  expect(await camera.countStarts(), 'coming back to another view does not start it').toBe(starts)
  expect(await camera.isOn()).toBe(false)
})

test('the camera stays off when the user left while it was starting', async ({ app, camera, myCube }) => {
  await camera.install()
  await myCube.openStart()
  const allowCamera = await camera.holdNextStart()
  await myCube.useCamera.click()
  await app.back.click()
  await expect(app.entry('Lernen')).toBeVisible()
  await allowCamera()
  await expect.poll(camera.countStarts).toBe(1)
  await expect.poll(camera.isOn).toBe(false)
})

test('shows the first side also when the user leaves the app for a moment during the start', async ({
  app,
  camera,
  myCube,
}) => {
  await camera.install()
  await myCube.openStart()
  const allowCamera = await camera.holdNextStart()
  await myCube.useCamera.click()
  await app.setHidden(true)
  await app.setHidden(false)
  await allowCamera()
  await expect(myCube.photo).toBeVisible()
  expect(await camera.countStarts()).toBe(1)
})

test('a tap on a photo takes it again, and then goes on with the side that is still missing', async ({
  page,
  camera,
  myCube,
}) => {
  await myCube.takeFirstPhoto(camera)
  const missing = page.getByText('Zeige mir die orange Mitte.')
  await expect(missing).toBeVisible()
  await myCube.finishedPhotos.click()
  await expect(page.getByText('Zeige mir die grüne Mitte.')).toBeVisible()
  await myCube.photo.click()
  await expect(missing).toBeVisible()
  await expect(myCube.finishedPhotos).toHaveCount(1)
})

test('starts a camera that has stopped again and keeps the photos', async ({ camera, myCube }) => {
  await myCube.takeFirstPhoto(camera)
  await camera.end()
  await expect.poll(camera.isOn).toBe(true)
  await myCube.waitForPicture()
  await myCube.photo.click()
  await expect(myCube.finishedPhotos).toHaveCount(2)
})

test('turns the camera off while the app is hidden, and on again when the user comes back', async ({
  app,
  camera,
  myCube,
}) => {
  await myCube.takeFirstPhoto(camera)
  expect(await camera.isOn()).toBe(true)
  await app.setHidden(true)
  expect(await camera.isOn()).toBe(false)
  await myCube.photo.click()
  await expect(myCube.finishedPhotos, 'no photo without a camera').toHaveCount(1)

  await app.setHidden(false)
  await expect.poll(camera.isOn).toBe(true)
  await myCube.waitForPicture()
  await myCube.photo.click()
  await expect(myCube.finishedPhotos).toHaveCount(2)
})

test('the camera stays off when the app was hidden while it was starting, until the user comes back', async ({
  app,
  camera,
  myCube,
}) => {
  await camera.install()
  await myCube.openStart()
  const allowCamera = await camera.holdNextStart()
  await myCube.useCamera.click()
  await app.setHidden(true)
  await allowCamera()
  await expect.poll(camera.countStarts).toBe(1)
  await expect.poll(camera.isOn).toBe(false)

  await app.setHidden(false)
  await expect(myCube.photo).toBeVisible()
  expect(await camera.isOn()).toBe(true)
})

test('takes no photo while the system mutes the camera, and keeps showing the last colors', async ({
  page,
  camera,
  myCube,
}) => {
  await page.clock.install()
  await myCube.takeFirstPhoto(camera)
  await expect.poll(() => myCube.seenColors()).toEqual(SHOWN[0])
  await camera.setMuted(true)
  await page.clock.runFor(1000)
  expect(await myCube.seenColors()).toEqual(SHOWN[0])
  await myCube.photo.click()
  await camera.setMuted(false)
  await myCube.photo.click()
  await expect(myCube.finishedPhotos, 'only the photo after the muted one counts').toHaveCount(2)
})

for (const how of ['pause', 'end'] as const) {
  test(`keeps the photos when the camera is disturbed while it starts again (${how})`, async ({ camera, myCube }) => {
    await myCube.takeFirstPhoto(camera)
    await camera.disturb(how)
    await camera.end()
    await myCube.waitForPicture()
    await myCube.photo.click()
    await expect(myCube.finishedPhotos).toHaveCount(2)
  })
}

test('shows the first side also when the very first start is disturbed', async ({ camera, myCube }) => {
  await camera.install()
  await myCube.openStart()
  await camera.disturb('pause')
  await myCube.useCamera.click()
  await expect(myCube.photo).toBeVisible()
})

test('keeps the photos when the camera is refused while the app is hidden', async ({ app, camera, myCube }) => {
  await myCube.takeFirstPhoto(camera)
  await camera.refuseWhileHidden()
  await camera.end()
  await app.setHidden(false)
  await myCube.waitForPicture()
  await expect(myCube.finishedPhotos).toHaveCount(1)
})

test('keeps the photo and offers to paint the cube when a camera that has stopped does not start again', async ({
  camera,
  myCube,
}) => {
  await myCube.takeFirstPhoto(camera)
  await camera.refuse()
  await camera.end()
  await expect(myCube.noCameraText).toBeVisible()
  await myCube.paint.click()
  const front = SHOWN[0]!
  const color = front.find((c) => c !== 'g')!
  // One more for the middle of its own side
  const count = front.filter((c) => c === color).length + 1
  await expect(myCube.color(COLOR_NAMES[color]), 'the photo is kept').toHaveText(String(count))
})

test('gives up on a camera that stops after every start', async ({ camera, myCube }) => {
  await myCube.takeFirstPhoto(camera)
  await camera.disturb('end', 'always')
  await camera.end()
  await expect(myCube.noCameraText).toBeVisible()
})

test('gives up on a camera that never shows a picture', async ({ page, camera, myCube }) => {
  await page.clock.install()
  await camera.install()
  await myCube.openStart()
  await camera.neverShowPicture()
  await myCube.useCamera.click()
  await expect.poll(myCube.hasCamera).toBe(true)
  await page.clock.fastForward(5000)
  await expect(myCube.noCameraText).toBeVisible()
})

test('without a camera the cube can be painted', async ({ camera, cube, myCube }) => {
  await myCube.openStart()
  await camera.refuse()
  await myCube.useCamera.press('Enter')
  await expect(myCube.noCameraText).toBeVisible()
  await expect(myCube.again).toBeVisible()
  await expect(myCube.paint, 'the keyboard focus goes to the main button').toBeFocused()
  await myCube.again.press('Enter')
  await expect(myCube.paint, 'also when the camera fails again').toBeFocused()
  await myCube.paint.click()
  await myCube.color('Rot').click()
  await expect(myCube.color('Rot')).toHaveText('1')
  await cube.tap(SPOTS.front.topRightSticker)
  await expect(myCube.color('Rot')).toHaveText('2')
  await myCube.button('Umdrehen').click()
  // Taps do not count while the cube is still turning.
  await expect(async () => {
    await cube.tap(SPOTS.front.topRightSticker)
    await expect(myCube.color('Rot'), 'another square is in the same place').toHaveText('3', { timeout: 300 })
  }).toPass()
})

test('the photos and the colors are big enough to tap on small phones', async ({ page, camera, myCube }) => {
  await camera.install()
  await page.setViewportSize({ width: 360, height: 640 })
  await myCube.openStart()
  await myCube.useCamera.click()
  const expectBigEnough = async (buttons: Locator) => {
    await expect(buttons).toHaveCount(6)
    for (const button of await buttons.all()) {
      const { x, width, height } = (await button.boundingBox())!
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(44)
      expect(x + width).toBeLessThanOrEqual(360)
    }
  }
  await expectBigEnough(myCube.photos)
  await myCube.button('Anmalen').click()
  await expectBigEnough(myCube.colors)
})
