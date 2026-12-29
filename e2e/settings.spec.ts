import { ALL_CENTERS, BLANK, blankCube } from '../src/app/cube'
import { SAY } from '../src/app/texts'
import { ONE_TURN_LEFT } from '../test-data/cubes'
import { expect, test } from './fixtures'
import { recordingOf } from './support/sound'

test('deletes the stars and their smiles after asking, but not the unfinished cube', async ({
  app,
  settings,
  lessons,
  play,
  stored,
}) => {
  await stored.seed({ stars: [0, 1, 2], smiles: [1], play: { state: ONE_TURN_LEFT } })
  await app.open()
  await app.entry('Einstellungen').click()

  await test.step('"Nein, behalten" keeps the stars', async () => {
    await expect(settings.starCount(3)).toBeVisible()
    await settings.remove.click()
    await expect(settings.question).toBeVisible()
    await expect(settings.keep).toBeFocused()
    await settings.keep.click()
    await expect(settings.starCount(3)).toBeVisible()
    await expect(settings.remove).toBeFocused()
    await lessons.open('#/lernen')
    await expect(lessons.stations.getByRole('img', { name: 'geschafft' })).toHaveCount(3)
  })

  await test.step('"Ja, löschen" deletes them', async () => {
    await settings.openSettings()
    await settings.remove.click()
    await settings.confirm.click()
    await expect(settings.starCount(0)).toBeFocused()
    await expect(settings.remove).toBeDisabled()
    await lessons.open('#/lernen')
    await expect(lessons.stations.getByRole('img', { name: 'noch offen' })).toHaveCount(9)
  })

  await test.step('the unfinished cube is still there', async () => {
    await play.open('#/spielen')
    await expect(play.mixedText).toBeVisible()
  })
})

test('a double tap on "Sterne löschen" deletes nothing', async ({ page, settings, stored }) => {
  await stored.seed({ stars: [0, 1, 2] })
  await settings.openSettings()
  for (const [width, height] of [
    [360, 640],
    [390, 844],
    [1180, 820],
  ] as const) {
    await page.setViewportSize({ width, height })
    const size = (await settings.remove.boundingBox())!
    for (const [x, y] of [
      [0.1, 0.1],
      [0.9, 0.1],
      [0.1, 0.9],
      [0.9, 0.9],
    ] as const) {
      await settings.remove.dblclick({ position: { x: size.width * x, y: size.height * y } })
      // The second tap hits "Nein, behalten" or nothing, depending on whether the question needs two lines.
      if (await settings.question.isVisible()) {
        await settings.keep.click()
      }
      await expect(settings.starCount(3), `at ${width}x${height}, tapped at ${x}, ${y}`).toBeVisible()
    }
  }
})

test('the mouse reads by itself until this is turned off, also after a reload, and again once it is back on', async ({
  page,
  app,
  settings,
  sound,
  stored,
}) => {
  await settings.openSettings()
  await expect(settings.readsAloud('Ja')).toBeChecked()
  await settings.readsAloud('Nein').check()
  expect(await stored.read(), 'the format of the seeds').toEqual({ readsAloud: false })
  await page.reload()
  await expect(settings.readsAloud('Nein')).toBeChecked()

  const recordings = sound.listRequests()
  await app.back.click()
  await expect(app.title).toHaveText('Die Würfelmaus')
  await app.entry('Lernen').click()
  await expect(page.getByText(SAY.journeyStart)).toBeVisible()
  // The button still reads.
  // Its recording is the only one, so the text of the view before was not read.
  await app.readAloud.click()
  await expect.poll(() => recordings).toEqual([recordingOf(SAY.journeyStart)])

  await settings.openSettings()
  await settings.readsAloud('Ja').check()
  await app.back.click()
  await expect.poll(() => recordings.at(-1)).toBe(recordingOf(SAY.hello))
})

test('the reading stays off for this visit when the browser stores nothing', async ({ page, app, settings }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('refused')
    }
  })
  await settings.openSettings()
  await settings.readsAloud('Nein').check()
  await app.back.click()
  await app.entry('Einstellungen').click()
  await expect(settings.readsAloud('Nein')).toBeChecked()
})

test('"Mein Würfel" leads to the colors of the real cube, which are kept and used for painting', async ({
  page,
  cube,
  settings,
  myCube,
  stored,
}) => {
  await myCube.openStart()
  await myCube.settingsLink.click()
  await expect(settings.centers).toHaveValue('Orange, Blau, Rot')
  const standardCube = await cube.screenshot()
  const mirrored = 'Rot, Blau, Orange'
  await settings.centers.selectOption(mirrored)
  const mirroredCube = await cube.screenshot()
  expect(mirroredCube, 'the cube shows the choice at once').not.toBe(standardCube)
  expect(await stored.read(), 'the format of the seeds').toEqual({ centers: ALL_CENTERS[1] })
  await page.reload()
  await expect(settings.centers).toHaveValue(mirrored)
  expect(await cube.screenshot()).toBe(mirroredCube)

  await myCube.openPainting()
  await myCube.paintFirstSquare('r')
  await expect(myCube.color('Rot')).toHaveText('2')
  // 18 is the square at the top left of the front.
  expect((await stored.read()).draft?.state).toEqual(blankCube(ALL_CENTERS[1]!).with(18, 'r'))
})

test('other colors of the real cube delete the one that is not finished yet', async ({ settings, stored }) => {
  await stored.seed({ draft: { state: BLANK, photos: [null, null, null, null, null, null], painted: [] } })
  await settings.openSettings()
  await settings.centers.selectOption('Rot, Blau, Orange')
  expect(await stored.read()).toEqual({ centers: ALL_CENTERS[1], draft: null })
})
