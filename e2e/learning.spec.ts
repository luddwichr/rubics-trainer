import type { Page } from '@playwright/test'
// @ts-expect-error The app is plain JavaScript without types.
import { apply } from '../dist/js/cube.js'
// @ts-expect-error The app is plain JavaScript without types.
import { exerciseFor } from '../dist/js/lessons.js'
// @ts-expect-error The app is plain JavaScript without types.
import { solve } from '../dist/js/solver.js'
import { BESIDE, RIGHT, countPlayed, expect, interruptNextSwipe, skipReading, swipe, test, turnUntil } from './fixtures'

test('the first station teaches all turns with swipes in the direction of the arrow', async ({ page }) => {
  await page.goto('./#/lernen/0')
  for (let i = 0; i < 6; i++) {
    await page.getByRole('button', { name: 'Weiter' }).click()
  }
  const words = page.locator('.move-words')
  const left = { low: [-1, -0.8, 1.5], high: [-1, 0.8, 1.5] }
  const top = { left: [-0.8, 1, 1.5], right: [0.8, 1, 1.5] }
  const roof = { left: [-0.8, 1.5, 1], right: [0.8, 1.5, 1] }
  const turns: [string, number[], number[]][] = [
    ['rechts hoch', RIGHT.low, RIGHT.high],
    ['rechts runter', RIGHT.high, RIGHT.low],
    ['oben nach links', top.right, top.left],
    ['oben nach rechts', top.left, top.right],
    ['vorne rechts herum', roof.left, roof.right],
    ['vorne links herum', roof.right, roof.left],
    ['links hoch', left.low, left.high],
    ['links runter', left.high, left.low],
  ]
  for (const [text, from, to] of turns) {
    await expect(words).toHaveText(text)
    await swipe(page, from, to)
  }
  await expect(words).toHaveText('Geschafft!')
})

test('"Weiter" keeps calling for a tap once the turns are done', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./#/lernen/1')
  const next = page.getByRole('button', { name: 'Weiter' })
  await next.click()
  await expect(next).toHaveCSS('animation-name', 'none')
  await page.getByRole('button', { name: 'Dreh!' }).click()
  await expect(page.locator('.move-words')).toHaveText('Geschafft!')
  await expect(next).toHaveCSS('animation-name', 'call')
  await expect(next).toHaveCSS('animation-iteration-count', 'infinite')
})

test('"Weiter" calls for a tap once Pippa has read a page without turns', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./#/lernen/0')
  const endReading = await skipReading(page)
  const next = page.getByRole('button', { name: 'Weiter' })
  await next.click()
  await expect(page.getByRole('list', { name: 'Seite 2 von' })).toBeVisible()
  await expect(next).toHaveCSS('animation-name', 'none')
  await endReading()
  await expect(next).toHaveCSS('animation-name', 'call')
})

test('"Weiter" calls for a tap after "Vorlesen" has read to the end, not when it interrupts', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./#/lernen/0')
  const played = await countPlayed(page)
  const endReading = await skipReading(page)
  const next = page.getByRole('button', { name: 'Weiter' })
  await next.click()
  await expect.poll(played).toBe(1)
  await page.getByRole('button', { name: 'Vorlesen' }).click()
  await expect.poll(played).toBe(2)
  await expect(next).toHaveCSS('animation-name', 'none')
  await endReading()
  await expect(next).toHaveCSS('animation-name', 'call')
})

test('"Weiter" does not call for a tap after the reading while turns are left', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./#/lernen/1')
  const endReading = await skipReading(page)
  const next = page.getByRole('button', { name: 'Weiter' })
  await next.click()
  await endReading()
  await expect(page.getByRole('button', { name: 'Dreh!' })).toBeVisible()
  await expect(next).toHaveCSS('animation-name', 'none')
})

test('"Weiter" does not move when the device asks for less movement', async ({ page }) => {
  await page.goto('./#/lernen/1')
  const next = page.getByRole('button', { name: 'Weiter' })
  await next.click()
  await page.getByRole('button', { name: 'Dreh!' }).click()
  await expect(page.locator('.move-words')).toHaveText('Geschafft!')
  await expect(next).toHaveCSS('animation-name', 'none')
})

