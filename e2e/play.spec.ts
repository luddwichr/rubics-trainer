import type { Page } from '@playwright/test'
// @ts-expect-error The app is plain JavaScript without types.
import { SOLVED, apply, parse } from '../dist/js/cube.js'
// @ts-expect-error The app is plain JavaScript without types.
import { exerciseFor } from '../dist/js/lessons.js'
import { BESIDE, RIGHT, expect, interruptNextSwipe, swipe, test, turnUntil } from './fixtures'

test('mixes the cube and finds the way home with tips', async ({ page }) => {
  await page.goto('./#/spielen')
  await page.getByRole('button', { name: 'Mischen' }).click()
  await expect(page.getByText('Als Nächstes kommt:')).toBeVisible()
  await turnUntil(page, /Juhu, du hast es geschafft/)
})

test('takes back a turn', async ({ page }) => {
  await page.goto('./#/spielen')
  await swipe(page, RIGHT.low, RIGHT.high)
  await expect(page.getByText('Als Nächstes kommt:')).toBeVisible()
  await page.getByRole('button', { name: 'Zug zurück' }).click()
  await expect(page.getByText('Hier ist alles ordentlich')).toBeVisible()
})

test('keeps the mixed cube over a reload', async ({ page }) => {
  await page.goto('./#/spielen')
  await swipe(page, RIGHT.low, RIGHT.high)
  await expect(page.getByText('Als Nächstes kommt:')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Als Nächstes kommt:')).toBeVisible()
})

test('turns the cube with the keyboard', async ({ page }) => {
  await page.goto('./#/spielen')
  await page.keyboard.press('r')
  await expect(page.getByText('Als Nächstes kommt:')).toBeVisible()
  await page.keyboard.press('Shift+R')
  await expect(page.getByText('Hier ist alles ordentlich')).toBeVisible()
})

test('shows the start of a new text on small phones', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./#/spielen')
  await page.keyboard.press('r')
  await page.keyboard.press('u')
  const panel = page.locator('.panel')
  await panel.evaluate((node) => node.scrollTo(0, node.scrollHeight))
  await page.getByRole('button', { name: 'Zug zurück' }).click()
  await expect.poll(() => panel.evaluate((node) => node.scrollTop)).toBe(0)
})

test('a tip leads back after a wrong turn', async ({ page }) => {
  await page.goto('./#/spielen')
  const oneTurnLeft = apply(SOLVED, "U'")
  await page.evaluate((state) => localStorage.setItem('wuerfelmaus', JSON.stringify({ play: { state } })), oneTurnLeft)
  await page.reload()
  await page.getByRole('button', { name: 'Tipp', exact: true }).click()
  const tip = page.getByText('Drehe oben, bis alle vier Kanten zu ihren Seiten passen.')
  await expect(tip).toBeVisible()
  await swipe(page, RIGHT.low, RIGHT.high)
  await expect(page.getByText('Komm, wir drehen den Zug zurück.')).toBeVisible()
  await page.getByRole('button', { name: 'Dreh!' }).click()
  await expect(tip).toBeVisible()
})

/** Presses a key and waits for the end of the turn, because the cube ignores keys while it turns. */
async function pressAndTurn(page: Page, key: string) {
  const savedCube = () => page.evaluate(() => localStorage.getItem('wuerfelmaus'))
  const before = await savedCube()
  await page.keyboard.press(key)
  await expect.poll(savedCube).not.toBe(before)
}

test('the keyboard focus goes from "Tipp" to "Dreh!" and stays there', async ({ page }) => {
  await page.goto('./#/spielen')
  const fiveLiftsLeft = apply(SOLVED, parse("R U R' U'"))
  await page.evaluate(
    (state) => localStorage.setItem('wuerfelmaus', JSON.stringify({ play: { state } })),
    fiveLiftsLeft,
  )
  await page.reload()
  await page.getByRole('button', { name: 'Tipp', exact: true }).focus()
  await page.keyboard.press('Enter')
  const turn = page.getByRole('button', { name: 'Dreh!' })
  await expect(turn).toBeFocused()
  await pressAndTurn(page, 'Enter')
  await expect(turn).toBeFocused()
})

