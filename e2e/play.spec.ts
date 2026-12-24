// @ts-expect-error The app is plain JavaScript without types.
import { SOLVED, apply } from '../dist/js/cube.js'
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
  await page.getByRole('button', { name: 'Zurück', exact: true }).click()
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
  await page.getByRole('button', { name: 'Zurück', exact: true }).click()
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
