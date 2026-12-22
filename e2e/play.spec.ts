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