test('the keyboard focus stays on "Zug zurück" and goes to the main button once it is gone', async ({ page }) => {
  await page.goto('./#/spielen')
  await pressAndTurn(page, 'r')
  await pressAndTurn(page, 'u')
  const undo = page.getByRole('button', { name: 'Zug zurück' })
  await undo.focus()
  await pressAndTurn(page, 'Enter')
  await expect(undo).toBeFocused()
  await pressAndTurn(page, 'Enter')
  await expect(page.getByRole('button', { name: 'Mischen' })).toBeFocused()
})

test('turning by key does not move the focus into the panel', async ({ page }) => {
  await page.goto('./#/spielen')
  await page.keyboard.press('r')
  await expect(page.getByText('Als Nächstes kommt:')).toBeVisible()
  await expect(page.locator('.panel :focus')).toHaveCount(0)
})

/** Opens "Spielen" with the given cube. */
async function playWith(page: Page, state: string[]) {
  await page.goto('./#/spielen')
  await page.evaluate((cube) => localStorage.setItem('wuerfelmaus', JSON.stringify({ play: { state: cube } })), state)
  await page.reload()
}

const LIFT_STATION = apply(SOLVED, parse("R U R' U'"))
const FLOWER_ONE_TURN_AWAY = apply(
  exerciseFor(1, () => ['R', 'U', 'F']),
  'R',
)
const openCard = (page: Page) => page.getByRole('button', { name: 'Merkzettel' }).click()

test('the card shows the trick of the current station and closes again', async ({ page }) => {
  await playWith(page, LIFT_STATION)
  await openCard(page)
  await expect(page.getByRole('heading', { name: '3. Der Fahrstuhl' })).toBeVisible()
  await expect(page.locator('.trick-card').getByRole('listitem')).toHaveCount(4)
  await page.getByRole('button', { name: 'Merkzettel' }).click()
  await expect(page.getByText('Als Nächstes kommt:')).toBeVisible()
})

test('the card keeps its place while the user turns', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await playWith(page, LIFT_STATION)
  await openCard(page)
  const panel = page.locator('.panel')
  const scrollTop = () => panel.evaluate((node) => node.scrollTop)
  await panel.evaluate((node) => node.scrollTo(0, 60))
  expect(await scrollTop()).toBe(60)
  await pressAndTurn(page, 'r')
  await expect(page.getByRole('heading', { name: '3. Der Fahrstuhl' })).toBeAttached()
  expect(await scrollTop()).toBe(60)
})

test('the card stays when a new plan starts at an earlier station', async ({ page }) => {
  await playWith(page, LIFT_STATION)
  await openCard(page)
  // After more than 12 turns off the plan, the mouse makes a new one.
  for (const key of 'rfdrfdrfdrfdrf') {
    await pressAndTurn(page, key)
  }
  await expect(page.getByRole('list', { name: '0 von 8 geschafft' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '3. Der Fahrstuhl' })).toBeVisible()
})

test('the card closes when its station is done', async ({ page }) => {
  await playWith(page, FLOWER_ONE_TURN_AWAY)
  await openCard(page)
  await expect(page.getByRole('heading', { name: '1. Die Blume' })).toBeVisible()
  await page.keyboard.press('Shift+R')
  await expect(page.getByText('Fertig: Die Blume')).toBeVisible()
  await expect(page.getByRole('heading', { name: '1. Die Blume' })).toBeHidden()
})

