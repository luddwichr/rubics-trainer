import { SPOTS } from './pages/cube'
import { expect, test } from './fixtures'

const { front, roof } = SPOTS

test('the first station teaches all turns with swipes in the direction of the arrow, and wins a star that smiles', async ({
  app,
  cube,
  lessons,
}) => {
  await lessons.open('#/lernen/0')
  await lessons.goToMove('rechts hoch')
  for (const [words, from, to] of [
    ['rechts hoch', front.rightColumn.low, front.rightColumn.high],
    ['rechts runter', front.rightColumn.high, front.rightColumn.low],
    ['oben nach links', front.topRow.right, front.topRow.left],
    ['oben nach rechts', front.topRow.left, front.topRow.right],
    ['vorne rechts herum', roof.left, roof.right],
    ['vorne links herum', roof.right, roof.left],
    ['links hoch', front.leftColumn.low, front.leftColumn.high],
    ['links runter', front.leftColumn.high, front.leftColumn.low],
  ] as const) {
    await expect(lessons.words).toHaveText(words)
    await cube.swipe(from, to)
  }
  await expect(lessons.words).toHaveText('Geschafft!')

  await lessons.next.click()
  await expect(lessons.pageDots(8)).toBeVisible()
  await lessons.next.click()
  await expect(app.title).toHaveText('1. Die Blume')
  await lessons.open('#/lernen')
  await expect(lessons.star(0, 'ohne Tipp geschafft')).toBeVisible()
})

test('"Weiter" and "Zurück" lead from page to page, and "Zurück" on the first one to all stations', async ({
  app,
  lessons,
}) => {
  await lessons.open('#/lernen/1')
  await lessons.next.press('Enter')
  await expect(lessons.pageDots(2)).toBeVisible()
  await expect(lessons.next, 'the keyboard focus stays').toBeFocused()
  await lessons.pageBack.click()
  await expect(lessons.pageDots(1)).toBeVisible()
  await lessons.pageBack.click()
  await expect(app.title).toHaveText('Lernen')
})

test('the keyboard focus goes from "Weiter" to "Dreh!" on the last page, and then to "Jetzt du!"', async ({
  lessons,
}) => {
  await lessons.open('#/lernen/1')
  await expect(lessons.pageDots(1)).toBeVisible()
  await lessons.goToLastPage()
  await lessons.pageBack.click()
  await lessons.next.press('Enter')
  await expect(lessons.startExercise).toBeVisible()
  await expect(lessons.turn).toBeFocused()
  await lessons.turn.press('Enter')
  await expect(lessons.words).toHaveText('rechts hoch')
  await expect(lessons.turn).toBeFocused()
  await lessons.turn.press('Enter')
  await expect(lessons.words).toHaveText('Geschafft!')
  await expect(lessons.startExercise).toBeFocused()
})

test('"Weiter" keeps calling for a tap once the turns are done, but not before, and not when the device asks for less movement', async ({
  page,
  lessons,
  sound,
}) => {
  await sound.watch()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await lessons.open('#/lernen/1')
  await lessons.next.click()
  await sound.skipToEnd()
  await expect(lessons.turn).toBeVisible()
  expect(await lessons.movementOf('Weiter'), 'after the reading, while a turn is left').toBe('still')
  await lessons.turn.click()
  await expect(lessons.words).toHaveText('Geschafft!')
  await expect.poll(() => lessons.movementOf('Weiter')).toBe('forever')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(() => lessons.movementOf('Weiter')).toBe('still')
})

test('all pictures of a trick are in sight on a phone, before and after a turn', async ({ page, app, lessons }) => {
  const phones = [
    { width: 360, height: 740 },
    { width: 390, height: 844 },
  ]
  const inSight = { pictures: true, words: true, startOfText: true }
  let tricks = 0
  for (let station = 3; station <= 9; station++) {
    await lessons.open(`#/lernen/${station}`)
    await expect(lessons.pageDots(1)).toBeVisible()
    await app.waitForFont()
    do {
      if (!(await lessons.trickName.isVisible())) {
        continue
      }
      tricks++
      const name = `station ${station}, trick page ${tricks}`
      for (const phone of phones) {
        await page.setViewportSize(phone)
        expect(await lessons.partsInSight(), `${name} at ${phone.width} px`).toEqual(inSight)
      }
      for (const phone of phones) {
        await page.setViewportSize(phone)
        await lessons.turnOnce()
        expect(await lessons.partsInSight(), `${name} at ${phone.width} px after a turn`).toEqual(inSight)
      }
    } while (await lessons.goOn())
  }
  expect(tricks, 'trick pages').toBe(17)
})

test('on a small phone, a turn without a trick brings its pictures into sight', async ({ page, lessons }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await lessons.open('#/lernen/8')
  await expect(lessons.words).toHaveText('auf den Kopf stellen')
  expect(await lessons.movesInSight()).toEqual({ pictures: false, words: false })
  await lessons.turn.click()
  await expect(lessons.words).toHaveText('Geschafft!')
  expect(await lessons.movesInSight()).toEqual({ pictures: true, words: true })
})