test('the way to the next station calls for a tap once the exercise is won', async ({ page }) => {
  await page.goto('./#/lernen/1/ueben')
  await turnUntil(page, /Juhu/)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.getByRole('button', { name: 'Nächste Station' })).toHaveCSS('animation-name', 'call')
})

/** Which parts of a lesson page are in the visible part of the panel, above the buttons */
const partsInSight = (page: Page) =>
  page.evaluate(() => {
    const top = document.querySelector('.panel')!.getBoundingClientRect().top
    const bottom = document.querySelector('.toolbar')!.getBoundingClientRect().top
    const isInSight = (selector: string) => {
      const box = document.querySelector(selector)!.getBoundingClientRect()
      return box.top >= top && box.bottom <= bottom
    }
    return {
      pictures: isInSight('.strip'),
      words: isInSight('.move-words'),
      startOfText: document.querySelector('.bubble p')!.getBoundingClientRect().top < bottom,
    }
  })

for (const [width, height] of [
  [360, 740],
  [390, 844],
] as const) {
  test(`at ${width}x${height} all pictures of a trick are in sight, before and after a turn`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const next = page.getByRole('button', { name: 'Weiter' })
    let tricks = 0
    for (let station = 3; station <= 9; station++) {
      await page.goto(`./#/lernen/${station}`)
      await expect(page.getByRole('list', { name: 'Seite 1 von' })).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      for (let isLast = false; !isLast;) {
        if (await page.locator('.panel h2').isVisible()) {
          tricks++
          const inSight = { pictures: true, words: true, startOfText: true }
          const name = `station ${station}, trick page ${tricks}`
          expect(await partsInSight(page), name).toEqual(inSight)
          await page.getByRole('button', { name: 'Dreh!' }).click()
          await expect(page.locator('.strip .done')).toHaveCount(1)
          expect(await partsInSight(page), `${name} after a turn`).toEqual(inSight)
        }
        isLast = !(await next.isVisible())
        if (!isLast) {
          await next.click()
        }
      }
    }
    expect(tricks, 'trick pages').toBe(17)
  })
}

test('on a very small phone, a turn without a trick brings its pictures into sight', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./#/lernen/1')
  await page.getByRole('button', { name: 'Weiter' }).click()
  expect((await partsInSight(page)).pictures).toBe(false)
  await page.getByRole('button', { name: 'Dreh!' }).click()
  await expect(page.locator('.move-words')).toHaveText('Geschafft!')
  expect(await partsInSight(page)).toMatchObject({ pictures: true, words: true })
})

test('a wrong turn in a lesson swings back', async ({ page }) => {
  await page.goto('./#/lernen/1')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await swipe(page, [-1, 0.8, 1.5], [-1, -0.8, 1.5])
  await expect(page.locator('.move-words')).toHaveText('rechts hoch')
  // Swipes do not count while the cube is still swinging back.
  await expect(async () => {
    await swipe(page, RIGHT.low, RIGHT.high)
    await expect(page.locator('.move-words')).toHaveText('Geschafft!', { timeout: 500 })
  }).toPass()
})

test('the back button of a station leads to the page before', async ({ page }) => {
  await page.goto('./#/lernen/1')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByRole('list', { name: 'Seite 2 von' })).toBeVisible()
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(page.getByRole('list', { name: 'Seite 1 von' })).toBeVisible()
})

test('the back button on the first page of a station leads to all stations', async ({ page }) => {
  await page.goto('./#/lernen/1')
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(page.getByRole('heading', { name: 'Lernen' })).toBeVisible()
})

for (let station = 1; station <= 8; station++) {
  test(`station ${station}: all pages, then the exercise wins a star`, async ({ page }) => {
    await page.goto(`./#/lernen/${station}`)
    const next = page.getByRole('button', { name: 'Weiter' })
    while (await next.isVisible()) {
      await next.click()
    }
    await page.getByRole('button', { name: 'Jetzt du!' }).click()
    await expect(page.getByText('Jetzt bist du dran!')).toBeVisible()
    await turnUntil(page, /Juhu/)
    await page.goto('./#/lernen')
    await expect(page.getByRole('listitem').nth(station).getByRole('img', { name: 'geschafft' })).toBeVisible()
  })
}

