import { RAVEN_TEXTS } from '../test-data/app'
import { expect, test } from './fixtures'

test('the butterfly flies from one place to the next inside the stage, also after the device is turned', async ({
  page,
  app,
  cube,
  scenery,
}) => {
  await page.clock.install()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await app.open()

  async function flyInsideStage() {
    const places = await scenery.followButterfly()
    // The picture of the cube fills the stage.
    const stage = (await cube.picture.boundingBox())!
    const outside = places.filter(
      ({ x, y, width, height }) =>
        x < stage.x - 1 ||
        y < stage.y - 1 ||
        x + width > stage.x + stage.width + 1 ||
        y + height > stage.y + stage.height + 1,
    )
    expect(outside).toEqual([])
    return places
  }

  const places = await flyInsideStage()
  const [first, last] = [places[0]!, places.at(-1)!]
  expect(Math.hypot(last.x - first.x, last.y - first.y)).toBeGreaterThan(30)
  await flyInsideStage()
  await page.setViewportSize({ width: 390, height: 844 })
  await flyInsideStage()
})

test('tree and butterfly only move when the device does not ask for less movement', async ({ page, app, scenery }) => {
  await page.clock.install()
  await app.open() // the fixtures ask for less movement
  await expect(scenery.butterfly).toBeVisible()
  await scenery.skipRest()
  expect(await scenery.movement()).toBe('still')
  // The setting can change while the app is open.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect.poll(scenery.treeMovement).toBe('forever')
  await scenery.followButterfly()
})

test('the raven says a sentence, aloud and in a bubble that goes away by itself or with the view', async ({
  page,
  app,
  scenery,
  sound,
}) => {
  await page.clock.install()
  await sound.watch()
  await app.open()

  await test.step('the keyboard reaches it after the menu', async () => {
    await app.entry('Über die App').focus()
    await page.keyboard.press('Tab')
    await expect(scenery.raven).toBeFocused()
  })
  // The key allows sound, so the mouse reads its text first.
  await expect.poll(sound.countPlayed).toBe(1)
  await expect(scenery.ravenSentence).toHaveCount(0)
  await scenery.raven.click()
  await expect(scenery.ravenSentence).toBeVisible()
  await expect.poll(sound.countPlayed).toBe(2)

  await test.step('another tap starts the time again', async () => {
    await page.clock.fastForward(4000)
    await scenery.raven.click()
    await page.clock.fastForward(4000)
    await expect(scenery.ravenSentence).toBeVisible()
    await page.clock.fastForward(3000)
    await expect(scenery.ravenSentence).toHaveCount(0)
  })

  await test.step('the sentence goes away when another view opens', async () => {
    await scenery.raven.click()
    await expect(scenery.ravenSentence).toBeVisible()
    await app.entry('Spielen').click()
    await expect(scenery.ravenSentence).toHaveCount(0)
  })
})

test('on small screens the raven is big enough to tap, and all it says fits into the picture', async ({
  page,
  app,
  cube,
  scenery,
}) => {
  await scenery.spreadRandomNumbers()
  for (const [width, height] of [
    [360, 640],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height })
    for (const address of ['', '#/spielen']) {
      await app.open(address)
      await expect(cube.picture).toBeInViewport({ ratio: 1 })
      const raven = (await scenery.raven.boundingBox())!
      expect(Math.min(raven.width, raven.height)).toBeGreaterThanOrEqual(44)
      const stage = (await cube.picture.boundingBox())!
      const unseen = new Set(RAVEN_TEXTS)
      for (let taps = 0; unseen.size && taps < 100; taps++) {
        const { sentence, box } = await scenery.tapRavenQuickly()
        if (unseen.delete(sentence)) {
          const name = `"${sentence}" at ${width}x${height}`
          expect.soft(box.x, name).toBeGreaterThanOrEqual(stage.x)
          expect.soft(box.y, name).toBeGreaterThanOrEqual(stage.y)
          expect.soft(box.x + box.width, name).toBeLessThanOrEqual(stage.x + stage.width)
          expect.soft(box.y + box.height, name).toBeLessThanOrEqual(stage.y + stage.height)
        }
      }
      expect([...unseen], 'sentences that never came').toEqual([])
    }
  }
})
