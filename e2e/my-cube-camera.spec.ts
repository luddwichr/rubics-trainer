import type { Locator } from '@playwright/test'
import { ALL_CENTERS, apply, solvedCube } from '../src/app/cube'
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
  const tilted = [6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => yellow[i]!)
  await myCube.photographCube(camera, SHOWN.with(4, tilted))
  await expect(myCube.turn).toBeVisible()
  // Every single sticker counts, and the page shows them only as a drawing.
  expect(await stored.read(), 'the format of the seeds').toEqual({ mine: { state: MIXED } })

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

test('the camera picture covers raven and butterfly, and the camera is off after the user has left', async ({
  app,
  camera,
  myCube,
  scenery,
}) => {
  await camera.install()
  await myCube.openStart()
  await expect(scenery.butterfly).toBeVisible()
  await scenery.raven.click()
  await expect(scenery.ravenSentence).toBeVisible()

  await myCube.useCamera.press('Enter')
  await expect(myCube.photo, 'the keyboard focus goes to the main button').toBeFocused()
  expect(await camera.isOn()).toBe(true)
  await expect(scenery.raven).toBeHidden()
  await expect(scenery.butterfly).toBeHidden()
  await expect(scenery.ravenSentence, 'the raven falls silent').toHaveCount(0)

  await app.back.click()
  await expect.poll(camera.isOn).toBe(false)
  const starts = await camera.countStarts()
  await camera.setAppHidden(true)
  await camera.setAppHidden(false)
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

test('takes no photo without a camera, and starts the camera when the user comes back', async ({ camera, myCube }) => {
  await myCube.takeFirstPhoto(camera)
  await camera.setAppHidden(true)
  await camera.end()
  await myCube.photo.click()
  await expect(myCube.finishedPhotos).toHaveCount(1)
  expect(await camera.isOn()).toBe(false)
  await camera.setAppHidden(false)
  await expect.poll(camera.isOn).toBe(true)
})

test('takes no photo while the system mutes the camera', async ({ camera, myCube }) => {
  await myCube.takeFirstPhoto(camera)
  await camera.setMuted(true)
  await myCube.photo.click()
  await camera.setMuted(false)
  await myCube.photo.click()
  await expect(myCube.finishedPhotos, 'only the photo after the muted one counts').toHaveCount(2)
})

test('goes on with a paused camera picture when the user comes back', async ({ camera, myCube }) => {
  await myCube.takeFirstPhoto(camera)
  await camera.setAppHidden(true)
  await myCube.pausePicture()
  expect(await myCube.isPicturePaused()).toBe(true)
  await camera.setAppHidden(false)
  await expect.poll(myCube.isPicturePaused).toBe(false)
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

test('keeps the photos when the camera is refused while the app is hidden', async ({ camera, myCube }) => {
  await myCube.takeFirstPhoto(camera)
  await camera.refuseWhileHidden()
  await camera.end()
  await camera.setAppHidden(false)
  await myCube.waitForPicture()
  await expect(myCube.finishedPhotos).toHaveCount(1)
})

test('offers to paint the cube when a camera that has stopped does not start again', async ({ camera, myCube }) => {
  await myCube.takeFirstPhoto(camera)
  await camera.refuse()
  await camera.end()
  await expect(myCube.noCameraText).toBeVisible()
  await expect(myCube.paint).toBeVisible()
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