test('the shortcut is an extra without a star or an exercise, and leads back to the stations', async ({ page }) => {
  await page.goto('./#/lernen')
  const entry = page.getByRole('listitem').filter({ hasText: 'Die Abkürzung' })
  await expect(entry.getByRole('img')).toHaveCount(0)
  await entry.getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'Die Abkürzung' })).toBeVisible()
  const next = page.getByRole('button', { name: 'Weiter' })
  while (await next.isVisible()) {
    await next.click()
  }
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(page.getByRole('heading', { name: 'Lernen' })).toBeVisible()
})

test('the address of an exercise for the shortcut shows its first page', async ({ page }) => {
  await page.goto('./#/lernen/9/ueben')
  await expect(page.getByRole('heading', { name: 'Die Abkürzung' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Seite 1 von' })).toBeVisible()
})

test('a turn that is still running does not count on the next page', async ({ page }) => {
  await page.goto('./#/lernen/1')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.locator('.move-words')).toHaveText('rechts hoch')
  await page.evaluate(async () => {
    const click = (text: string) =>
      [...document.querySelectorAll<HTMLElement>('.toolbar button')].find((b) => b.textContent === text)!.click()
    click('Dreh!')
    await new Promise(requestAnimationFrame)
    click('Weiter')
    // Long enough for the turn of the page before to end
    for (let frame = 0; frame < 20; frame++) {
      await new Promise(requestAnimationFrame)
    }
  })
  await expect(page.locator('.move-words')).toHaveText('vorne rechts herum')
  await expect(page.locator('.strip .done')).toHaveCount(0)
})

/** Opens a station the way a child does, from the list of all stations. */
async function openStation(page: Page, station: number) {
  await page.goto('./#/lernen')
  await page.getByRole('listitem').nth(station).getByRole('link').click()
}

/** The cube of the exercise that the app has kept */
const keptCube = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('wuerfelmaus')!).place.exercise.state.join('') as string)

/**
 * Makes the first turn of an exercise and returns the cube after it.
 * Not for station 1, because one turn can be enough to finish a random cube there.
 */
async function startExercise(page: Page) {
  await page.getByRole('button', { name: 'Tipp', exact: true }).click()
  await page.getByRole('button', { name: 'Dreh!' }).click()
  await expect(page.getByRole('button', { name: 'Zug zurück' })).toBeEnabled()
  return keptCube(page)
}

test('a station opens on the page where the user stopped, also after a reload', async ({ page }) => {
  await openStation(page, 2)
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByRole('list', { name: 'Seite 2 von' })).toBeVisible()
  await page.goto('./#/')
  await page.reload()
  await openStation(page, 2)
  await expect(page.getByRole('list', { name: 'Seite 2 von' })).toBeVisible()
})

test('a station opens its unfinished exercise with the same cube, also after a reload', async ({ page }) => {
  await page.goto('./#/lernen/2/ueben')
  const cube = await startExercise(page)
  await page.goto('./#/')
  await page.reload()
  await openStation(page, 2)
  await expect(page.getByText('Jetzt bist du dran!')).toBeVisible()
  expect(await keptCube(page)).toBe(cube)
  await turnUntil(page, /Juhu/)
})

test('"Erklären" starts on the first page and keeps the cube of the exercise', async ({ page }) => {
  await page.goto('./#/lernen/2/ueben')
  const cube = await startExercise(page)
  await page.getByRole('button', { name: 'Erklären' }).click()
  await expect(page.getByRole('list', { name: 'Seite 1 von' })).toBeVisible()
  const next = page.getByRole('button', { name: 'Weiter' })
  while (await next.isVisible()) {
    await next.click()
  }
  await page.getByRole('button', { name: 'Jetzt du!' }).click()
  await expect(page.getByText('Jetzt bist du dran!')).toBeVisible()
  expect(await keptCube(page)).toBe(cube)
})

test('opening another station forgets the place in the one before', async ({ page }) => {
  await page.goto('./#/lernen/3/ueben')
  await expect(page.getByText('Jetzt bist du dran!')).toBeVisible()
  await openStation(page, 2)
  await expect(page.getByRole('list', { name: 'Seite 1 von' })).toBeVisible()
  await openStation(page, 3)
  await expect(page.getByRole('list', { name: 'Seite 1 von' })).toBeVisible()
})