test('a wrong turn swings back, and the right one counts after that', async ({ page, cube, lessons }) => {
  await lessons.open('#/lernen/1')
  await lessons.next.click()
  await expect(lessons.words).toHaveText('rechts hoch')
  const before = await cube.screenshot()
  await cube.swipeAndHold(front.leftColumn.high, front.leftColumn.low)
  expect(await cube.screenshot(), 'the wrong side turns').not.toBe(before)
  await page.mouse.up()
  await expect.poll(() => cube.screenshot(), 'the side turns back').toBe(before)
  await expect(lessons.words).toHaveText('rechts hoch')
  // Swipes do not count while the cube is still swinging back.
  await expect(async () => {
    await cube.swipe(front.rightColumn.low, front.rightColumn.high)
    await expect(lessons.words).toHaveText('Geschafft!', { timeout: 500 })
  }).toPass()
})

test('a turn that is still running does not count on the next page', async ({ lessons }) => {
  await lessons.open('#/lernen/6')
  await lessons.goToMove('oben nach links')
  await lessons.tapDuringTurn('Weiter')
  // The only move of this page, so another turn would lead to "Geschafft!".
  await expect(lessons.words).toHaveText('ganzer Würfel nach links')
})

test('a swipe up or down turns the cube upside down when the arrow next to it asks for it', async ({
  page,
  cube,
  lessons,
}) => {
  await page.setViewportSize({ width: 412, height: 780 })
  await lessons.open('#/lernen/8')
  await expect(lessons.words).toHaveText('auf den Kopf stellen')
  const { arrow, squares } = await lessons.pictureOf('auf den Kopf stellen')
  expect(arrow.left, 'the arrow stands next to the cube').toBeGreaterThanOrEqual(squares.right)

  const { low, high } = front.middleColumn
  await cube.swipe(low, high)
  await expect(lessons.words).toHaveText('Geschafft!')
  await lessons.again.click()
  await expect(lessons.words).toHaveText('auf den Kopf stellen')
  await cube.swipe(high, low)
  await expect(lessons.words).toHaveText('Geschafft!')
})

test('a swipe to the side turns the whole cube when the arrow around it asks for it', async ({
  page,
  cube,
  lessons,
}) => {
  await page.setViewportSize({ width: 412, height: 780 })
  await lessons.open('#/lernen/6')
  await lessons.goToMove('oben nach links')
  const layer = await lessons.pictureOf('oben nach links')
  expect(layer.arrow.left, 'the arrow for a layer lies on the cube').toBeGreaterThan(layer.squares.left)
  expect(layer.arrow.right).toBeLessThan(layer.squares.right)

  await lessons.goToMove('ganzer Würfel nach links')
  const whole = await lessons.pictureOf('ganzer Würfel nach links')
  expect(whole.arrow.left, 'the arrow runs around the cube').toBeLessThan(whole.squares.left)
  expect(whole.arrow.right).toBeGreaterThan(whole.squares.right)
  await cube.swipe(front.middleRow.right, front.middleRow.left)
  await expect(lessons.words).toHaveText('Geschafft!')

  await test.step('a very long swipe counts as one turn, too', async () => {
    await lessons.again.click()
    await expect(lessons.words).toHaveText('ganzer Würfel nach links')
    await cube.swipe(SPOTS.right, front.middleRow.left)
    await expect(lessons.words).toHaveText('Geschafft!')
  })
})

test('the shortcut is an extra without a star or an exercise, and leads back to the stations', async ({
  app,
  lessons,
}) => {
  await lessons.open('#/lernen')
  const entry = lessons.stations.filter({ hasText: 'Die Abkürzung' })
  await expect(entry).toBeVisible()
  await expect(entry.getByRole('img')).toHaveCount(0)
  await lessons.open('#/lernen/9/ueben')
  await expect(app.title).toHaveText('Die Abkürzung')
  await expect(lessons.pageDots(1), 'instead of an exercise').toBeVisible()
  await lessons.pageBack.click()
  await entry.getByRole('link').click()
  await expect(app.title).toHaveText('Die Abkürzung')
  await lessons.goToLastPage()
  await lessons.button('Fertig').click()
  await expect(app.title).toHaveText('Lernen')
})

test('a station opens on the page where the user stopped, also after a reload', async ({
  page,
  app,
  lessons,
  stored,
}) => {
  await lessons.openStation(2)
  await lessons.next.click()
  await expect(lessons.pageDots(2)).toBeVisible()
  expect(await stored.read(), 'the format of the seeds').toEqual({ place: { station: 2, page: 1 } })
  await app.open('#/')
  await page.reload()
  await lessons.openStation(2)
  await expect(lessons.pageDots(2)).toBeVisible()
})

test('the next station is in sight in the list, whatever stars are won, and the top of the list once all are', async ({
  page,
  app,
  lessons,
  stored,
}) => {
  await app.open()
  for (const next of [0, 4, 8]) {
    await stored.replace({ stars: Array.from({ length: next }, (_, i) => i) })
    for (const [width, height] of [
      [412, 780],
      [360, 640],
      [844, 390],
    ] as const) {
      await page.setViewportSize({ width, height })
      await lessons.open('#/lernen')
      const station = lessons.stationLink(next)
      await expect(station, `with ${next} stars at ${width}x${height}`).toBeInViewport({ ratio: 1 })
      await app.open('#/')
      await expect(app.title).toHaveText('Die Würfelmaus')
    }
  }
  await page.setViewportSize({ width: 360, height: 640 })
  await stored.replace({ stars: [0, 1, 2, 3, 4, 5, 6, 7, 8] })
  await lessons.open('#/lernen')
  await expect(page.getByText('Du hast alle Sterne!')).toBeInViewport({ ratio: 1 })
})
