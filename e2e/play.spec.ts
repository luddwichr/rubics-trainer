import type { Page } from '@playwright/test'
// @ts-expect-error The app is plain JavaScript without types.
import { SOLVED, apply, parse } from '../dist/js/cube.js'
import { RIGHT, expect, swipe, test, turnUntil } from './fixtures'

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