test('a station starts from the front again once its exercise is won', async ({ page }) => {
  await page.goto('./#/lernen/1/ueben')
  await turnUntil(page, /Juhu/)
  await openStation(page, 1)
  await expect(page.getByRole('list', { name: 'Seite 1 von' })).toBeVisible()
})

/** Opens the exercise of the first flower with a cube that one turn finishes, and with the given stars. */
async function openAlmostDone(page: Page, won: { stars?: number[]; smiles?: number[] } = {}) {
  await page.goto('./#/lernen')
  const state = apply(
    exerciseFor(1, () => ['R', 'U', 'F']),
    ['R'],
  )
  await page.evaluate(
    (stored) => {
      localStorage.setItem('wuerfelmaus', JSON.stringify(stored))
    },
    { ...won, place: { station: 1, exercise: { state } } },
  )
  await page.goto('./#/lernen/1/ueben')
  await expect(page.getByText('Jetzt bist du dran!')).toBeVisible()
}

const keyFor = (move: string) =>
  move.endsWith("'") ? `Shift+${move.charAt(0).toUpperCase()}` : move.charAt(0).toLowerCase()

async function askForTip(page: Page) {
  await page.getByRole('button', { name: 'Tipp', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Dreh!' })).toBeVisible()
}

async function expectStar(page: Page, name: string) {
  await page.goto('./#/lernen')
  await expect(page.getByRole('listitem').nth(1).getByRole('img', { name, exact: true })).toBeVisible()
}

test('an exercise without a tip makes the star smile', async ({ page }) => {
  await openAlmostDone(page)
  await page.keyboard.press('Shift+R')
  await expect(page.getByText('Das hast du ganz ohne Tipp geschafft!')).toBeVisible()
  await expectStar(page, 'ohne Tipp geschafft')
})

test('an exercise with a tip wins a star that does not smile, also after a reload', async ({ page }) => {
  await openAlmostDone(page)
  await askForTip(page)
  await page.reload()
  await expect(page.getByText('Jetzt bist du dran!')).toBeVisible()
  await page.keyboard.press('Shift+R')
  await expect(page.getByText('Schaffst du es auch ohne Tipp?')).toBeVisible()
  await expectStar(page, 'geschafft')
})

test('"Neu anfangen" gives a new chance for a smile after a tip', async ({ page }) => {
  await openAlmostDone(page)
  await askForTip(page)
  await page.getByRole('button', { name: 'Neu anfangen' }).click()
  await expect(page.getByRole('button', { name: 'Tipp', exact: true })).toBeVisible()
  const { steps }: { steps: { moves: string[] }[] } = solve([...(await keptCube(page))], 1)
  const moves = steps.flatMap((step) => step.moves)
  let cube = await keptCube(page)
  for (const move of moves.slice(0, -1)) {
    await page.keyboard.press(keyFor(move))
    cube = apply(cube.split(''), [move]).join('')
    await expect.poll(() => keptCube(page)).toBe(cube)
  }
  await page.keyboard.press(keyFor(moves.at(-1)!))
  await expect(page.getByText('Das hast du ganz ohne Tipp geschafft!')).toBeVisible()
})

test('the star of the first station smiles, because the station has no exercise', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('wuerfelmaus', JSON.stringify({ stars: [0] })))
  await page.goto('./#/lernen')
  const first = page.getByRole('listitem').first()
  await expect(first.getByRole('img', { name: 'ohne Tipp geschafft' })).toBeVisible()
})

test('a star keeps its smile when the exercise is won again with a tip', async ({ page }) => {
  await openAlmostDone(page, { stars: [1], smiles: [1] })
  await askForTip(page)
  await page.keyboard.press('Shift+R')
  await expect(page.getByText('Juhu, geschafft!')).toBeVisible()
  await expect(page.getByText('Schaffst du es auch ohne Tipp?')).toBeHidden()
  await expectStar(page, 'ohne Tipp geschafft')
})