test('a tip takes the place of the card', async ({ page }) => {
  await playWith(page, LIFT_STATION)
  await openCard(page)
  await page.getByRole('button', { name: 'Tipp', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Dreh!' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '3. Der Fahrstuhl' })).toBeHidden()
})

test('the card takes the place of a tip', async ({ page }) => {
  await playWith(page, LIFT_STATION)
  await page.getByRole('button', { name: 'Tipp', exact: true }).click()
  await openCard(page)
  await expect(page.getByRole('heading', { name: '3. Der Fahrstuhl' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tipp', exact: true })).toBeVisible()
})

test('the keyboard focus stays on "Merkzettel"', async ({ page }) => {
  await playWith(page, LIFT_STATION)
  const toggle = page.getByRole('button', { name: 'Merkzettel' })
  await toggle.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(toggle).toBeFocused()
})

const savedCube = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('wuerfelmaus')!).play.state as string[])

for (const [way, from, to] of [
  ['up', BESIDE.low, BESIDE.high],
  ['down', BESIDE.high, BESIDE.low],
] as const) {
  test(`a long swipe ${way} next to the cube turns it upside down`, async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 780 })
    await playWith(page, LIFT_STATION)
    await swipe(page, from, to)
    await expect.poll(() => savedCube(page)).toEqual(apply(LIFT_STATION, ['x2']))
  })
}

test('a short swipe next to the cube only looks at it from below', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 780 })
  await playWith(page, LIFT_STATION)
  await swipe(page, BESIDE.low, BESIDE.middle)
  await page.keyboard.press('u')
  await expect.poll(() => savedCube(page)).toEqual(apply(LIFT_STATION, 'U'))
})

test('several short swipes next to the cube do not add up to turning it upside down', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 780 })
  await playWith(page, LIFT_STATION)
  for (let i = 0; i < 3; i++) {
    await swipe(page, BESIDE.high, BESIDE.middle)
  }
  await page.keyboard.press('u')
  await expect.poll(() => savedCube(page)).toEqual(apply(LIFT_STATION, 'U'))
})

test('after an interrupted long swipe, a short one to the side does not turn the cube upside down', async ({
  page,
}) => {
  await page.setViewportSize({ width: 412, height: 780 })
  await playWith(page, LIFT_STATION)
  await interruptNextSwipe(page)
  await swipe(page, BESIDE.high, BESIDE.low)
  await swipe(page, BESIDE.middle, [-2.2, 0, 1.5])
  await page.keyboard.press('u')
  await expect.poll(() => savedCube(page)).toEqual(apply(LIFT_STATION, 'U'))
})

test('a long diagonal swipe turns the cube upside down and to the side', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 780 })
  await playWith(page, LIFT_STATION)
  await swipe(page, BESIDE.low, [0.4, 2, 1.5])
  await expect.poll(() => savedCube(page)).toEqual(apply(LIFT_STATION, ['x2', 'y']))
})

test('taking back the turn that mixed the cube closes the card', async ({ page }) => {
  await page.goto('./#/spielen')
  await pressAndTurn(page, 'r')
  await openCard(page)
  await page.getByRole('button', { name: 'Zug zurück' }).click()
  await expect(page.getByText('Hier ist alles ordentlich')).toBeVisible()
  await expect(page.getByRole('heading', { name: '1. Die Blume' })).toBeHidden()
})

test('mixing closes the card', async ({ page }) => {
  await playWith(page, LIFT_STATION)
  await openCard(page)
  await page.getByRole('button', { name: 'Mischen' }).click()
  await expect(page.getByText('Als Nächstes kommt:')).toBeVisible()
  await expect(page.getByRole('heading', { name: '3. Der Fahrstuhl' })).toBeHidden()
})

for (const [key, move] of [
  ['x', 'x2'],
  ['y', 'y'],
  ['Shift+Y', "y'"],
] as const) {
  test(`the key ${key} turns the whole cube`, async ({ page }) => {
    await playWith(page, LIFT_STATION)
    await page.keyboard.press(key)
    await expect.poll(() => savedCube(page)).toEqual(apply(LIFT_STATION, [move]))
  })
}