test('"Neu anfangen" brings a new cube into the exercise', async ({ page }) => {
  await page.goto('./#/lernen/3/ueben')
  const cube = await startExercise(page)
  await page.getByRole('button', { name: 'Neu anfangen' }).click()
  await expect(page.getByRole('button', { name: 'Zug zurück' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Tipp', exact: true })).toBeVisible()
  expect(await keptCube(page)).not.toBe(cube)
})

test('a turn that is still running does not count after "Neu anfangen"', async ({ page }) => {
  await page.goto('./#/lernen/3/ueben')
  await page.getByRole('button', { name: 'Tipp', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Dreh!' })).toBeVisible()
  const [before, after] = await page.evaluate(async () => {
    const click = (text: string) =>
      [...document.querySelectorAll<HTMLElement>('.toolbar button')].find((b) => b.textContent === text)!.click()
    const kept = () => JSON.parse(localStorage.getItem('wuerfelmaus')!).place.exercise.state.join('') as string
    click('Dreh!')
    await new Promise(requestAnimationFrame)
    click('Neu anfangen')
    const newCube = kept()
    // Long enough for the turn of the old cube to end
    for (let frame = 0; frame < 20; frame++) {
      await new Promise(requestAnimationFrame)
    }
    return [newCube, kept()]
  })
  expect(after).toBe(before)
  await expect(page.getByRole('button', { name: 'Zug zurück' })).toBeDisabled()
})

test('Pippa does not praise the new cube after "Neu anfangen"', async ({ page }) => {
  await page.goto('./#/lernen')
  const flowerOneTurnAway = apply(
    exerciseFor(1, () => ['R', 'U', 'F']),
    'R',
  )
  await page.evaluate((state) => {
    localStorage.setItem('wuerfelmaus', JSON.stringify({ place: { station: 2, exercise: { state } } }))
  }, flowerOneTurnAway)
  await page.goto('./#/lernen/2/ueben')
  await page.keyboard.press('Shift+R')
  await expect(page.getByText('Fertig: Die Blume')).toBeVisible()
  await page.getByRole('button', { name: 'Neu anfangen' }).click()
  await expect(page.getByText('Jetzt bist du dran!')).toBeVisible()
  await expect(page.getByText('Fertig: Die Blume')).toBeHidden()
})

for (const [width, height] of [
  [412, 780],
  [320, 568],
  [844, 390],
] as const) {
  test(`at ${width}x${height} the next station is in sight, whatever stars are won`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('./')
    for (let next = 0; next <= 8; next++) {
      const stars = Array.from({ length: next }, (_, i) => i)
      await page.evaluate((won) => localStorage.setItem('wuerfelmaus', JSON.stringify({ stars: won })), stars)
      await page.goto('./#/lernen')
      const station = page.getByRole('listitem').nth(next).getByRole('link')
      await expect(station, `with ${next} stars`).toBeInViewport({ ratio: 1 })
      await page.goto('./#/')
      await expect(page.getByRole('heading', { name: 'Die Würfelmaus' })).toBeVisible()
    }
  })
}

test('the list of stations starts at the top when all stars are won', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('wuerfelmaus', JSON.stringify({ stars: [0, 1, 2, 3, 4, 5, 6, 7, 8] })))
  await page.goto('./#/lernen')
  await expect(page.getByText('Du hast alle Sterne!')).toBeInViewport({ ratio: 1 })
})

const FRONT = { low: [0, -1, 1.5], high: [0, 1, 1.5], left: [-1, 0, 1.5], right: [1, 0, 1.5] }

for (const [way, from, to] of [
  ['up', FRONT.low, FRONT.high],
  ['down', FRONT.high, FRONT.low],
] as const) {
  test(`a swipe ${way} over the cube turns it upside down when the arrow asks for it`, async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 780 })
    await page.goto('./#/lernen/8')
    const words = page.locator('.move-words')
    await expect(words).toHaveText('auf den Kopf stellen')
    await swipe(page, from, to)
    await expect(words).toHaveText('Geschafft!')
  })
}

test('short swipes do not add up to a headstand in an exercise with a tip', async ({ page }) => {
  await page.goto('./#/lernen/8/ueben')
  await page.getByRole('button', { name: 'Tipp', exact: true }).click()
  const words = page.locator('.move-words')
  await expect(words).toHaveText('auf den Kopf stellen')
  const undo = page.getByRole('button', { name: 'Zug zurück' })
  for (let i = 0; i < 3; i++) {
    await swipe(page, [0, -0.3, 1.5], [0, 0.3, 1.5])
    await expect(undo).toBeDisabled()
  }
  await swipe(page, FRONT.low, FRONT.high)
  await expect(undo).toBeEnabled()
})

test('a long swipe next to the cube turns it upside down in an exercise without a tip', async ({ page }) => {
  await page.goto('./#/lernen/8/ueben')
  const undo = page.getByRole('button', { name: 'Zug zurück' })
  await expect(undo).toBeDisabled()
  await swipe(page, BESIDE.low, BESIDE.high)
  await expect(undo).toBeEnabled()
})

test('an interrupted swipe does not turn the cube upside down later', async ({ page }) => {
  await page.goto('./#/lernen/8/ueben')
  await page.getByRole('button', { name: 'Tipp', exact: true }).click()
  await expect(page.locator('.move-words')).toHaveText('auf den Kopf stellen')
  await interruptNextSwipe(page)
  await swipe(page, FRONT.low, FRONT.high)
  await swipe(page, [0, -0.3, 1.5], [0, 0.3, 1.5])
  await expect(page.getByRole('button', { name: 'Zug zurück' })).toBeDisabled()
})

test('a swipe to the side over the cube turns the whole cube when the arrow asks for it', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 780 })
  await page.goto('./#/lernen/6')
  const words = page.locator('.move-words')
  while (!(await page.getByText('ganzer Würfel nach links').isVisible())) {
    await page.getByRole('button', { name: 'Weiter' }).click()
  }
  await swipe(page, FRONT.right, FRONT.left)
  await expect(words).toHaveText('Geschafft!')
})

/** Whether the arrow in the picture of a move lies on the squares of the cube, and not next to them */
const isArrowOnCube = (page: Page, move: string) =>
  page
    .locator('.strip')
    .getByRole('img', { name: move })
    .first()
    .evaluate((picture) => {
      const arrow = picture.querySelector('.arrow')!.getBoundingClientRect()
      return [...picture.querySelectorAll('.cell')].some((cell) => {
        const { left, right, top, bottom } = cell.getBoundingClientRect()
        return left < arrow.right && right > arrow.left && top < arrow.bottom && bottom > arrow.top
      })
    })

/** Whether the arrow in the picture of a move starts and ends beyond the sides of the cube */
const isArrowAroundCube = (page: Page, move: string) =>
  page
    .locator('.strip')
    .getByRole('img', { name: move })
    .first()
    .evaluate((picture) => {
      const edges = (selector: string) => {
        const boxes = [...picture.querySelectorAll(selector)].map((node) => node.getBoundingClientRect())
        return { left: Math.min(...boxes.map((b) => b.left)), right: Math.max(...boxes.map((b) => b.right)) }
      }
      const [arrow, cube] = [edges('.arrow, .round'), edges('.cell')]
      return arrow.left < cube.left && arrow.right > cube.right
    })

test('the arrow for a turn of the whole cube stands next to it or runs around it, and lies on a layer', async ({
  page,
}) => {
  await page.goto('./#/lernen/8')
  await expect(page.locator('.move-words')).toHaveText('auf den Kopf stellen')
  expect(await isArrowOnCube(page, 'auf den Kopf stellen')).toBe(false)
  await page.goto('./#/lernen/6')
  while (!(await page.getByText('ganzer Würfel nach links').isVisible())) {
    await page.getByRole('button', { name: 'Weiter' }).click()
  }
  expect(await isArrowAroundCube(page, 'ganzer Würfel nach links')).toBe(true)
  await page.goto('./#/lernen/1')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.locator('.move-words')).toHaveText('rechts hoch')
  expect(await isArrowOnCube(page, 'rechts hoch')).toBe(true)
  expect(await isArrowAroundCube(page, 'rechts hoch')).toBe(false)
})

test('the keyboard focus stays on "Weiter" from page to page', async ({ page }) => {
  await page.goto('./#/lernen/1')
  const next = page.getByRole('button', { name: 'Weiter' })
  await next.press('Enter')
  await expect(page.getByRole('list', { name: 'Seite 2 von' })).toBeVisible()
  await expect(next).toBeFocused()
})
